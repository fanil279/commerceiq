'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { OLIST_FILE_NAMES, type ImportIssueSeverity, type ImportSummary } from '@commerceiq/shared';
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import { DataTable } from '@/components/shared/data-table';
import { EmptyState } from '@/components/shared/empty-state';
import { ErrorState } from '@/components/shared/error-state';
import { FormField } from '@/components/shared/form-field';
import { LoadingState } from '@/components/shared/loading-state';
import { PageHeader } from '@/components/shared/page-header';
import { PaginationBar } from '@/components/shared/pagination-bar';
import { SectionHeader } from '@/components/shared/section-header';
import { SelectFilter } from '@/components/shared/select-filter';
import { StatusBadge } from '@/components/shared/status-badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Checkbox } from '@/components/ui/checkbox';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { formatInteger, formatTimestamp } from '@/features/analytics/format';
import {
    fetchImportIssues,
    startLocalImport,
    startUploadImport,
} from '@/features/import/import-api';
import { importFileColumns } from '@/features/import/import-file-columns';
import { importIssueColumns } from '@/features/import/import-issue-columns';
import { importWarningCountColumns } from '@/features/import/import-warning-count-columns';
import { useLatestImport } from '@/hooks/use-latest-import';
import { getErrorMessage } from '@/lib/api-error';
import { queryKeys } from '@/lib/query-keys';

const uploadSchema = z.object({
    confirmReplace: z.boolean(),
});

type UploadFormValues = z.infer<typeof uploadSchema>;
type ImportMode = 'local' | 'upload';

function formatDuration(elapsedMs: number | null): string {
    if (elapsedMs === null) {
        return 'In progress';
    }

    return `${(elapsedMs / 1000).toFixed(1)} s`;
}

function datasetRequiresReplace(summary: ImportSummary | null | undefined): boolean {
    return Boolean(summary && (summary.isActive || summary.previousDatasetRetained));
}

