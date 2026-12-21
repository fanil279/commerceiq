import { z } from 'zod';

export const importStatusSchema = z.enum(['running', 'succeeded', 'failed']);
export const importSourceModeSchema = z.enum(['upload', 'local_directory']);
export const importIssueSeveritySchema = z.enum(['error', 'warning']);

export const localImportRequestSchema = z.object({
    confirmReplace: z.boolean().optional().default(false),
});

export const importIssueQuerySchema = z.object({
    severity: importIssueSeveritySchema.optional(),
    limit: z.coerce.number().int().min(1).max(500).default(100),
    offset: z.coerce.number().int().min(0).default(0),
});

export const importFileSummarySchema = z.object({
    fileName: z.string(),
    rowsRead: z.number().int().nonnegative(),
    rowsStored: z.number().int().nonnegative(),
    rowsRejected: z.number().int().nonnegative(),
    warningCount: z.number().int().nonnegative(),
});

export const importIssueSummarySchema = z.object({
    fileName: z.string(),
    sourceRowNumber: z.number().int().nullable(),
    fieldName: z.string().nullable(),
    severity: importIssueSeveritySchema,
    ruleCode: z.string(),
    message: z.string(),
});

export const importIssuesResponseSchema = z.object({
    importBatchId: z.string().uuid(),
    total: z.number().int().nonnegative(),
    limit: z.number().int().positive(),
    offset: z.number().int().nonnegative(),
    issues: z.array(importIssueSummarySchema),
});

export const importWarningCountSchema = z.object({
    ruleCode: z.string(),
    count: z.number().int().nonnegative(),
});

export const importSummarySchema = z.object({
    importBatchId: z.string().uuid(),
    status: importStatusSchema,
    sourceMode: importSourceModeSchema,
    startedAt: z.string(),
    finishedAt: z.string().nullable(),
    elapsedMs: z.number().int().nullable(),
    isActive: z.boolean(),
    currentStep: z.string().nullable(),
    progressPercent: z.number().int().min(0).max(100),
    errorCount: z.number().int().nonnegative(),
    warningCount: z.number().int().nonnegative(),
    warningCountsByType: z.array(importWarningCountSchema),
    previousDatasetRetained: z.boolean(),
    files: z.array(importFileSummarySchema),
    issues: z.array(importIssueSummarySchema),
    issueSampleLimit: z.number().int().positive(),
});

export type LocalImportRequest = z.infer<typeof localImportRequestSchema>;
export type ImportIssueQuery = z.infer<typeof importIssueQuerySchema>;
export type ImportIssuesResponse = z.infer<typeof importIssuesResponseSchema>;
