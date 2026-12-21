'use client';

import Link from 'next/link';
import { EmptyState } from '@/components/shared/empty-state';
import { ErrorState } from '@/components/shared/error-state';
import { LoadingState } from '@/components/shared/loading-state';
import { PageHeader } from '@/components/shared/page-header';
import { StatusBadge } from '@/components/shared/status-badge';
import { buttonVariants } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { useLatestImport } from '@/hooks/use-latest-import';
import { getErrorMessage } from '@/lib/api-error';
import { NAV_ITEMS } from '@/lib/navigation';
import { cn } from '@/lib/utils';

export function WorkspaceOverview() {
    const latestImport = useLatestImport();

    return (
        <div className="space-y-6">
            <PageHeader
                title="Workspace"
                description="CommerceIQ organises historical e-commerce transactions into operational analysis. This foundation exposes navigation, dataset status and the shared interface components."
            />

            <Card>
                <CardHeader>
                    <CardTitle>Dataset status</CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                    {latestImport.isLoading ? (
                        <LoadingState label="Loading dataset status" />
                    ) : null}
                    {latestImport.isError ? (
                        <ErrorState
                            message={getErrorMessage(latestImport.error)}
                            onRetry={() => latestImport.refetch()}
                        />
                    ) : null}
                    {latestImport.data === null ? (
                        <EmptyState
                            title="No analytical dataset is loaded"
                            description="Import the Olist CSV files before opening operational analysis."
                            action={
                                <Link href="/import" className={cn(buttonVariants())}>
                                    Go to import
                                </Link>
                            }
                        />
                    ) : null}
                    {latestImport.data ? (
                        <div className="flex flex-wrap items-center gap-3">
                            <StatusBadge status={latestImport.data.status} />
                            <p className="min-w-0 break-all text-sm text-muted-foreground">
                                Latest batch {latestImport.data.importBatchId} ·{' '}
                                {latestImport.data.currentStep ?? 'No current step'}
                            </p>
                        </div>
                    ) : null}
                </CardContent>
            </Card>

            <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
                {NAV_ITEMS.filter((item) => item.href !== '/').map((item) => (
                    <Link
                        key={item.href}
                        href={item.href}
                        className="rounded-md border border-border bg-surface p-4 shadow-panel transition-colors hover:bg-accent"
                    >
                        <p className="text-sm font-semibold text-foreground">{item.label}</p>
                        <p className="mt-1 text-sm text-muted-foreground">{item.description}</p>
                    </Link>
                ))}
            </div>
        </div>
    );
}
