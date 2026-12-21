import {
    categoriesResponseSchema,
    dashboardResponseSchema,
    deliveryResponseSchema,
    exceptionRecordsResponseSchema,
    exceptionsResponseSchema,
    filterOptionsResponseSchema,
    ordersResponseSchema,
    reportResponseSchema,
    reviewsResponseSchema,
    sellersResponseSchema,
    type ExceptionType,
    type ReportKey,
} from '@commerceiq/shared';
import { apiFetch, type QueryValue } from '@/lib/api';

export type AnalyticsFilterState = {
    startDate: string;
    endDate: string;
    status: string;
    customerState: string;
    sellerId: string;
    sellerState: string;
    category: string;
    search: string;
    page: number;
    pageSize: number;
    sortBy: string;
    sortDir: 'asc' | 'desc';
};

export const DEFAULT_ANALYTICS_FILTERS: AnalyticsFilterState = {
    startDate: '',
    endDate: '',
    status: 'all',
    customerState: 'all',
    sellerId: '',
    sellerState: 'all',
    category: 'all',
    search: '',
    page: 1,
    pageSize: 25,
    sortBy: '',
    sortDir: 'desc',
};

export function toAnalyticsQuery(filters: AnalyticsFilterState): Record<string, QueryValue> {
    return {
        startDate: filters.startDate || undefined,
        endDate: filters.endDate || undefined,
        status: filters.status !== 'all' ? filters.status : undefined,
        customerState: filters.customerState !== 'all' ? filters.customerState : undefined,
        sellerId: filters.sellerId || undefined,
        sellerState: filters.sellerState !== 'all' ? filters.sellerState : undefined,
        category: filters.category !== 'all' ? filters.category : undefined,
        search: filters.search || undefined,
        page: filters.page,
        pageSize: filters.pageSize,
        sortBy: filters.sortBy || undefined,
        sortDir: filters.sortDir,
    };
}

export async function fetchFilterOptions() {
    return filterOptionsResponseSchema.parse(await apiFetch<unknown>('/filters'));
}

export async function fetchDashboard(filters: AnalyticsFilterState) {
    return dashboardResponseSchema.parse(
        await apiFetch<unknown>('/dashboard', undefined, toAnalyticsQuery(filters)),
    );
}

export async function fetchOrders(filters: AnalyticsFilterState) {
    return ordersResponseSchema.parse(
        await apiFetch<unknown>('/orders', undefined, toAnalyticsQuery(filters)),
    );
}

export async function fetchDelivery(filters: AnalyticsFilterState) {
    return deliveryResponseSchema.parse(
        await apiFetch<unknown>('/delivery', undefined, toAnalyticsQuery(filters)),
    );
}

export async function fetchSellers(filters: AnalyticsFilterState) {
    return sellersResponseSchema.parse(
        await apiFetch<unknown>('/sellers', undefined, toAnalyticsQuery(filters)),
    );
}

export async function fetchCategories(filters: AnalyticsFilterState) {
    return categoriesResponseSchema.parse(
        await apiFetch<unknown>('/categories', undefined, toAnalyticsQuery(filters)),
    );
}

export async function fetchReviews(filters: AnalyticsFilterState) {
    return reviewsResponseSchema.parse(
        await apiFetch<unknown>('/reviews', undefined, toAnalyticsQuery(filters)),
    );
}

export async function fetchReport(reportKey: ReportKey, filters: AnalyticsFilterState) {
    return reportResponseSchema.parse(
        await apiFetch<unknown>(`/reports/${reportKey}`, undefined, toAnalyticsQuery(filters)),
    );
}

export async function fetchExceptions() {
    return exceptionsResponseSchema.parse(await apiFetch<unknown>('/exceptions'));
}

export async function fetchExceptionRecords(
    filters: AnalyticsFilterState,
    exceptionType: ExceptionType,
) {
    return exceptionRecordsResponseSchema.parse(
        await apiFetch<unknown>('/exceptions/records', undefined, {
            ...toAnalyticsQuery(filters),
            exceptionType,
        }),
    );
}
