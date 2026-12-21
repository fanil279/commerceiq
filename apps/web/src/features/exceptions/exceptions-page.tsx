'use client';

import type { ExceptionRecordsResponse, ExceptionType } from '@commerceiq/shared';
import { useState } from 'react';
import { DataTable, createDataColumnHelper } from '@/components/shared/data-table';
import { PageHeader } from '@/components/shared/page-header';
import { PaginationBar } from '@/components/shared/pagination-bar';
import { SearchField } from '@/components/shared/search-field';
import { SelectFilter } from '@/components/shared/select-filter';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { AnalyticsFilters } from '@/features/analytics/analytics-filters';
import { AnalyticsQueryState } from '@/features/analytics/analytics-query-state';
import { InvalidDateState } from '@/features/analytics/invalid-date-state';
import { formatInteger, formatTimestamp } from '@/features/analytics/format';
import { KpiCard } from '@/features/analytics/kpi-card';
import { useAnalyticsFilters } from '@/hooks/use-analytics-filters';
import { useExceptionRecordsQuery, useExceptionsQuery } from '@/hooks/use-analytics-queries';

type ExceptionRow = ExceptionRecordsResponse['rows'][number];

const EXCEPTION_OPTIONS: Array<{ value: ExceptionType; label: string }> = [
    {
        value: 'missing_customer_delivery_date',
        label: 'Delivered orders missing a customer delivery date',
    },
    { value: 'orders_without_items', label: 'Orders without items' },
    { value: 'orders_without_payments', label: 'Orders without payments' },
    { value: 'orders_without_reviews', label: 'Orders without reviews' },
    { value: 'uncategorised_products', label: 'Products with no category' },
    { value: 'untranslated_categories', label: 'Products with untranslated categories' },
];

const PRODUCT_TYPES = new Set<ExceptionType>(['uncategorised_products', 'untranslated_categories']);

const helper = createDataColumnHelper<ExceptionRow>();
const orderColumns = helper.columns([
    helper.accessor('orderId', {
        header: 'Order',
        cell: (info) => info.getValue() ?? 'Unavailable',
    }),
    helper.accessor('orderStatus', {
        header: 'Status',
        cell: (info) => info.getValue() ?? 'Unavailable',
    }),
    helper.accessor('purchaseTimestamp', {
        header: 'Purchased',
        cell: (info) => formatTimestamp(info.getValue()),
    }),
    helper.accessor('customerState', {
        header: 'State',
        cell: (info) => info.getValue() ?? 'Unavailable',
    }),
    helper.accessor('estimatedDeliveryDate', {
        header: 'Estimated delivery',
        cell: (info) => formatTimestamp(info.getValue()),
    }),
    helper.accessor('deliveredCarrierDate', {
        header: 'Carrier handover',
        cell: (info) => formatTimestamp(info.getValue()),
    }),
    helper.accessor('deliveredCustomerDate', {
        header: 'Customer delivery',
        cell: (info) => formatTimestamp(info.getValue()),
    }),
]);
const productColumns = helper.columns([
    helper.accessor('productId', {
        header: 'Product',
        cell: (info) => info.getValue() ?? 'Unavailable',
    }),
    helper.accessor('categoryName', {
        header: 'Category',
        cell: (info) => info.getValue() ?? 'missing',
    }),
]);
const EMPTY_ROWS: ExceptionRow[] = [];

