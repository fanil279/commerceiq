'use client';

import { useMemo, useState } from 'react';
import { DEFAULT_ANALYTICS_FILTERS, type AnalyticsFilterState } from '@/lib/analytics-api';
import { useDebouncedValue } from '@/hooks/use-debounced-value';

export function useAnalyticsFilters(initial?: Partial<AnalyticsFilterState>) {
    const [filters, setFilters] = useState<AnalyticsFilterState>({
        ...DEFAULT_ANALYTICS_FILTERS,
        ...initial,
    });
    const debouncedSearch = useDebouncedValue(filters.search);
    const debouncedSellerId = useDebouncedValue(filters.sellerId);

    const dateError =
        filters.startDate && filters.endDate && filters.endDate < filters.startDate
            ? 'End date must be on or after the start date.'
            : undefined;

    const queryFilters = useMemo(
        () => ({
            ...filters,
            search: filters.search === '' ? '' : debouncedSearch,
            sellerId: filters.sellerId === '' ? '' : debouncedSellerId,
        }),
        [debouncedSearch, debouncedSellerId, filters],
    );

    const update = (patch: Partial<AnalyticsFilterState>) => {
        setFilters((current) => ({
            ...current,
            ...patch,
            page:
                patch.page ??
                (patch.startDate !== undefined ||
                patch.endDate !== undefined ||
                patch.status !== undefined ||
                patch.customerState !== undefined ||
                patch.sellerId !== undefined ||
                patch.sellerState !== undefined ||
                patch.category !== undefined ||
                patch.search !== undefined ||
                patch.sortBy !== undefined ||
                patch.sortDir !== undefined
                    ? 1
                    : current.page),
        }));
    };

    const reset = () => setFilters({ ...DEFAULT_ANALYTICS_FILTERS, ...initial });

    return { filters, queryFilters, dateError, update, reset, setFilters };
}
