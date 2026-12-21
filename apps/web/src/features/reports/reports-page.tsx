'use client';

import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { reportKeySchema, type ReportKey } from '@commerceiq/shared';
import { useMemo, useState } from 'react';
import { DataTable, createDataColumnHelper } from '@/components/shared/data-table';
import { PageHeader } from '@/components/shared/page-header';
import { PaginationBar } from '@/components/shared/pagination-bar';
import { SelectFilter } from '@/components/shared/select-filter';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { AnalyticsFilters } from '@/features/analytics/analytics-filters';
import { AnalyticsQueryState } from '@/features/analytics/analytics-query-state';
import {
    formatCurrency,
    formatDays,
    formatDecimal,
    formatInteger,
    formatScore,
    formatTimestamp,
} from '@/features/analytics/format';
import { InvalidDateState } from '@/features/analytics/invalid-date-state';
import { KpiCard } from '@/features/analytics/kpi-card';
import { useAnalyticsFilters } from '@/hooks/use-analytics-filters';
import { useFilterOptions } from '@/hooks/use-filter-options';
import { fetchReport } from '@/lib/analytics-api';
import { queryKeys } from '@/lib/query-keys';

type ReportRow = Record<string, string | number | null>;

const REPORT_OPTIONS = [
    { value: 'orders', label: 'Orders' },
    { value: 'delivery', label: 'Delivery' },
    { value: 'sellers', label: 'Sellers' },
    { value: 'categories', label: 'Categories' },
    { value: 'reviews', label: 'Reviews' },
] as const;

const SERVER_SORTABLE: Record<ReportKey, string[]> = {
    orders: [
        'orderId',
        'orderStatus',
        'purchaseTimestamp',
        'customerState',
        'merchandiseValue',
        'paymentValue',
    ],
    delivery: [],
    sellers: ['sellerId', 'itemCount', 'orderCount', 'merchandiseValue', 'reviewScore'],
    categories: [],
    reviews: [],
};

function formatCell(key: string, value: string | number | null): string {
    if (value === null) {
        return 'Unavailable';
    }
    if (typeof value === 'number') {
        if (key.toLowerCase().includes('rate') || key === 'share') {
            return `${(value * 100).toFixed(2)}%`;
        }
        if (key.toLowerCase().includes('value')) {
            return formatCurrency(value);
        }
        if (key.toLowerCase().includes('days')) {
            return formatDays(value);
        }
        if (key.toLowerCase().includes('score')) {
            return formatScore(value);
        }
        return formatInteger(value);
    }
    if (key.toLowerCase().includes('timestamp')) {
        return formatTimestamp(value);
    }
    return value;
}

function formatSummary(label: string, value: string): string {
    if (value === 'Unavailable' || value.endsWith('%')) {
        return value;
    }
    const numeric = Number(value);
    if (!Number.isFinite(numeric)) {
        return value;
    }
    const lower = label.toLowerCase();
    if (lower.includes('value')) {
        return formatCurrency(numeric);
    }
    if (lower.includes('score')) {
        return formatScore(numeric);
    }
    if (lower.includes('days')) {
        return formatDays(numeric);
    }
    if (Number.isInteger(numeric)) {
        return formatInteger(numeric);
    }
    return formatDecimal(numeric);
}

