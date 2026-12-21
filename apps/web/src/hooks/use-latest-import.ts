'use client';

import { useQuery } from '@tanstack/react-query';
import { fetchLatestImport } from '@/features/import/import-api';
import { queryKeys } from '@/lib/query-keys';

export function useLatestImport() {
    return useQuery({
        queryKey: queryKeys.imports.latest(),
        queryFn: fetchLatestImport,
        refetchInterval: (query) => (query.state.data?.status === 'running' ? 2000 : false),
    });
}
