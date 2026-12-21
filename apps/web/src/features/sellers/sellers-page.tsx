'use client';

import { keepPreviousData, useQuery } from '@tanstack/react-query';
import type { SellerRow } from '@commerceiq/shared';
import { DataTable, createDataColumnHelper } from '@/components/shared/data-table';
import { PageHeader } from '@/components/shared/page-header';
import { PaginationBar } from '@/components/shared/pagination-bar';
import { AnalyticsFilters } from '@/features/analytics/analytics-filters';
import { AnalyticsQueryState } from '@/features/analytics/analytics-query-state';
import { InvalidDateState } from '@/features/analytics/invalid-date-state';
import { AnalyticsBarChart } from '@/features/analytics/charts';
import { formatCurrency, formatInteger, formatScore } from '@/features/analytics/format';
import { KpiCard } from '@/features/analytics/kpi-card';
import { useAnalyticsFilters } from '@/hooks/use-analytics-filters';
import { useFilterOptions } from '@/hooks/use-filter-options';
import { fetchSellers } from '@/lib/analytics-api';
import { queryKeys } from '@/lib/query-keys';

const helper = createDataColumnHelper<SellerRow>();
const columns = helper.columns([
    helper.accessor('sellerId', { header: 'Seller' }),
    helper.accessor('sellerCity', { header: 'City' }),
    helper.accessor('sellerState', { header: 'State' }),
    helper.accessor('itemCount', { header: 'Items' }),
    helper.accessor('orderCount', { header: 'Orders' }),
    helper.accessor('merchandiseValue', {
        header: 'Merchandise',
        cell: (info) => formatCurrency(info.getValue()),
    }),
    helper.accessor('freightValue', {
        header: 'Freight',
        cell: (info) => formatCurrency(info.getValue()),
    }),
    helper.accessor('reviewScore', {
        header: 'Review score',
        cell: (info) => formatScore(info.getValue()),
    }),
    helper.accessor('scoredOrders', { header: 'Scored orders' }),
]);
const EMPTY_ROWS: SellerRow[] = [];

export function SellersPage() {
    const { filters, queryFilters, dateError, update, reset } = useAnalyticsFilters({
        sortBy: 'merchandiseValue',
    });
    const options = useFilterOptions();
    const sellers = useQuery({
        queryKey: queryKeys.analytics.sellers(queryFilters),
        queryFn: () => fetchSellers(queryFilters),
        enabled: !dateError,
        placeholderData: keepPreviousData,
    });

    return (
        <div className="space-y-6">
            <PageHeader
                title="Seller performance"
                description="Seller ranking uses item and order denominators. Review scores stay at single-seller order grain."
                breadcrumbs={[{ href: '/', label: 'Workspace' }, { label: 'Sellers' }]}
            />
            <AnalyticsFilters
                filters={filters}
                dateError={dateError}
                sellerStates={options.data?.sellerStates}
                showSellerState
                showSellerId
                onChange={update}
                onReset={reset}
            />
            {dateError ? <InvalidDateState message={dateError} /> : null}
            {dateError ? null : (
                <AnalyticsQueryState
                    isLoading={sellers.isLoading}
                    isError={sellers.isError}
                    error={sellers.error}
                    isEmpty={sellers.data?.pagination.totalRows === 0}
                    onRetry={() => sellers.refetch()}
                >
                    {sellers.data ? (
                        <div className="space-y-6">
                            <div className="grid gap-3 md:grid-cols-2">
                                <KpiCard
                                    label="Sellers in result"
                                    value={formatInteger(sellers.data.pagination.totalRows)}
                                    note="Sales population uses delivered orders unless a status filter is applied"
                                />
                                <KpiCard
                                    label="Multi-seller orders"
                                    value={formatInteger(sellers.data.multiSellerOrders)}
                                    note={sellers.data.reviewRule}
                                />
                            </div>
                            <AnalyticsBarChart
                                title="Seller merchandise comparison"
                                description="Current result page, ranked by the active table sort."
                                data={sellers.data.rows.map((row) => ({
                                    seller: row.sellerId.slice(0, 8),
                                    merchandiseValue: Number(row.merchandiseValue.toFixed(2)),
                                }))}
                                xKey="seller"
                                yLabel="Merchandise value (BRL)"
                                layout="vertical"
                                series={[{ key: 'merchandiseValue', label: 'Merchandise value' }]}
                            />
                            <DataTable
                                columns={columns}
                                data={sellers.data.rows.length > 0 ? sellers.data.rows : EMPTY_ROWS}
                                caption="Seller ranking"
                                sortBy={filters.sortBy}
                                sortDir={filters.sortDir}
                                sortableColumns={[
                                    'sellerId',
                                    'itemCount',
                                    'orderCount',
                                    'merchandiseValue',
                                    'freightValue',
                                    'reviewScore',
                                ]}
                                onSortChange={(columnId) =>
                                    update({
                                        sortBy: columnId,
                                        sortDir:
                                            filters.sortBy === columnId &&
                                            filters.sortDir === 'desc'
                                                ? 'asc'
                                                : 'desc',
                                    })
                                }
                            />
                            <PaginationBar
                                page={sellers.data.pagination.page}
                                totalPages={sellers.data.pagination.totalPages}
                                totalRows={sellers.data.pagination.totalRows}
                                onPageChange={(page) => update({ page })}
                            />
                        </div>
                    ) : null}
                </AnalyticsQueryState>
            )}
        </div>
    );
}
