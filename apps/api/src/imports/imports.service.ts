import { mkdir, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { ConflictException, Injectable, NotFoundException, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
    OLIST_FILE_NAMES,
    type ImportIssueQuery,
    type ImportSourceMode,
    type ImportSummary,
    type OlistFileName,
} from '@commerceiq/shared';
import { PrismaService } from '../database/prisma.service';
import type { ImportIssueInput } from './import.types';
import { ImportPersistenceService } from './persistence/import-persistence.service';
import { ImportValidationService } from './validation/import-validation.service';

const ISSUE_SAMPLE_LIMIT = 100;
const MAX_FILE_BYTES = 80 * 1024 * 1024;

type UploadedCsv = {
    originalname: string;
    mimetype: string;
    size: number;
    buffer: Buffer;
};

@Injectable()
export class ImportsService implements OnModuleInit {
    private importLock = false;

    constructor(
        private readonly prisma: PrismaService,
        private readonly configService: ConfigService,
        private readonly validationService: ImportValidationService,
        private readonly persistenceService: ImportPersistenceService,
    ) {}

    async onModuleInit(): Promise<void> {
        await this.prisma.importBatch.updateMany({
            where: { status: 'running' },
            data: {
                status: 'failed',
                finishedAt: new Date(),
                currentStep: 'Import interrupted before completion',
                isActive: false,
            },
        });
    }

    async startLocalImport(confirmReplace: boolean): Promise<ImportSummary> {
        const directory = this.resolvePath(this.configService.getOrThrow<string>('OLIST_DATA_DIR'));
        return this.startImport('local_directory', directory, confirmReplace);
    }

    async startUploadImport(files: UploadedCsv[], confirmReplace: boolean): Promise<ImportSummary> {
        this.assertUploadedFiles(files);
        const workRoot = this.resolvePath(this.configService.getOrThrow<string>('IMPORT_WORK_DIR'));
        await mkdir(workRoot, { recursive: true });
        const directory = path.join(workRoot, `pending-${Date.now()}`);
        await mkdir(directory, { recursive: true });

        try {
            for (const file of files) {
                await writeFile(path.join(directory, file.originalname), file.buffer);
            }

            return await this.startImport('upload', directory, confirmReplace);
        } catch (caught) {
            await rm(directory, { recursive: true, force: true });
            throw caught;
        }
    }

    async getLatestSummary(): Promise<ImportSummary> {
        const batch = await this.prisma.importBatch.findFirst({
            orderBy: { startedAt: 'desc' },
        });

        if (!batch) {
            throw new NotFoundException('No import has been run yet.');
        }

        return this.toSummary(batch.importBatchId);
    }

    async getSummary(importBatchId: string): Promise<ImportSummary> {
        return this.toSummary(importBatchId);
    }

    async getIssues(importBatchId: string, query: ImportIssueQuery) {
        await this.requireBatch(importBatchId);

        const where = {
            importBatchId,
            ...(query.severity ? { severity: query.severity } : {}),
        };

        const [total, issues] = await this.prisma.$transaction([
            this.prisma.importIssue.count({ where }),
            this.prisma.importIssue.findMany({
                where,
                orderBy: [{ severity: 'asc' }, { fileName: 'asc' }, { sourceRowNumber: 'asc' }],
                skip: query.offset,
                take: query.limit,
            }),
        ]);

        return {
            importBatchId,
            total,
            limit: query.limit,
            offset: query.offset,
            issues: issues.map((issue) => ({
                fileName: issue.fileName,
                sourceRowNumber: issue.sourceRowNumber,
                fieldName: issue.fieldName,
                severity: issue.severity,
                ruleCode: issue.ruleCode,
                message: issue.message,
            })),
        };
    }

    private async startImport(
        sourceMode: ImportSourceMode,
        directory: string,
        confirmReplace: boolean,
    ): Promise<ImportSummary> {
        if (this.importLock) {
            throw new ConflictException('An import is already running.');
        }

        const active = await this.prisma.importBatch.findFirst({ where: { isActive: true } });
        if (active && !confirmReplace) {
            throw new ConflictException(
                'A dataset is already loaded. Repeat the request with confirmReplace=true to replace it.',
            );
        }

        this.importLock = true;
        const startedAt = new Date();
        const batch = await this.prisma.importBatch.create({
            data: {
                status: 'running',
                sourceMode,
                startedAt,
                currentStep: 'Checking source files',
                progressPercent: 1,
            },
        });

        void this.runImport(batch.importBatchId, directory, startedAt).finally(() => {
            this.importLock = false;
        });

        return this.toSummary(batch.importBatchId);
    }

    private async runImport(
        importBatchId: string,
        directory: string,
        startedAt: Date,
    ): Promise<void> {
        try {
            const missing = await this.validationService.assertFilesAvailable(directory);
            if (missing.length > 0) {
                await this.failBatch(importBatchId, startedAt, missing, missing.length, 0, []);
                return;
            }

            const validation = await this.validationService.validateDirectory(
                directory,
                async (step, percent) => this.updateProgress(importBatchId, step, percent),
            );

            await this.prisma.importFileResult.createMany({
                data: validation.files.map((file) => ({
                    importBatchId,
                    fileName: file.fileName,
                    rowsRead: file.rowsRead,
                    rowsStored: 0,
                    rowsRejected: file.rowsRejected,
                    warningCount: file.warningCount,
                })),
            });
            await this.storeIssues(importBatchId, validation.issues);
            await this.storeWarningCounts(importBatchId, validation.warningCountsByType);

            if (validation.blocking) {
                await this.failBatch(
                    importBatchId,
                    startedAt,
                    [],
                    validation.errorCount,
                    validation.warningCount,
                    validation.files,
                );
                return;
            }

            await this.updateProgress(importBatchId, 'Loading validated records', 45);
            const storedCounts = await this.persistenceService.replaceDataset(
                directory,
                async (step, percent) => this.updateProgress(importBatchId, step, percent),
            );

            const postLoadWarnings = await this.persistenceService.collectPostLoadWarnings();
            if (postLoadWarnings.length > 0) {
                await this.storeIssues(
                    importBatchId,
                    postLoadWarnings.map((warning) => ({
                        fileName: warning.fileName,
                        sourceRowNumber: null,
                        fieldName: null,
                        severity: 'warning' as const,
                        ruleCode: warning.ruleCode,
                        message: warning.message,
                    })),
                );

                for (const warning of postLoadWarnings) {
                    await this.prisma.importFileResult.updateMany({
                        where: { importBatchId, fileName: warning.fileName },
                        data: { warningCount: { increment: warning.count } },
                    });
                    await this.incrementWarningCount(
                        importBatchId,
                        warning.ruleCode,
                        warning.count,
                    );
                }
            }

            const extraWarnings = postLoadWarnings.reduce((sum, warning) => sum + warning.count, 0);

            await this.prisma.$transaction(async (tx) => {
                await tx.importBatch.updateMany({
                    where: { isActive: true },
                    data: { isActive: false },
                });

                for (const fileName of OLIST_FILE_NAMES) {
                    await tx.importFileResult.updateMany({
                        where: { importBatchId, fileName },
                        data: { rowsStored: storedCounts[fileName] },
                    });
                }

                await tx.importBatch.update({
                    where: { importBatchId },
                    data: {
                        status: 'succeeded',
                        isActive: true,
                        finishedAt: new Date(),
                        elapsedMs: Date.now() - startedAt.getTime(),
                        errorCount: 0,
                        warningCount: validation.warningCount + extraWarnings,
                        currentStep: 'Import completed',
                        progressPercent: 100,
                    },
                });
            });
        } catch (caught) {
            const message =
                caught instanceof Error ? caught.message : 'The import failed during persistence.';
            await this.storeIssues(importBatchId, [
                {
                    fileName: 'import',
                    sourceRowNumber: null,
                    fieldName: null,
                    severity: 'error',
                    ruleCode: 'IMPORT_FAILED',
                    message,
                },
            ]);
            await this.prisma.importBatch.update({
                where: { importBatchId },
                data: {
                    status: 'failed',
                    isActive: false,
                    finishedAt: new Date(),
                    elapsedMs: Date.now() - startedAt.getTime(),
                    errorCount: { increment: 1 },
                    currentStep: 'Import failed; previous dataset retained',
                },
            });
        }
    }

    private async failBatch(
        importBatchId: string,
        startedAt: Date,
        extraIssues: ImportIssueInput[],
        errorCount: number,
        warningCount: number,
        files: Array<{
            fileName: OlistFileName;
            rowsRead: number;
            rowsRejected: number;
            warningCount: number;
        }>,
    ): Promise<void> {
        if (extraIssues.length > 0) {
            await this.storeIssues(importBatchId, extraIssues);
        }

        if (files.length > 0) {
            const existing = await this.prisma.importFileResult.count({ where: { importBatchId } });
            if (existing === 0) {
                await this.prisma.importFileResult.createMany({
                    data: files.map((file) => ({
                        importBatchId,
                        fileName: file.fileName,
                        rowsRead: file.rowsRead,
                        rowsStored: 0,
                        rowsRejected: file.rowsRejected,
                        warningCount: file.warningCount,
                    })),
                });
            }
        }

        await this.prisma.importBatch.update({
            where: { importBatchId },
            data: {
                status: 'failed',
                isActive: false,
                finishedAt: new Date(),
                elapsedMs: Date.now() - startedAt.getTime(),
                errorCount,
                warningCount,
                currentStep: 'Import failed; previous dataset retained',
                progressPercent: 100,
            },
        });
    }

    private async storeWarningCounts(
        importBatchId: string,
        counts: Record<string, number>,
    ): Promise<void> {
        const rows = Object.entries(counts)
            .filter(([, count]) => count > 0)
            .map(([ruleCode, warningCount]) => ({
                importBatchId,
                ruleCode,
                warningCount,
            }));
        if (rows.length === 0) {
            return;
        }
        await this.prisma.importWarningCount.createMany({ data: rows });
    }

    private async incrementWarningCount(
        importBatchId: string,
        ruleCode: string,
        count: number,
    ): Promise<void> {
        if (count <= 0) {
            return;
        }
        await this.prisma.importWarningCount.upsert({
            where: {
                importBatchId_ruleCode: {
                    importBatchId,
                    ruleCode,
                },
            },
            create: {
                importBatchId,
                ruleCode,
                warningCount: count,
            },
            update: {
                warningCount: { increment: count },
            },
        });
    }

    private async storeIssues(importBatchId: string, issues: ImportIssueInput[]): Promise<void> {
        if (issues.length === 0) {
            return;
        }

        const chunkSize = 500;
        for (let index = 0; index < issues.length; index += chunkSize) {
            await this.prisma.importIssue.createMany({
                data: issues.slice(index, index + chunkSize).map((issue) => ({
                    importBatchId,
                    fileName: issue.fileName,
                    sourceRowNumber: issue.sourceRowNumber,
                    fieldName: issue.fieldName,
                    severity: issue.severity,
                    ruleCode: issue.ruleCode,
                    message: issue.message,
                })),
            });
        }
    }

    private async updateProgress(
        importBatchId: string,
        currentStep: string,
        progressPercent: number,
    ): Promise<void> {
        await this.prisma.importBatch.update({
            where: { importBatchId },
            data: { currentStep, progressPercent },
        });
    }

    private async toSummary(importBatchId: string): Promise<ImportSummary> {
        const batch = await this.requireBatch(importBatchId);
        const files = await this.prisma.importFileResult.findMany({
            where: { importBatchId },
            orderBy: { fileName: 'asc' },
        });
        const issues = await this.prisma.importIssue.findMany({
            where: { importBatchId },
            orderBy: [{ severity: 'asc' }, { fileName: 'asc' }],
            take: ISSUE_SAMPLE_LIMIT,
        });
        const warningCounts = await this.prisma.importWarningCount.findMany({
            where: { importBatchId },
            orderBy: { ruleCode: 'asc' },
        });

        const active = await this.prisma.importBatch.findFirst({ where: { isActive: true } });

        return {
            importBatchId: batch.importBatchId,
            status: batch.status as ImportSummary['status'],
            sourceMode: batch.sourceMode as ImportSummary['sourceMode'],
            startedAt: batch.startedAt.toISOString(),
            finishedAt: batch.finishedAt?.toISOString() ?? null,
            elapsedMs: batch.elapsedMs,
            isActive: batch.isActive,
            currentStep: batch.currentStep,
            progressPercent: batch.progressPercent,
            errorCount: batch.errorCount,
            warningCount: batch.warningCount,
            warningCountsByType: warningCounts.map((row) => ({
                ruleCode: row.ruleCode,
                count: row.warningCount,
            })),
            previousDatasetRetained: batch.status === 'failed' && Boolean(active),
            files: files.map((file) => ({
                fileName: file.fileName,
                rowsRead: file.rowsRead,
                rowsStored: file.rowsStored,
                rowsRejected: file.rowsRejected,
                warningCount: file.warningCount,
            })),
            issues: issues.map((issue) => ({
                fileName: issue.fileName,
                sourceRowNumber: issue.sourceRowNumber,
                fieldName: issue.fieldName,
                severity: issue.severity as ImportSummary['issues'][number]['severity'],
                ruleCode: issue.ruleCode,
                message: issue.message,
            })),
            issueSampleLimit: ISSUE_SAMPLE_LIMIT,
        };
    }

    private async requireBatch(importBatchId: string) {
        const batch = await this.prisma.importBatch.findUnique({ where: { importBatchId } });
        if (!batch) {
            throw new NotFoundException(`Import ${importBatchId} was not found.`);
        }
        return batch;
    }

    private assertUploadedFiles(files: UploadedCsv[]): void {
        if (files.length === 0) {
            throw new ConflictException('Upload the nine expected Olist CSV files.');
        }

        for (const file of files) {
            const isCsvName = file.originalname.toLowerCase().endsWith('.csv');
            if (!isCsvName) {
                throw new ConflictException(`${file.originalname} is not a CSV file.`);
            }
            if (file.size > MAX_FILE_BYTES) {
                throw new ConflictException(`${file.originalname} exceeds the 80 MB upload limit.`);
            }
        }

        const names = new Set(files.map((file) => file.originalname));
        const missing = OLIST_FILE_NAMES.filter((fileName) => !names.has(fileName));
        if (missing.length > 0) {
            throw new ConflictException(`Missing required files: ${missing.join(', ')}.`);
        }
    }

    private resolvePath(configuredPath: string): string {
        return path.isAbsolute(configuredPath)
            ? configuredPath
            : path.resolve(process.cwd(), configuredPath);
    }
}