export function ExceptionsPage() {
    const { filters, queryFilters, dateError, update, reset } = useAnalyticsFilters({
        sortBy: 'purchaseTimestamp',
    });
    const [exceptionType, setExceptionType] = useState<ExceptionType>(
        'missing_customer_delivery_date',
    );
    const counts = useExceptionsQuery();
    const productList = PRODUCT_TYPES.has(exceptionType);
    const records = useExceptionRecordsQuery(
        queryFilters,
        exceptionType,
        productList ? undefined : dateError,
    );

    return (
        <div className="space-y-6">
            <PageHeader
                title="Exceptions"
                description="Data-quality records that affect KPI interpretation. Counts for the unfiltered dataset come from the exception API."
                breadcrumbs={[{ href: '/', label: 'Workspace' }, { label: 'Exceptions' }]}
            />
            <AnalyticsQueryState
                isLoading={counts.isLoading}
                isError={counts.isError}
                error={counts.error}
                onRetry={() => counts.refetch()}
            >
                {counts.data ? (
                    <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
                        <KpiCard
                            label="Missing customer delivery date"
                            value={formatInteger(counts.data.deliveredMissingCustomerDate)}
                            note="Excluded from duration, late and on-time rates"
                        />
                        <KpiCard
                            label="Orders without items"
                            value={formatInteger(counts.data.ordersWithoutItems)}
                            note="Remain in order counts"
                        />
                        <KpiCard
                            label="Orders without payments"
                            value={formatInteger(counts.data.ordersWithoutPayments)}
                            note="Omitted from payment-value totals"
                        />
                        <KpiCard
                            label="Orders without reviews"
                            value={formatInteger(counts.data.ordersWithoutReviews)}
                            note="Excluded from average review score"
                        />
                        <KpiCard
                            label="Uncategorised products"
                            value={formatInteger(counts.data.uncategorisedProducts)}
                            note="Reported in the missing category group"
                        />
                        <KpiCard
                            label="Untranslated categories"
                            value={formatInteger(counts.data.untranslatedCategories.length)}
                            note={
                                counts.data.untranslatedCategories.length > 0
                                    ? counts.data.untranslatedCategories.join(', ')
                                    : 'None'
                            }
                        />
                    </div>
                ) : null}
            </AnalyticsQueryState>

            <Card>
                <CardHeader>
                    <CardTitle>Exception list</CardTitle>
                </CardHeader>
                <CardContent>
                    <SelectFilter
                        id="exception-type"
                        label="Exception type"
                        value={exceptionType}
                        onValueChange={(value) => {
                            setExceptionType(value as ExceptionType);
                            update({ page: 1, search: '' });
                        }}
                        options={EXCEPTION_OPTIONS}
                    />
                </CardContent>
            </Card>

            {productList ? (
                <Card>
                    <CardHeader className="flex flex-row items-start justify-between gap-3">
                        <div>
                            <CardTitle>Filters</CardTitle>
                            <p className="mt-1 text-sm text-muted-foreground">
                                Product exceptions are dataset-level records. Purchase-date and
                                customer-state filters apply to order exception lists.
                            </p>
                        </div>
                        <Button type="button" variant="outline" onClick={reset}>
                            Clear filters
                        </Button>
                    </CardHeader>
                    <CardContent>
                        <SearchField
                            id="analytics-search"
                            label="Product search"
                            value={filters.search}
                            placeholder="Search by product ID or category"
                            onChange={(search) => update({ search })}
                        />
                    </CardContent>
                </Card>
            ) : (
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
            )}
            {dateError && !productList ? <InvalidDateState message={dateError} /> : null}
            {dateError && !productList ? null : (
                <AnalyticsQueryState
                    isLoading={records.isLoading}
                    isUpdating={records.isFetching && records.isPlaceholderData}
                    isError={records.isError}
                    error={records.error}
                    isEmpty={records.data?.pagination.totalRows === 0}
                    emptyTitle="No exception records match the current filters"
                    emptyDescription="Clear or widen the filters, or choose another exception type."
                    onRetry={() => records.refetch()}
                >
                    {records.data ? (
                        <div className="space-y-4">
                            <div className="space-y-1">
                                <h2 className="text-sm font-semibold text-foreground">
                                    {records.data.title}
                                </h2>
                                <p className="text-sm text-muted-foreground">
                                    {records.data.exclusion}
                                </p>
                            </div>
                            <DataTable
                                columns={productList ? productColumns : orderColumns}
                                data={records.data.rows.length > 0 ? records.data.rows : EMPTY_ROWS}
                                caption="Exception records"
                                sortBy={filters.sortBy}
                                sortDir={filters.sortDir}
                                sortableColumns={
                                    productList
                                        ? []
                                        : [
                                              'orderId',
                                              'orderStatus',
                                              'purchaseTimestamp',
                                              'customerState',
                                              'estimatedDeliveryDate',
                                              'deliveredCarrierDate',
                                              'deliveredCustomerDate',
                                          ]
                                }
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
                                page={records.data.pagination.page}
                                totalPages={records.data.pagination.totalPages}
                                totalRows={records.data.pagination.totalRows}
                                onPageChange={(page) => update({ page })}
                            />
                        </div>
                    ) : null}
                </AnalyticsQueryState>
            )}
        </div>
    );
}
