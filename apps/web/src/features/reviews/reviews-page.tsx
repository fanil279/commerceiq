'use client';

import type { ReviewsResponse } from '@commerceiq/shared';
import { DataTable, createDataColumnHelper } from '@/components/shared/data-table';
import { PageHeader } from '@/components/shared/page-header';
import { AnalyticsFilters } from '@/features/analytics/analytics-filters';
import { AnalyticsQueryState } from '@/features/analytics/analytics-query-state';
import { InvalidDateState } from '@/features/analytics/invalid-date-state';
import { AnalyticsBarChart } from '@/features/analytics/charts';
import { formatInteger, formatPercent, formatScore } from '@/features/analytics/format';
import { KpiCard } from '@/features/analytics/kpi-card';
import { useAnalyticsFilters } from '@/hooks/use-analytics-filters';
import { useReviewsQuery } from '@/hooks/use-analytics-queries';

type ReviewRow = ReviewsResponse['distribution'][number];
const helper = createDataColumnHelper<ReviewRow>();
const columns = helper.columns([
    helper.accessor('score', { header: 'Score' }),
    helper.accessor('count', { header: 'Orders' }),
    helper.accessor('share', {
        header: 'Share',
        cell: (info) => formatPercent(info.getValue()),
    }),
]);
const EMPTY_ROWS: ReviewRow[] = [];

export function ReviewsPage() {
    const { filters, queryFilters, dateError, update, reset } = useAnalyticsFilters();
    const reviews = useReviewsQuery(queryFilters, dateError);

    return (
        <div className="space-y-6">
            <PageHeader
                title="Customer reviews"
                description="Review indicators use the latest review for each order."
                breadcrumbs={[{ href: '/', label: 'Workspace' }, { label: 'Reviews' }]}
            />
            <AnalyticsFilters
                filters={filters}
                dateError={dateError}
                showCustomerState
                onChange={update}
                onReset={reset}
            />
            {dateError ? <InvalidDateState message={dateError} /> : null}
            {dateError ? null : (
                <AnalyticsQueryState
                    isLoading={reviews.isLoading}
                    isUpdating={reviews.isFetching && reviews.isPlaceholderData}
                    isError={reviews.isError}
                    error={reviews.error}
                    isEmpty={
                        reviews.data?.scoredOrders === 0 && reviews.data.unreviewedOrders === 0
                    }
                    onRetry={() => reviews.refetch()}
                >
                    {reviews.data ? (
                        <div className="space-y-6">
                            <div className="grid gap-3 md:grid-cols-3">
                                <KpiCard
                                    label="Average review score"
                                    value={formatScore(reviews.data.averageReviewScore)}
                                    note={`${formatInteger(reviews.data.scoredOrders)} scored orders`}
                                />
                                <KpiCard
                                    label="Scored orders"
                                    value={formatInteger(reviews.data.scoredOrders)}
                                />
                                <KpiCard
                                    label="Unreviewed orders"
                                    value={formatInteger(reviews.data.unreviewedOrders)}
                                    note="Excluded from the average"
                                />
                            </div>
                            <div className="grid gap-4 xl:grid-cols-2">
                                <AnalyticsBarChart
                                    title="Review score distribution"
                                    description="Order-level latest-review counts for scores 1 to 5."
                                    data={reviews.data.distribution.map((row) => ({
                                        score: String(row.score),
                                        count: row.count,
                                    }))}
                                    xKey="score"
                                    yLabel="Orders"
                                    series={[{ key: 'count', label: 'Orders' }]}
                                />
                                <AnalyticsBarChart
                                    title="Review score by delivery outcome"
                                    description="Eligible delivered orders with a latest review."
                                    data={reviews.data.deliveryComparison.map((row) => ({
                                        outcome: row.outcome === 'on_time' ? 'On time' : 'Late',
                                        averageReviewScore:
                                            row.averageReviewScore === null
                                                ? null
                                                : Number(row.averageReviewScore.toFixed(2)),
                                    }))}
                                    xKey="outcome"
                                    yLabel="Average score"
                                    series={[
                                        {
                                            key: 'averageReviewScore',
                                            label: 'Average review score',
                                        },
                                    ]}
                                />
                            </div>
                            <DataTable
                                columns={columns}
                                data={
                                    reviews.data.distribution.length > 0
                                        ? reviews.data.distribution
                                        : EMPTY_ROWS
                                }
                                caption="Review distribution"
                            />
                        </div>
                    ) : null}
                </AnalyticsQueryState>
            )}
        </div>
    );
}
