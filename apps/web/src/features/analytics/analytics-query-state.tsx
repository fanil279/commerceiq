'use client';

import Link from 'next/link';
import type { ReactNode } from 'react';
import { EmptyState } from '@/components/shared/empty-state';
import { ErrorState } from '@/components/shared/error-state';
import { LoadingState } from '@/components/shared/loading-state';
import { buttonVariants } from '@/components/ui/button';
import { getErrorMessage, isNotFoundError } from '@/lib/api-error';
import { cn } from '@/lib/utils';

type AnalyticsQueryStateProps = {
    isLoading: boolean;
    isUpdating?: boolean;
    isError: boolean;
    error: unknown;
    isEmpty?: boolean;
    emptyTitle?: string;
    emptyDescription?: string;
    onRetry: () => void;
    children: ReactNode;
};

export function AnalyticsQueryState({
    isLoading,
    isUpdating = false,
    isError,
    error,
    isEmpty = false,
    emptyTitle = 'No rows match the current filters',
    emptyDescription = 'Clear or widen the filters to inspect the loaded dataset.',
    onRetry,
    children,
}: AnalyticsQueryStateProps) {
    if (isLoading) {
        return <LoadingState label="Loading analytical data" />;
    }

    if (isError && isNotFoundError(error)) {
        return (
            <EmptyState
                title="No analytical dataset is loaded"
                description="Import the Olist CSV files before opening operational analysis."
                action={
                    <Link href="/import" className={cn(buttonVariants())}>
                        Go to import
                    </Link>
                }
            />
        );
    }

    if (isError) {
        return <ErrorState message={getErrorMessage(error)} onRetry={onRetry} />;
    }

    if (isEmpty) {
        return <EmptyState title={emptyTitle} description={emptyDescription} />;
    }

    return (
        <div className="space-y-4" aria-busy={isUpdating}>
            {isUpdating ? (
                <p
                    className="rounded-md border border-border bg-surface px-4 py-3 text-sm text-muted-foreground"
                    role="status"
                >
                    Updating results for the current filters. Previous results stay visible until
                    the new response arrives.
                </p>
            ) : null}
            {children}
        </div>
    );
}
