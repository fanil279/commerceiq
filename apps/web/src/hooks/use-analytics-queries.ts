'use client';

import { keepPreviousData, useQuery, type QueryKey } from '@tanstack/react-query';
import type { ExceptionType, ReportKey } from '@commerceiq/shared';
import {
    fetchCategories,
    fetchDashboard,
    fetchDelivery,
    fetchExceptionRecords,
    fetchExceptions,
    fetchOrders,
    fetchReport,
    fetchReviews,
    fetchSellers,
    type AnalyticsFilterState,
} from '@/lib/analytics-api';
import { queryKeys } from '@/lib/query-keys';

function analyticsQueryOptions(dateError?: string) {
    return {
        enabled: !dateError,
        placeholderData: keepPreviousData,
    };
}

export function useDashboardQuery(filters: AnalyticsFilterState, dateError?: string) {
    return useQuery({
        queryKey: queryKeys.analytics.dashboard(filters),
        queryFn: () => fetchDashboard(filters),
        ...analyticsQueryOptions(dateError),
    });
}

export function useOrdersQuery(filters: AnalyticsFilterState, dateError?: string) {
    return useQuery({
        queryKey: queryKeys.analytics.orders(filters),
        queryFn: () => fetchOrders(filters),
        ...analyticsQueryOptions(dateError),
    });
}

export function useDeliveryQuery(filters: AnalyticsFilterState, dateError?: string) {
    return useQuery({
        queryKey: queryKeys.analytics.delivery(filters),
        queryFn: () => fetchDelivery(filters),
        ...analyticsQueryOptions(dateError),
    });
}

export function useSellersQuery(filters: AnalyticsFilterState, dateError?: string) {
    return useQuery({
        queryKey: queryKeys.analytics.sellers(filters),
        queryFn: () => fetchSellers(filters),
        ...analyticsQueryOptions(dateError),
    });
}

export function useCategoriesQuery(filters: AnalyticsFilterState, dateError?: string) {
    return useQuery({
        queryKey: queryKeys.analytics.categories(filters),
        queryFn: () => fetchCategories(filters),
        ...analyticsQueryOptions(dateError),
    });
}

export function useReviewsQuery(filters: AnalyticsFilterState, dateError?: string) {
    return useQuery({
        queryKey: queryKeys.analytics.reviews(filters),
        queryFn: () => fetchReviews(filters),
        ...analyticsQueryOptions(dateError),
    });
}

export function useExceptionsQuery() {
    return useQuery({
        queryKey: queryKeys.analytics.exceptions(),
        queryFn: fetchExceptions,
    });
}

export function useExceptionRecordsQuery(
    filters: AnalyticsFilterState,
    exceptionType: ExceptionType,
    dateError?: string,
) {
    return useQuery({
        queryKey: queryKeys.analytics.exceptionRecords(exceptionType, filters),
        queryFn: () => fetchExceptionRecords(filters, exceptionType),
        ...analyticsQueryOptions(dateError),
    });
}

export function useReportQuery(
    reportKey: ReportKey,
    filters: AnalyticsFilterState,
    dateError?: string,
) {
    return useQuery({
        queryKey: queryKeys.analytics.report(reportKey, filters),
        queryFn: () => fetchReport(reportKey, filters),
        enabled: !dateError,
        placeholderData: (previousData, previousQuery) => {
            const previousKey = previousQuery?.queryKey as QueryKey | undefined;
            return previousKey?.[2] === reportKey ? previousData : undefined;
        },
    });
}
