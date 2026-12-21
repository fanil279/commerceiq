import { access } from 'node:fs/promises';
import { constants } from 'node:fs';
import path from 'node:path';
import { Injectable } from '@nestjs/common';
import { OLIST_FILE_HEADERS, OLIST_FILE_NAMES } from '@commerceiq/shared';
import { CsvParserService } from '../csv/csv-parser.service';
import {
    createValidationCatalog,
    type FileImportStats,
    type ImportIssueInput,
    type ValidationCatalog,
} from '../import.types';
import { validateRow } from './row-validators';

const MAX_STORED_ERRORS = 20000;
const MAX_WARNING_SAMPLES_PER_RULE = 20;

export type ValidationOutcome = {
    blocking: boolean;
    files: FileImportStats[];
    issues: ImportIssueInput[];
    errorCount: number;
    warningCount: number;
    warningCountsByType: Record<string, number>;
    catalog: ValidationCatalog;
};

@Injectable()
export class ImportValidationService {
    constructor(private readonly csvParser: CsvParserService) {}

    async assertFilesAvailable(directory: string): Promise<ImportIssueInput[]> {
        const issues: ImportIssueInput[] = [];

        for (const fileName of OLIST_FILE_NAMES) {
            const filePath = path.join(directory, fileName);
            try {
                await access(filePath, constants.R_OK);
            } catch {
                issues.push({
                    fileName,
                    sourceRowNumber: null,
                    fieldName: null,
                    severity: 'error',
                    ruleCode: 'FILE_MISSING',
                    message: `${fileName} is missing or unreadable.`,
                });
            }
        }

        return issues;
    }

    async validateDirectory(
        directory: string,
        onProgress?: (step: string, percent: number) => Promise<void>,
    ): Promise<ValidationOutcome> {
        const catalog = createValidationCatalog();
        const files: FileImportStats[] = [];
        const storedIssues: ImportIssueInput[] = [];
        const warningSamples = new Map<string, number>();
        const warningCountsByType = new Map<string, number>();
        const keys = {
            itemKeys: new Set<string>(),
            paymentKeys: new Set<string>(),
            reviewKeys: new Set<string>(),
        };
        let errorCount = 0;
        let warningCount = 0;

        const recordWarning = (issue: ImportIssueInput, stats: FileImportStats | undefined) => {
            warningCount += 1;
            if (stats) {
                stats.warningCount += 1;
            }
            warningCountsByType.set(
                issue.ruleCode,
                (warningCountsByType.get(issue.ruleCode) ?? 0) + 1,
            );
            const sampleCount = warningSamples.get(issue.ruleCode) ?? 0;
            if (sampleCount < MAX_WARNING_SAMPLES_PER_RULE) {
                storedIssues.push(issue);
                warningSamples.set(issue.ruleCode, sampleCount + 1);
            }
        };

        const recordIssues = (issues: ImportIssueInput[], stats: FileImportStats) => {
            for (const issue of issues) {
                if (issue.severity === 'error') {
                    errorCount += 1;
                    if (
                        storedIssues.filter((item) => item.severity === 'error').length <
                        MAX_STORED_ERRORS
                    ) {
                        storedIssues.push(issue);
                    }
                } else {
                    recordWarning(issue, stats);
                }
            }
        };

        for (const [index, fileName] of OLIST_FILE_NAMES.entries()) {
            await onProgress?.(
                `Validating ${fileName}`,
                Math.round((index / OLIST_FILE_NAMES.length) * 40),
            );

            const stats: FileImportStats = {
                fileName,
                rowsRead: 0,
                rowsRejected: 0,
                warningCount: 0,
            };
            const filePath = path.join(directory, fileName);
            let headerChecked = false;

            try {
                const parsed = await this.csvParser.parseFile(filePath, {
                    onHeader: (headers) => {
                        headerChecked = true;
                        if (
                            !this.csvParser.validateHeaders(headers, OLIST_FILE_HEADERS[fileName])
                        ) {
                            const issue: ImportIssueInput = {
                                fileName,
                                sourceRowNumber: 1,
                                fieldName: null,
                                severity: 'error',
                                ruleCode: 'HEADER_MISMATCH',
                                message: `${fileName} headers do not match the expected Olist columns.`,
                            };
                            errorCount += 1;
                            storedIssues.push(issue);
                        }
                    },
                    onRow: (row, sourceRowNumber) => {
                        stats.rowsRead += 1;
                        if (!headerChecked) {
                            return;
                        }

                        const result = validateRow(fileName, row, sourceRowNumber, catalog, keys);
                        if (result.rejected) {
                            stats.rowsRejected += 1;
                        }
                        recordIssues(result.issues, stats);
                    },
                });

                if (parsed.headers.length === 0) {
                    errorCount += 1;
                    storedIssues.push({
                        fileName,
                        sourceRowNumber: 1,
                        fieldName: null,
                        severity: 'error',
                        ruleCode: 'EMPTY_FILE',
                        message: `${fileName} has no header row.`,
                    });
                }
            } catch (caught) {
                errorCount += 1;
                storedIssues.push({
                    fileName,
                    sourceRowNumber: null,
                    fieldName: null,
                    severity: 'error',
                    ruleCode: 'PARSE_ERROR',
                    message:
                        caught instanceof Error
                            ? `${fileName} could not be parsed: ${caught.message}`
                            : `${fileName} could not be parsed.`,
                });
            }

            files.push(stats);
        }

        const relationshipIssues = this.collectRelationshipIssues(catalog);
        for (const issue of relationshipIssues) {
            if (issue.severity === 'error') {
                errorCount += 1;
                storedIssues.push(issue);
            } else {
                recordWarning(
                    issue,
                    files.find((file) => file.fileName === issue.fileName),
                );
            }
        }

        return {
            blocking: errorCount > 0,
            files,
            issues: storedIssues,
            errorCount,
            warningCount,
            warningCountsByType: Object.fromEntries(warningCountsByType.entries()),
            catalog,
        };
    }

