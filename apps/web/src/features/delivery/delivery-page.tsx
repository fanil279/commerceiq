'use client';

import type { DeliveryOrderRow, DeliveryResponse } from '@commerceiq/shared';
import { DataTable, createDataColumnHelper } from '@/components/shared/data-table';
import { PageHeader } from '@/components/shared/page-header';
import { PaginationBar } from '@/components/shared/pagination-bar';
import { AnalyticsFilters } from '@/features/analytics/analytics-filters';
import { AnalyticsQueryState } from '@/features/analytics/analytics-query-state';
import { InvalidDateState } from '@/features/analytics/invalid-date-state';
import { AnalyticsBarChart, AnalyticsLineChart } from '@/features/analytics/charts';
import {
    formatDays,
    formatDelayDays,
    formatDeliveryOutcome,
    formatInteger,
    formatPercent,
    formatTimestamp,
} from '@/features/analytics/format';
import { KpiCard } from '@/features/analytics/kpi-card';
import { useAnalyticsFilters } from '@/hooks/use-analytics-filters';
import { useDeliveryQuery } from '@/hooks/use-analytics-queries';

type StateRow = DeliveryResponse['byCustomerState'][number];
const helper = createDataColumnHelper<StateRow>();
const columns = helper.columns([
    helper.accessor('customerState', { header: 'Customer state' }),
    helper.accessor('eligibleOrders', { header: 'Eligible orders' }),
    helper.accessor('lateOrders', { header: 'Late orders' }),
    helper.accessor('lateDeliveryRate', {
        header: 'Late-delivery rate',
        cell: (info) => formatPercent(info.getValue()),
    }),
    helper.accessor('averageDeliveryDays', {
        header: 'Average duration',
        cell: (info) => formatDays(info.getValue()),
    }),
]);
const orderHelper = createDataColumnHelper<DeliveryOrderRow>();
const orderColumns = orderHelper.columns([
    orderHelper.accessor('orderId', { header: 'Order' }),
    orderHelper.accessor('customerState', { header: 'State' }),
    orderHelper.accessor('purchaseTimestamp', {
        header: 'Purchased',
        cell: (info) => formatTimestamp(info.getValue()),
    }),
    orderHelper.accessor('estimatedDeliveryDate', {
        header: 'Estimated delivery',
        cell: (info) => formatTimestamp(info.getValue()),
    }),
    orderHelper.accessor('deliveredCustomerDate', {
        header: 'Customer delivery',
        cell: (info) => formatTimestamp(info.getValue()),
    }),
    orderHelper.accessor('deliveredCarrierDate', {
        header: 'Carrier handover',
        cell: (info) => formatTimestamp(info.getValue()),
    }),
    orderHelper.accessor('deliveryDelayDays', {
        header: 'Delivery delay',
        cell: (info) => formatDelayDays(info.getValue()),
    }),
    orderHelper.accessor('deliveryOutcome', {
        header: 'Delivery status',
        cell: (info) => formatDeliveryOutcome(info.getValue()),
    }),
]);
const EMPTY_ROWS: StateRow[] = [];
const EMPTY_ORDER_ROWS: DeliveryOrderRow[] = [];

