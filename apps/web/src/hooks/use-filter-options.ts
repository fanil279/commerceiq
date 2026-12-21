'use client';

import { useQuery } from '@tanstack/react-query';
import { fetchFilterOptions } from '@/lib/analytics-api';
import { queryKeys } from '@/lib/query-keys';

export function useFilterOptions() {
    return useQuery({
        queryKey: queryKeys.analytics.filters(),
        queryFn: fetchFilterOptions,
        staleTime: 5 * 60_000,
    });
}