export function ImportWorkspace() {
    const queryClient = useQueryClient();
    const latestImport = useLatestImport();
    const [selectedFiles, setSelectedFiles] = useState<File[]>([]);
    const [replaceOpen, setReplaceOpen] = useState(false);
    const [pendingMode, setPendingMode] = useState<ImportMode>('local');
    const form = useForm<UploadFormValues>({
        resolver: zodResolver(uploadSchema),
        defaultValues: { confirmReplace: false },
    });
    const confirmReplace = useWatch({ control: form.control, name: 'confirmReplace' });
    const previousImportStatus = useRef<string | undefined>(undefined);

    useEffect(() => {
        const status = latestImport.data?.status;
        if (previousImportStatus.current === 'running' && status === 'succeeded') {
            void queryClient.invalidateQueries({ queryKey: queryKeys.analytics.all });
        }
        previousImportStatus.current = status;
    }, [latestImport.data?.status, queryClient]);

    const startImport = useMutation({
        mutationFn: async (payload: { mode: ImportMode; confirmReplace: boolean }) => {
            if (payload.mode === 'local') {
                return startLocalImport(payload.confirmReplace);
            }

            return startUploadImport(selectedFiles, payload.confirmReplace);
        },
        onSuccess: async (summary) => {
            queryClient.setQueryData(queryKeys.imports.latest(), summary);
            await queryClient.invalidateQueries({ queryKey: queryKeys.imports.all });
        },
    });

    const missingUploadFiles = useMemo(() => {
        const names = new Set(selectedFiles.map((file) => file.name));
        return OLIST_FILE_NAMES.filter((fileName) => !names.has(fileName));
    }, [selectedFiles]);

    const requestImport = (mode: ImportMode) => {
        if (datasetRequiresReplace(latestImport.data) && !confirmReplace) {
            setPendingMode(mode);
            setReplaceOpen(true);
            return;
        }

        startImport.mutate({
            mode,
            confirmReplace: confirmReplace || datasetRequiresReplace(latestImport.data),
        });
    };

    return (
        <div className="space-y-6">
            <PageHeader
                title="Import"
                description="Load the nine Olist CSV files, review validation results and inspect the latest import summary."
                breadcrumbs={[{ href: '/', label: 'Workspace' }, { label: 'Import' }]}
            />

            <div className="grid gap-4 xl:grid-cols-2">
                <Card>
                    <CardHeader>
                        <CardTitle>Local directory import</CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-4">
                        <p className="text-sm leading-6 text-muted-foreground">
                            Reads the unchanged files in the configured Olist directory through the
                            API.
                        </p>
                        <Button
                            type="button"
                            onClick={() => requestImport('local')}
                            disabled={
                                startImport.isPending || latestImport.data?.status === 'running'
                            }
                        >
                            Import local Olist files
                        </Button>
                    </CardContent>
                </Card>

                <Card>
                    <CardHeader>
                        <CardTitle>CSV upload</CardTitle>
                    </CardHeader>
                    <CardContent>
                        <form className="space-y-4" onSubmit={(event) => event.preventDefault()}>
                            <FormField
                                id="olist-files"
                                label="Olist CSV files"
                                hint="Select all nine expected files. The browser sends them to the API."
                                error={
                                    selectedFiles.length > 0 && missingUploadFiles.length > 0
                                        ? `Missing files: ${missingUploadFiles.join(', ')}`
                                        : undefined
                                }
                            >
                                <Input
                                    id="olist-files"
                                    type="file"
                                    accept=".csv,text/csv"
                                    multiple
                                    aria-invalid={
                                        selectedFiles.length > 0 && missingUploadFiles.length > 0
                                    }
                                    aria-describedby={
                                        selectedFiles.length > 0 && missingUploadFiles.length > 0
                                            ? 'olist-files-error'
                                            : 'olist-files-hint'
                                    }
                                    onChange={(event) =>
                                        setSelectedFiles(Array.from(event.target.files ?? []))
                                    }
                                />
                            </FormField>
                            <label className="flex items-center gap-2 text-sm">
                                <Checkbox
                                    checked={confirmReplace}
                                    onCheckedChange={(checked) =>
                                        form.setValue('confirmReplace', checked === true)
                                    }
                                />
                                Confirm replacement of the active dataset
                            </label>
                            <Button
                                type="button"
                                variant="outline"
                                disabled={
                                    selectedFiles.length === 0 ||
                                    missingUploadFiles.length > 0 ||
                                    startImport.isPending ||
                                    latestImport.data?.status === 'running'
                                }
                                onClick={() => requestImport('upload')}
                            >
                                Upload and import
                            </Button>
                        </form>
                    </CardContent>
                </Card>
            </div>

            {startImport.isError ? (
                <ErrorState
                    title="Import-level error"
                    message={`${getErrorMessage(startImport.error)} The request stopped before a new dataset was stored.`}
                    onRetry={() => startImport.reset()}
                />
            ) : null}

            <section className="space-y-4">
                <SectionHeader
                    title="Latest import summary"
                    description="Values below come from the import API. No analytical KPIs are shown on this page."
                />
                {latestImport.isLoading ? <LoadingState label="Loading latest import" /> : null}
                {latestImport.isError ? (
                    <ErrorState
                        message={getErrorMessage(latestImport.error)}
                        onRetry={() => latestImport.refetch()}
                    />
                ) : null}
                {latestImport.data === null ? (
                    <EmptyState
                        title="No import has been run yet"
                        description="Start a local import or upload the nine Olist CSV files to create the first summary."
                    />
                ) : null}
                {latestImport.data ? <ImportSummaryPanel summary={latestImport.data} /> : null}
            </section>

            <Dialog open={replaceOpen} onOpenChange={setReplaceOpen}>
                <DialogContent className="sm:max-w-md">
                    <DialogHeader>
                        <DialogTitle>Replace the active dataset?</DialogTitle>
                        <DialogDescription>
                            A successful import will replace the currently loaded analytical
                            dataset. A failed import keeps the previous dataset available.
                        </DialogDescription>
                    </DialogHeader>
                    <DialogFooter>
                        <Button
                            type="button"
                            variant="outline"
                            onClick={() => setReplaceOpen(false)}
                        >
                            Cancel
                        </Button>
                        <Button
                            type="button"
                            onClick={() => {
                                form.setValue('confirmReplace', true);
                                setReplaceOpen(false);
                                startImport.mutate({ mode: pendingMode, confirmReplace: true });
                            }}
                        >
                            Replace and import
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </div>
    );
}

function datasetRetentionMessage(summary: ImportSummary): string | null {
    if (summary.status !== 'failed') {
        return null;
    }
    if (summary.previousDatasetRetained) {
        return 'This import failed. Analysis continues to use the previous successful dataset.';
    }
    return 'This import failed. No analytical dataset is loaded.';
}