export function DeliveryPage() {
    const { filters, queryFilters, dateError, update, reset } = useAnalyticsFilters({
        sortBy: 'purchaseTimestamp',
    });
    const delivery = useDeliveryQuery(queryFilters, dateError);

    return (
        <div className="space-y-6">
            <PageHeader
                title="Delivery performance"
                description="Duration, lateness and estimate comparisons for delivered orders with a customer delivery date."
                breadcrumbs={[{ href: '/', label: 'Workspace' }, { label: 'Delivery' }]}
            />
            <AnalyticsFilters
                filters={filters}
                dateError={dateError}
                showCustomerState
                showStatus={false}
                showSearch
                searchLabel="Order search"
                searchPlaceholder="Search by order ID"
                onChange={update}
                onReset={reset}
            />
            {dateError ? <InvalidDateState message={dateError} /> : null}
            {dateError ? null : (
                <AnalyticsQueryState
                    isLoading={delivery.isLoading}
                    isUpdating={delivery.isFetching && delivery.isPlaceholderData}
                    isError={delivery.isError}
                    error={delivery.error}
                    isEmpty={delivery.data?.kpis.eligibleOrders === 0}
                    emptyTitle="No eligible delivered orders"
                    emptyDescription="Delivery KPIs need delivered orders with a customer delivery date."
                    onRetry={() => delivery.refetch()}
                >
                    {delivery.data ? (
                        <div className="space-y-6">
                            <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
                                <KpiCard
                                    label="Average delivery duration"
                                    value={formatDays(delivery.data.kpis.averageDeliveryDays)}
                                    note={`${formatInteger(delivery.data.kpis.eligibleOrders)} eligible orders`}
                                />
                                <KpiCard
                                    label="Late-delivery rate"
                                    value={formatPercent(delivery.data.kpis.lateDeliveryRate)}
                                    note={`${formatInteger(delivery.data.kpis.lateOrders)} late orders`}
                                />
                                <KpiCard
                                    label="On-time delivery rate"
                                    value={formatPercent(delivery.data.kpis.onTimeDeliveryRate)}
                                    note={`${formatInteger(delivery.data.kpis.onTimeOrders)} on-time orders`}
                                />
                                <KpiCard
                                    label="Excluded delivered orders"
                                    value={formatInteger(
                                        delivery.data.kpis.excludedDeliveredOrders,
                                    )}
                                    note="Missing customer delivery date"
                                />
                            </div>
                            <div className="grid gap-4 xl:grid-cols-2">
                                <AnalyticsBarChart
                                    title="Estimated versus actual delivery"
                                    description="Calendar-date comparison. Delivery on the estimate date is on time."
                                    data={delivery.data.estimateComparison}
                                    xKey="label"
                                    yLabel="Orders"
                                    series={[{ key: 'count', label: 'Orders' }]}
                                />
                                <AnalyticsLineChart
                                    title="Late-delivery trend"
                                    description="Late-delivery rate by purchase month for eligible delivered orders."
                                    data={delivery.data.deliveryTrend.map((row) => ({
                                        month: row.month,
                                        lateDeliveryPercent:
                                            row.lateDeliveryRate === null
                                                ? null
                                                : Number((row.lateDeliveryRate * 100).toFixed(2)),
                                    }))}
                                    xKey="month"
                                    yLabel="Late rate (%)"
                                    series={[
                                        { key: 'lateDeliveryPercent', label: 'Late-delivery rate' },
                                    ]}
                                />
                            </div>
                            <AnalyticsLineChart
                                title="Average delivery duration trend"
                                description="Purchase-to-customer delivery duration in days, by purchase month."
                                data={delivery.data.deliveryTrend.map((row) => ({
                                    month: row.month,
                                    averageDeliveryDays:
                                        row.averageDeliveryDays === null
                                            ? null
                                            : Number(row.averageDeliveryDays.toFixed(2)),
                                }))}
                                xKey="month"
                                yLabel="Days"
                                series={[{ key: 'averageDeliveryDays', label: 'Average days' }]}
                            />
                            <DataTable
                                columns={columns}
                                data={
                                    delivery.data.byCustomerState.length > 0
                                        ? delivery.data.byCustomerState
                                        : EMPTY_ROWS
                                }
                                caption="Delivery comparison by customer state"
                            />
                            <p className="text-sm text-muted-foreground">
                                Delivery delay is the calendar-day difference between customer
                                delivery and the estimated date. Carrier handover is shown as an
                                order attribute and is not used to decide lateness.
                            </p>
                            <DataTable
                                columns={orderColumns}
                                data={
                                    delivery.data.orders.length > 0
                                        ? delivery.data.orders
                                        : EMPTY_ORDER_ROWS
                                }
                                caption="Delivered order dates"
                                sortBy={filters.sortBy}
                                sortDir={filters.sortDir}
                                sortableColumns={[
                                    'orderId',
                                    'purchaseTimestamp',
                                    'customerState',
                                    'estimatedDeliveryDate',
                                    'deliveredCustomerDate',
                                    'deliveredCarrierDate',
                                    'deliveryDelayDays',
                                    'deliveryOutcome',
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
                                page={delivery.data.pagination.page}
                                totalPages={delivery.data.pagination.totalPages}
                                totalRows={delivery.data.pagination.totalRows}
                                onPageChange={(page) => update({ page })}
                            />
                        </div>
                    ) : null}
                </AnalyticsQueryState>
            )}
        </div>
    );
}
