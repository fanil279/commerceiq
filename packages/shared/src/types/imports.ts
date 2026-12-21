export type ImportStatus = 'running' | 'succeeded' | 'failed';
export type ImportSourceMode = 'upload' | 'local_directory';
export type ImportIssueSeverity = 'error' | 'warning';

export type ImportFileSummary = {
    fileName: string;
    rowsRead: number;
    rowsStored: number;
    rowsRejected: number;
    warningCount: number;
};

export type ImportIssueSummary = {
    fileName: string;
    sourceRowNumber: number | null;
    fieldName: string | null;
    severity: ImportIssueSeverity;
    ruleCode: string;
    message: string;
};

export type ImportWarningCount = {
    ruleCode: string;
    count: number;
};

export type ImportSummary = {
    importBatchId: string;
    status: ImportStatus;
    sourceMode: ImportSourceMode;
    startedAt: string;
    finishedAt: string | null;
    elapsedMs: number | null;
    isActive: boolean;
    currentStep: string | null;
    progressPercent: number;
    errorCount: number;
    warningCount: number;
    warningCountsByType: ImportWarningCount[];
    previousDatasetRetained: boolean;
    files: ImportFileSummary[];
    issues: ImportIssueSummary[];
    issueSampleLimit: number;
};