export function ReportsPage() {
    const [reportKey, setReportKey] = useState<ReportKey>('orders');
    const { filters, queryFilters, dateError, update, reset } = useAnalyticsFilters({
        sortBy: 'purchaseTimestamp',
    });
    const options = useFilterOptions();
    const report = useQuery({
        queryKey: queryKeys.analytics.report(reportKey, queryFilters),
        queryFn: () => fetchReport(reportKey, queryFilters),
        enabled: !dateError,
        placeholderData: keepPreviousData,
    });

    const helper = useMemo(() => createDataColumnHelper<ReportRow>(), []);
    const columns = useMemo(() => {
        const reportColumns = report.data?.columns ?? [];
        return helper.columns(
            reportColumns.map((column) =>
                helper.accessor((row) => row[column.key], {
                    id: column.key,
                    header: column.label,
                    cell: (info) => formatCell(column.key, info.getValue() ?? null),
                }),
            ),
        );
    }, [helper, report.data?.columns]);

    return (
        <div className="space-y-6">
            <PageHeader
                title="Reports"
                description="Decision-support tables with the same filters, definitions and exclusions as the analysis pages."
                breadcrumbs={[{ href: '/', label: 'Workspace' }, { label: 'Reports' }]}
            />
            <Card>
                <CardHeader>
                    <CardTitle>Report</CardTitle>
                </CardHeader>
                <CardContent className="max-w-sm">
                    <SelectFilter
                        id="report-key"
                        label="Report view"
                        value={reportKey}
                        onValueChange={(value) => {
                            const parsed = reportKeySchema.safeParse(value);
                            if (parsed.success) {
                                setReportKey(parsed.data);
                                update({ page: 1, search: '' });
                            }
                        }}
                        options={[...REPORT_OPTIONS]}
                    />
                </CardContent>
            </Card>
            <AnalyticsFilters
                filters={filters}
                dateError={dateError}
                customerStates={options.data?.customerStates}
                sellerStates={options.data?.sellerStates}
                categories={options.data?.categories}
                showStatus={reportKey !== 'delivery'}
                showCustomerState={
                    reportKey === 'orders' || reportKey === 'delivery' || reportKey === 'reviews'
                }
                showSellerState={reportKey === 'sellers'}
                showSellerId={reportKey === 'sellers'}
                showCategory={reportKey === 'categories'}
                showSearch={
                    reportKey === 'orders' || reportKey === 'sellers' || reportKey === 'categories'
                }
                searchLabel="Report search"
                searchPlaceholder="Search the selected report"
                onChange={update}
                onReset={reset}
            />
            {dateError ? <InvalidDateState message={dateError} /> : null}
            {dateError ? null : (
                <AnalyticsQueryState
                    isLoading={report.isLoading}
                    isError={report.isError}
                    error={report.error}
                    isEmpty={report.data?.pagination.totalRows === 0}
                    onRetry={() => report.refetch()}
                >
                    {report.data ? (
                        <div className="space-y-6">
                            <div>
                                <h2 className="text-base font-semibold">{report.data.title}</h2>
                                <p className="mt-1 text-sm text-muted-foreground">
                                    Loaded period{' '}
                                    {report.data.period.minPurchaseDate ?? 'unavailable'} to{' '}
                                    {report.data.period.maxPurchaseDate ?? 'unavailable'}
                                </p>
                            </div>
                            <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
                                {report.data.summaries.map((item) => (
                                    <KpiCard
                                        key={item.label}
                                        label={item.label}
                                        value={formatSummary(item.label, item.value)}
                                    />
                                ))}
                            </div>
                            <div className="grid gap-4 lg:grid-cols-2">
                                <Card>
                                    <CardHeader>
                                        <CardTitle>Definitions</CardTitle>
                                    </CardHeader>
                                    <CardContent>
                                        <ul className="list-disc space-y-2 pl-5 text-sm text-muted-foreground">
                                            {report.data.definitions.map((item) => (
                                                <li key={item}>{item}</li>
                                            ))}
                                        </ul>
                                    </CardContent>
                                </Card>
                                <Card>
                                    <CardHeader>
                                        <CardTitle>Exclusions</CardTitle>
                                    </CardHeader>
                                    <CardContent>
                                        <ul className="list-disc space-y-2 pl-5 text-sm text-muted-foreground">
                                            {report.data.exclusions.map((item) => (
                                                <li key={item}>{item}</li>
                                            ))}
                                        </ul>
                                    </CardContent>
                                </Card>
                            </div>
                            <DataTable
                                columns={columns}
                                data={report.data.rows}
                                caption={report.data.title}
                                sortBy={filters.sortBy}
                                sortDir={filters.sortDir}
                                sortableColumns={SERVER_SORTABLE[reportKey]}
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
                                page={report.data.pagination.page}
                                totalPages={report.data.pagination.totalPages}
                                totalRows={report.data.pagination.totalRows}
                                onPageChange={(page) => update({ page })}
                            />
                        </div>
                    ) : null}
                </AnalyticsQueryState>
            )}
        </div>
    );
}