function ImportSummaryPanel({ summary }: { summary: ImportSummary }) {
    const retentionMessage = datasetRetentionMessage(summary);

    return (
        <div className="space-y-4">
            <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
                <SummaryStat label="Status" value={<StatusBadge status={summary.status} />} />
                <SummaryStat label="Progress" value={`${summary.progressPercent}%`} />
                <SummaryStat label="Duration" value={formatDuration(summary.elapsedMs)} />
                <SummaryStat
                    label="Errors / warnings"
                    value={`${formatInteger(summary.errorCount)} / ${formatInteger(summary.warningCount)}`}
                />
            </div>
            <div className="grid gap-3 md:grid-cols-2">
                <SummaryStat label="Started" value={formatTimestamp(summary.startedAt)} />
                <SummaryStat
                    label="Finished"
                    value={summary.finishedAt ? formatTimestamp(summary.finishedAt) : 'In progress'}
                />
            </div>
            {summary.currentStep ? (
                <p className="text-sm text-muted-foreground">{summary.currentStep}</p>
            ) : null}
            {retentionMessage ? (
                <p className="rounded-md border border-border bg-surface px-4 py-3 text-sm text-foreground">
                    {retentionMessage}
                </p>
            ) : null}
            {summary.status === 'succeeded' ? (
                <p className="text-sm text-muted-foreground">
                    This successful import is the active analytical dataset. File results show
                    records read, records imported and records rejected.
                </p>
            ) : null}
            <p className="text-sm text-muted-foreground">
                Import-level errors stop the load before records are stored. Record-level validation
                errors identify the file, source row, field and rule. Blocking errors prevent the
                new files from replacing the active dataset. Warnings are stored without rewriting
                source values.
            </p>
            {summary.files.length > 0 ? (
                <DataTable
                    columns={importFileColumns}
                    data={summary.files}
                    caption="Import file results"
                />
            ) : (
                <EmptyState
                    title="File results are not available yet"
                    description="The import is still checking or validating source files."
                />
            )}
            {(summary.warningCountsByType ?? []).length > 0 ? (
                <DataTable
                    columns={importWarningCountColumns}
                    data={summary.warningCountsByType}
                    caption="Warning counts by type"
                />
            ) : summary.warningCount > 0 ? (
                <EmptyState
                    title="Warning type totals are not stored for this import"
                    description="The overall warning count is available. Type totals are recorded for imports run after warning-count persistence was added."
                />
            ) : (
                <EmptyState
                    title="No warnings were recorded"
                    description="This import did not detect data-quality warnings."
                />
            )}
            <ImportIssuesPanel summary={summary} />
        </div>
    );
}

function ImportIssuesPanel({ summary }: { summary: ImportSummary }) {
    const [severity, setSeverity] = useState<'all' | ImportIssueSeverity>('all');
    const [page, setPage] = useState(1);
    const pageSize = 25;
    const issues = useQuery({
        queryKey: queryKeys.imports.issues(summary.importBatchId, { severity, page }),
        queryFn: () =>
            fetchImportIssues(summary.importBatchId, {
                severity: severity === 'all' ? undefined : severity,
                limit: pageSize,
                offset: (page - 1) * pageSize,
            }),
        enabled: summary.status !== 'running',
    });

    useEffect(() => {
        setPage(1);
    }, [severity, summary.importBatchId]);

    const totalPages =
        issues.data && issues.data.total > 0 ? Math.ceil(issues.data.total / pageSize) : 0;

    return (
        <section className="space-y-4">
            <SectionHeader
                title="Import issues"
                description="Each row shows the file, source row, field, rule and a plain-language reason. Warning rows are a bounded stored sample; the warning count above is the full total."
            />
            <SelectFilter
                id="issue-severity"
                label="Issue severity"
                value={severity}
                onValueChange={(value) => setSeverity(value as 'all' | ImportIssueSeverity)}
                options={[
                    { value: 'all', label: 'All stored issues' },
                    { value: 'error', label: 'Record-level errors' },
                    { value: 'warning', label: 'Warnings' },
                ]}
            />
            {issues.isLoading ? <LoadingState label="Loading import issues" /> : null}
            {issues.isError ? (
                <ErrorState
                    message={getErrorMessage(issues.error)}
                    onRetry={() => issues.refetch()}
                />
            ) : null}
            {issues.data && issues.data.issues.length === 0 ? (
                <EmptyState
                    title="No stored issues for this filter"
                    description="A successful audited load can still record warnings. If the total warning count is zero and this list is empty, no stored issues were kept."
                />
            ) : null}
            {issues.data && issues.data.issues.length > 0 ? (
                <>
                    <p className="text-sm text-muted-foreground">
                        Showing stored issues {formatInteger(issues.data.offset + 1)}–
                        {formatInteger(issues.data.offset + issues.data.issues.length)} of{' '}
                        {formatInteger(issues.data.total)}. Blocking-error total:{' '}
                        {formatInteger(summary.errorCount)}. Warning total:{' '}
                        {formatInteger(summary.warningCount)}.
                    </p>
                    <DataTable
                        columns={importIssueColumns}
                        data={issues.data.issues}
                        caption="Import issue records"
                    />
                    <PaginationBar
                        page={page}
                        totalPages={totalPages}
                        totalRows={issues.data.total}
                        onPageChange={setPage}
                    />
                </>
            ) : null}
        </section>
    );
}

function SummaryStat({ label, value }: { label: string; value: ReactNode }) {
    return (
        <div className="rounded-md border border-border bg-surface px-4 py-3">
            <p className="text-xs tracking-wide text-muted-foreground uppercase">{label}</p>
            <div className="mt-1 text-sm font-medium text-foreground">{value}</div>
        </div>
    );
}
