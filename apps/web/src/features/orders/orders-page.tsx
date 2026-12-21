'use client';

import type { OrderRow } from '@commerceiq/shared';
import { DataTable, createDataColumnHelper } from '@/components/shared/data-table';
import { PageHeader } from '@/components/shared/page-header';
import { PaginationBar } from '@/components/shared/pagination-bar';
import { AnalyticsFilters } from '@/features/analytics/analytics-filters';
import { AnalyticsQueryState } from '@/features/analytics/analytics-query-state';
import { InvalidDateState } from '@/features/analytics/invalid-date-state';
import { AnalyticsBarChart, AnalyticsLineChart } from '@/features/analytics/charts';
import {
    formatCurrency,
    formatDelayDays,
    formatDeliveryOutcome,
    formatInteger,
    formatTimestamp,
} from '@/features/analytics/format';
import { KpiCard } from '@/features/analytics/kpi-card';
import { useAnalyticsFilters } from '@/hooks/use-analytics-filters';
import { useOrdersQuery } from '@/hooks/use-analytics-queries';

const helper = createDataColumnHelper<OrderRow>();
const columns = helper.columns([
    helper.accessor('orderId', { header: 'Order' }),
    helper.accessor('orderStatus', { header: 'Status' }),
    helper.accessor('purchaseTimestamp', {
        header: 'Purchased',
        cell: (info) => formatTimestamp(info.getValue()),
    }),
    helper.accessor('customerState', { header: 'State' }),
    helper.accessor('merchandiseValue', {
        header: 'Merchandise',
        cell: (info) => formatCurrency(info.getValue()),
    }),
    helper.accessor('freightValue', {
        header: 'Freight',
        cell: (info) => formatCurrency(info.getValue()),
    }),
    helper.accessor('paymentValue', {
        header: 'Payment',
        cell: (info) => formatCurrency(info.getValue()),
    }),
    helper.accessor('estimatedDeliveryDate', {
        header: 'Estimated delivery',
        cell: (info) => formatTimestamp(info.getValue()),
    }),
    helper.accessor('deliveredCustomerDate', {
        header: 'Customer delivery',
        cell: (info) => formatTimestamp(info.getValue()),
    }),
    helper.accessor('deliveredCarrierDate', {
        header: 'Carrier handover',
        cell: (info) => formatTimestamp(info.getValue()),
    }),
    helper.accessor('deliveryDelayDays', {
        header: 'Delivery delay',
        cell: (info) => formatDelayDays(info.getValue()),
    }),
    helper.accessor('deliveryOutcome', {
        header: 'Delivery status',
        cell: (info) => formatDeliveryOutcome(info.getValue()),
    }),
]);

const EMPTY_ROWS: OrderRow[] = [];

export function OrdersPage() {
    const { filters, queryFilters, dateError, update, reset } = useAnalyticsFilters({
        sortBy: 'purchaseTimestamp',
    });
    const orders = useOrdersQuery(queryFilters, dateError);

    return (
        <div className="space-y-6">
            <PageHeader
                title="Orders"
                description="Order volume, status distribution, monetary summaries and order-level detail."
                breadcrumbs={[{ href: '/', label: 'Workspace' }, { label: 'Orders' }]}
            />
            <AnalyticsFilters
                filters={filters}
                dateError={dateError}
                showCustomerState
                showSearch
                searchLabel="Order search"
                searchPlaceholder="Search by order ID"
                onChange={update}
                onReset={reset}
            />
            {dateError ? <InvalidDateState message={dateError} /> : null}
            {dateError ? null : (
                <AnalyticsQueryState
                    isLoading={orders.isLoading}
                    isUpdating={orders.isFetching && orders.isPlaceholderData}
                    isError={orders.isError}
                    error={orders.error}
                    isEmpty={orders.data?.summaries.totalOrders === 0}
                    onRetry={() => orders.refetch()}
                >
                    {orders.data ? (
                        <div className="space-y-6">
                            <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
                                <KpiCard
                                    label="Orders"
                                    value={formatInteger(orders.data.summaries.totalOrders)}
                                />
                                <KpiCard
                                    label="Merchandise value"
                                    value={formatCurrency(orders.data.summaries.merchandiseValue)}
                                    note="Sum of item price for matching orders"
                                />
                                <KpiCard
                                    label="Freight value"
                                    value={formatCurrency(orders.data.summaries.freightValue)}
                                />
                                <KpiCard
                                    label="Payment value"
                                    value={formatCurrency(orders.data.summaries.paymentValue)}
                                    note={`${formatInteger(orders.data.summaries.ordersWithoutItems)} orders have no items`}
                                />
                            </div>
                            <div className="grid gap-4 xl:grid-cols-2">
                                <AnalyticsLineChart
                                    title="Order volume trend"
                                    description="Monthly order counts for the active filters."
                                    data={orders.data.orderTrend}
                                    xKey="month"
                                    yLabel="Orders"
                                    series={[{ key: 'orderCount', label: 'Orders' }]}
                                />
                                <AnalyticsBarChart
                                    title="Order status distribution"
                                    description="Counts use the eight source status values."
                                    data={orders.data.statusCounts}
                                    xKey="status"
                                    yLabel="Orders"
                                    series={[{ key: 'count', label: 'Orders' }]}
                                />
                            </div>
                            <DataTable
                                columns={columns}
                                data={orders.data.rows.length > 0 ? orders.data.rows : EMPTY_ROWS}
                                caption="Order records"
                                sortBy={filters.sortBy}
                                sortDir={filters.sortDir}
                                sortableColumns={[
                                    'orderId',
                                    'orderStatus',
                                    'purchaseTimestamp',
                                    'customerState',
                                    'merchandiseValue',
                                    'paymentValue',
                                    'estimatedDeliveryDate',
                                    'deliveredCustomerDate',
                                    'deliveredCarrierDate',
                                    'deliveryDelayDays',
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
                                page={orders.data.pagination.page}
                                totalPages={orders.data.pagination.totalPages}
                                totalRows={orders.data.pagination.totalRows}
                                onPageChange={(page) => update({ page })}
                            />
                        </div>
                    ) : null}
                </AnalyticsQueryState>
            )}
        </div>
    );
}
