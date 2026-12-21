'use client';

import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { PageHeader } from '@/components/shared/page-header';
import { SectionHeader } from '@/components/shared/section-header';
import { AnalyticsFilters } from '@/features/analytics/analytics-filters';
import { AnalyticsQueryState } from '@/features/analytics/analytics-query-state';
import { InvalidDateState } from '@/features/analytics/invalid-date-state';
import { AnalyticsBarChart, AnalyticsLineChart } from '@/features/analytics/charts';
import {
    formatCurrency,
    formatDays,
    formatInteger,
    formatPercent,
    formatScore,
} from '@/features/analytics/format';
import { KpiCard } from '@/features/analytics/kpi-card';
import { useAnalyticsFilters } from '@/hooks/use-analytics-filters';
import { useFilterOptions } from '@/hooks/use-filter-options';
import { fetchDashboard } from '@/lib/analytics-api';
import { queryKeys } from '@/lib/query-keys';

export function DashboardPage() {
    const { filters, queryFilters, dateError, update, reset } = useAnalyticsFilters();
    const options = useFilterOptions();
    const dashboard = useQuery({
        queryKey: queryKeys.analytics.dashboard(queryFilters),
        queryFn: () => fetchDashboard(queryFilters),
        enabled: !dateError,
        placeholderData: keepPreviousData,
    });

    const periodLabel = dashboard.data
        ? `Loaded period ${dashboard.data.period.minPurchaseDate ?? 'unavailable'} to ${dashboard.data.period.maxPurchaseDate ?? 'unavailable'}`
        : undefined;

    return (
        <div className="space-y-6">
            <PageHeader
                title="Operations overview"
                description="Marketplace order, sales, delivery and review indicators for the selected purchase-date range."
                breadcrumbs={[{ href: '/', label: 'Workspace' }, { label: 'Dashboard' }]}
            />
            <AnalyticsFilters
                filters={filters}
                dateError={dateError}
                customerStates={options.data?.customerStates}
                showCustomerState
                periodLabel={periodLabel}
                onChange={update}
                onReset={reset}
            />
            {dateError ? <InvalidDateState message={dateError} /> : null}
            {dateError ? null : (
                <AnalyticsQueryState
                    isLoading={dashboard.isLoading}
                    isError={dashboard.isError}
                    error={dashboard.error}
                    isEmpty={dashboard.data?.kpis.totalOrders === 0}
                    onRetry={() => dashboard.refetch()}
                >
                    {dashboard.data ? (
                        <div className="space-y-8">
                            <section className="space-y-3">
                                <SectionHeader
                                    title="Operational KPIs"
                                    description="Counts use order rows. Sales measures stay separate. Delivery and review figures show their eligible populations."
                                />
                                <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
                                    <KpiCard
                                        label="Total orders"
                                        value={formatInteger(dashboard.data.kpis.totalOrders)}
                                        note="All orders in the active filters"
                                    />
                                    <KpiCard
                                        label="Delivered orders"
                                        value={formatInteger(dashboard.data.kpis.deliveredOrders)}
                                        note="Status delivered"
                                    />
                                    <KpiCard
                                        label="Cancelled orders"
                                        value={formatInteger(dashboard.data.kpis.cancelledOrders)}
                                        note="Status canceled only"
                                    />
                                    <KpiCard
                                        label="Late-delivery rate"
                                        value={formatPercent(dashboard.data.kpis.lateDeliveryRate)}
                                        note={`${formatInteger(dashboard.data.populations.deliveryEligibleOrders)} eligible delivered orders; ${formatInteger(dashboard.data.exclusions.deliveredMissingCustomerDate)} excluded`}
                                    />
                                    <KpiCard
                                        label="Average review score"
                                        value={formatScore(dashboard.data.kpis.averageReviewScore)}
                                        note={`${formatInteger(dashboard.data.populations.scoredOrders)} scored orders; ${formatInteger(dashboard.data.exclusions.unreviewedOrders)} unreviewed`}
                                    />
                                    <KpiCard
                                        label="Merchandise value"
                                        value={formatCurrency(dashboard.data.kpis.merchandiseValue)}
                                        note="Delivered orders with items, unless a status filter is applied"
                                    />
                                    <KpiCard
                                        label="Freight value"
                                        value={formatCurrency(dashboard.data.kpis.freightValue)}
                                        note="Same sales population as merchandise value"
                                    />
                                    <KpiCard
                                        label="Payment value"
                                        value={formatCurrency(dashboard.data.kpis.paymentValue)}
                                        note={`${formatInteger(dashboard.data.exclusions.ordersWithoutPayments)} ${
                                            dashboard.data.exclusions.ordersWithoutPayments === 1
                                                ? 'order'
                                                : 'orders'
                                        } without payments`}
                                    />
                                    <KpiCard
                                        label="Merchandise average order value"
                                        value={formatCurrency(
                                            dashboard.data.kpis.merchandiseAverageOrderValue,
                                        )}
                                        note={`${formatInteger(dashboard.data.populations.deliveredSalesOrders)} orders in the sales population`}
                                    />
                                    <KpiCard
                                        label="Average delivery duration"
                                        value={formatDays(dashboard.data.kpis.averageDeliveryDays)}
                                        note="Purchase to customer delivery"
                                    />
                                    <KpiCard
                                        label="On-time delivery rate"
                                        value={formatPercent(
                                            dashboard.data.kpis.onTimeDeliveryRate,
                                        )}
                                        note="Same eligible population as late-delivery rate"
                                    />
                                    <KpiCard
                                        label="Unavailable orders"
                                        value={formatInteger(dashboard.data.kpis.unavailableOrders)}
                                        note="Kept separate from canceled"
                                    />
                                </div>
                            </section>

                            <section className="grid gap-4 xl:grid-cols-2">
                                <AnalyticsLineChart
                                    title="Order activity"
                                    description="Monthly order counts by purchase month."
                                    data={dashboard.data.orderTrend}
                                    xKey="month"
                                    yLabel="Orders"
                                    series={[
                                        { key: 'orderCount', label: 'All orders' },
                                        { key: 'deliveredCount', label: 'Delivered' },
                                        { key: 'cancelledCount', label: 'Canceled' },
                                    ]}
                                />
                                <AnalyticsBarChart
                                    title="Order status distribution"
                                    description="Order-grain counts for the eight source statuses."
                                    data={dashboard.data.statusCounts}
                                    xKey="status"
                                    yLabel="Orders"
                                    series={[{ key: 'count', label: 'Orders' }]}
                                />
                            </section>

                            <section className="grid gap-4 xl:grid-cols-2">
                                <AnalyticsLineChart
                                    title="Delivery performance"
                                    description="Late-delivery rate by purchase month for eligible delivered orders."
                                    data={dashboard.data.deliveryTrend.map((row) => ({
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
                                <AnalyticsBarChart
                                    title="Customer reviews"
                                    description="Order-level latest-review distribution."
                                    data={dashboard.data.reviewDistribution.map((row) => ({
                                        score: String(row.score),
                                        count: row.count,
                                    }))}
                                    xKey="score"
                                    yLabel="Orders"
                                    series={[{ key: 'count', label: 'Orders' }]}
                                />
                            </section>

                            <section className="grid gap-4 xl:grid-cols-2">
                                <AnalyticsBarChart
                                    title="Seller performance"
                                    description="Top sellers by merchandise value in the sales population."
                                    data={dashboard.data.topSellers.map((row) => ({
                                        seller: row.sellerId.slice(0, 8),
                                        merchandiseValue: Number(row.merchandiseValue.toFixed(2)),
                                    }))}
                                    xKey="seller"
                                    yLabel="Merchandise value (BRL)"
                                    layout="vertical"
                                    series={[
                                        { key: 'merchandiseValue', label: 'Merchandise value' },
                                    ]}
                                />
                                <AnalyticsBarChart
                                    title="Product-category performance"
                                    description="Top categories by merchandise value, including missing and untranslated labels."
                                    data={dashboard.data.topCategories.map((row) => ({
                                        category: row.category,
                                        merchandiseValue: Number(row.merchandiseValue.toFixed(2)),
                                    }))}
                                    xKey="category"
                                    yLabel="Merchandise value (BRL)"
                                    layout="vertical"
                                    series={[
                                        { key: 'merchandiseValue', label: 'Merchandise value' },
                                    ]}
                                />
                            </section>
                        </div>
                    ) : null}
                </AnalyticsQueryState>
            )}
        </div>
    );
}
