'use client';

import type { CategoryRow, ProductRow } from '@commerceiq/shared';
import { useMemo, useState } from 'react';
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
import { useCategoriesQuery } from '@/hooks/use-analytics-queries';

const categoryHelper = createDataColumnHelper<CategoryRow>();
const categoryColumns = categoryHelper.columns([
    categoryHelper.accessor('category', { header: 'Category' }),
    categoryHelper.accessor('itemCount', { header: 'Items' }),
    categoryHelper.accessor('orderCount', { header: 'Orders' }),
    categoryHelper.accessor('merchandiseValue', {
        header: 'Merchandise',
        cell: (info) => formatCurrency(info.getValue()),
    }),
    categoryHelper.accessor('freightValue', {
        header: 'Freight',
        cell: (info) => formatCurrency(info.getValue()),
    }),
    categoryHelper.accessor('reviewScore', {
        header: 'Review score',
        cell: (info) => formatScore(info.getValue()),
    }),
    categoryHelper.accessor('scoredOrders', { header: 'Scored orders' }),
]);

const productHelper = createDataColumnHelper<ProductRow>();
const productColumns = productHelper.columns([
    productHelper.accessor('productId', { header: 'Product' }),
    productHelper.accessor('category', { header: 'Category' }),
    productHelper.accessor('itemCount', { header: 'Items' }),
    productHelper.accessor('orderCount', { header: 'Orders' }),
    productHelper.accessor('merchandiseValue', {
        header: 'Merchandise',
        cell: (info) => formatCurrency(info.getValue()),
    }),
    productHelper.accessor('reviewScore', {
        header: 'Review score',
        cell: (info) => formatScore(info.getValue()),
    }),
    productHelper.accessor('scoredOrders', { header: 'Scored orders' }),
]);

const EMPTY_CATEGORIES: CategoryRow[] = [];
const EMPTY_PRODUCTS: ProductRow[] = [];

function compareCategory(
    left: CategoryRow,
    right: CategoryRow,
    sortBy: string,
    sortDir: 'asc' | 'desc',
) {
    const direction = sortDir === 'asc' ? 1 : -1;
    if (sortBy === 'category') {
        return left.category.localeCompare(right.category) * direction;
    }
    const leftValue = left[sortBy as keyof CategoryRow];
    const rightValue = right[sortBy as keyof CategoryRow];
    if (typeof leftValue === 'number' && typeof rightValue === 'number') {
        return (leftValue - rightValue) * direction;
    }
    if (leftValue === null) {
        return 1;
    }
    if (rightValue === null) {
        return -1;
    }
    return 0;
}

export function CategoriesPage() {
    const { filters, queryFilters, dateError, update, reset } = useAnalyticsFilters();
    const [sortBy, setSortBy] = useState('merchandiseValue');
    const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc');
    const categories = useCategoriesQuery(queryFilters, dateError);

    const sortedRows = useMemo(() => {
        const rows = categories.data?.rows ?? EMPTY_CATEGORIES;
        return [...rows].sort((left, right) => compareCategory(left, right, sortBy, sortDir));
    }, [categories.data?.rows, sortBy, sortDir]);

    return (
        <div className="space-y-6">
            <PageHeader
                title="Product and category analytics"
                description="Category labels use the product mapping, including missing and untranslated source names."
                breadcrumbs={[{ href: '/', label: 'Workspace' }, { label: 'Categories' }]}
            />
            <AnalyticsFilters
                filters={filters}
                dateError={dateError}
                showCategory
                showSearch
                searchLabel="Product search"
                searchPlaceholder="Search by product ID"
                onChange={update}
                onReset={reset}
            />
            {dateError ? <InvalidDateState message={dateError} /> : null}
            {dateError ? null : (
                <AnalyticsQueryState
                    isLoading={categories.isLoading}
                    isUpdating={categories.isFetching && categories.isPlaceholderData}
                    isError={categories.isError}
                    error={categories.error}
                    isEmpty={
                        categories.data?.rows.length === 0 && categories.data.products.length === 0
                    }
                    onRetry={() => categories.refetch()}
                >
                    {categories.data ? (
                        <div className="space-y-6">
                            <div className="grid gap-3 md:grid-cols-2">
                                <KpiCard
                                    label="Categories in result"
                                    value={formatInteger(categories.data.rows.length)}
                                    note="Item-level totals for the sales population"
                                />
                                <KpiCard
                                    label="Products in result"
                                    value={formatInteger(categories.data.pagination.totalRows)}
                                    note={categories.data.reviewRule}
                                />
                            </div>
                            <div className="grid gap-4 xl:grid-cols-2">
                                <AnalyticsBarChart
                                    title="Category merchandise comparison"
                                    description="Leading categories by merchandise value."
                                    data={categories.data.rows.slice(0, 12).map((row) => ({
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
                                <AnalyticsBarChart
                                    title="Category item volume"
                                    description="Item counts provide the denominator for category comparisons."
                                    data={categories.data.rows.slice(0, 12).map((row) => ({
                                        category: row.category,
                                        itemCount: row.itemCount,
                                    }))}
                                    xKey="category"
                                    yLabel="Items"
                                    layout="vertical"
                                    series={[{ key: 'itemCount', label: 'Items' }]}
                                />
                            </div>
                            <DataTable
                                columns={categoryColumns}
                                data={sortedRows.length > 0 ? sortedRows : EMPTY_CATEGORIES}
                                caption="Category comparison"
                                sortBy={sortBy}
                                sortDir={sortDir}
                                sortableColumns={[
                                    'category',
                                    'itemCount',
                                    'orderCount',
                                    'merchandiseValue',
                                    'freightValue',
                                    'reviewScore',
                                ]}
                                onSortChange={(columnId) => {
                                    setSortDir((current) =>
                                        sortBy === columnId && current === 'desc' ? 'asc' : 'desc',
                                    );
                                    setSortBy(columnId);
                                }}
                            />
                            <DataTable
                                columns={productColumns}
                                data={
                                    categories.data.products.length > 0
                                        ? categories.data.products
                                        : EMPTY_PRODUCTS
                                }
                                caption="Product performance summary"
                                emptyMessage="No products match the current filters."
                            />
                            <PaginationBar
                                page={categories.data.pagination.page}
                                totalPages={categories.data.pagination.totalPages}
                                totalRows={categories.data.pagination.totalRows}
                                onPageChange={(page) => update({ page })}
                            />
                        </div>
                    ) : null}
                </AnalyticsQueryState>
            )}
        </div>
    );
}
