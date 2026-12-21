import {
    importIssuesResponseSchema,
    importSummarySchema,
    type ImportIssueQuery,
    type ImportIssuesResponse,
    type ImportSummary,
} from '@commerceiq/shared';
import { apiFetch, apiUpload } from '@/lib/api';
import { isNotFoundError } from '@/lib/api-error';

export async function fetchLatestImport(): Promise<ImportSummary | null> {
    try {
        const payload = await apiFetch<unknown>('/imports/latest');
        return importSummarySchema.parse(payload);
    } catch (error) {
        if (isNotFoundError(error)) {
            return null;
        }
        throw error;
    }
}

export async function fetchImportSummary(importBatchId: string): Promise<ImportSummary> {
    const payload = await apiFetch<unknown>(`/imports/${importBatchId}`);
    return importSummarySchema.parse(payload);
}

export async function fetchImportIssues(
    importBatchId: string,
    query?: ImportIssueQuery,
): Promise<ImportIssuesResponse> {
    return importIssuesResponseSchema.parse(
        await apiFetch<unknown>(`/imports/${importBatchId}/issues`, undefined, {
            severity: query?.severity,
            limit: query?.limit,
            offset: query?.offset,
        }),
    );
}

export async function startLocalImport(confirmReplace: boolean): Promise<ImportSummary> {
    const payload = await apiFetch<unknown>('/imports/local', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ confirmReplace }),
    });
    return importSummarySchema.parse(payload);
}

export async function startUploadImport(
    files: File[],
    confirmReplace: boolean,
): Promise<ImportSummary> {
    const formData = new FormData();
    for (const file of files) {
        formData.append('files', file);
    }
    formData.append('confirmReplace', String(confirmReplace));
    const payload = await apiUpload<unknown>('/imports', formData);
    return importSummarySchema.parse(payload);
}