    private collectRelationshipIssues(catalog: ValidationCatalog): ImportIssueInput[] {
        const issues: ImportIssueInput[] = [];

        for (const customerId of catalog.customerIds) {
            if (!catalog.orderCustomerIds.has(customerId)) {
                issues.push({
                    fileName: 'olist_customers_dataset.csv',
                    sourceRowNumber: null,
                    fieldName: 'customer_id',
                    severity: 'error',
                    ruleCode: 'CUSTOMER_ORDER_NOT_ONE_TO_ONE',
                    message: `customer_id ${customerId} has no matching order.`,
                });
            }
        }

        const reusedReviewIds = [...catalog.reviewIds.values()].filter((count) => count > 1).length;
        if (reusedReviewIds > 0) {
            issues.push({
                fileName: 'olist_order_reviews_dataset.csv',
                sourceRowNumber: null,
                fieldName: 'review_id',
                severity: 'warning',
                ruleCode: 'REUSED_REVIEW_ID',
                message: `${reusedReviewIds} review identifiers appear on more than one order.`,
            });
        }

        let mismatchCount = 0;
        for (const [orderId, itemTotal] of catalog.itemTotals.entries()) {
            const paymentTotal = catalog.paymentTotals.get(orderId);
            if (paymentTotal !== undefined && Math.abs(itemTotal - paymentTotal) > 0.05) {
                mismatchCount += 1;
            }
        }

        if (mismatchCount > 0) {
            issues.push({
                fileName: 'olist_order_payments_dataset.csv',
                sourceRowNumber: null,
                fieldName: 'payment_value',
                severity: 'warning',
                ruleCode: 'PAYMENT_ITEM_MISMATCH',
                message: `${mismatchCount} orders have payment totals that differ from item price plus freight by more than 0.05.`,
            });
        }

        if (catalog.missingApprovedCount > 0) {
            issues.push({
                fileName: 'olist_orders_dataset.csv',
                sourceRowNumber: null,
                fieldName: 'order_approved_at',
                severity: 'warning',
                ruleCode: 'MISSING_OPTIONAL_TIMESTAMP',
                message: `${catalog.missingApprovedCount} orders have no approval timestamp.`,
            });
        }

        return issues;
    }
}
