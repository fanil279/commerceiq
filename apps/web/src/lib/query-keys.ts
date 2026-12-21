export const queryKeys = {
    imports: {
        all: ['imports'] as const,
        latest: () => [...queryKeys.imports.all, 'latest'] as const,
        detail: (importBatchId: string) =>
            [...queryKeys.imports.all, 'detail', importBatchId] as const,
        issues: (importBatchId: string, query: unknown) =>
            [...queryKeys.imports.all, 'issues', importBatchId, query] as const,
    },
    analytics: {
        all: ['analytics'] as const,
        filters: () => [...queryKeys.analytics.all, 'filters'] as const,
        dashboard: (filters: unknown) =>
            [...queryKeys.analytics.all, 'dashboard', filters] as const,
        orders: (filters: unknown) => [...queryKeys.analytics.all, 'orders', filters] as const,
        delivery: (filters: unknown) => [...queryKeys.analytics.all, 'delivery', filters] as const,
        sellers: (filters: unknown) => [...queryKeys.analytics.all, 'sellers', filters] as const,
        categories: (filters: unknown) =>
            [...queryKeys.analytics.all, 'categories', filters] as const,
        reviews: (filters: unknown) => [...queryKeys.analytics.all, 'reviews', filters] as const,
        report: (reportKey: string, filters: unknown) =>
            [...queryKeys.analytics.all, 'report', reportKey, filters] as const,
        exceptions: () => [...queryKeys.analytics.all, 'exceptions'] as const,
        exceptionRecords: (exceptionType: string, filters: unknown) =>
            [...queryKeys.analytics.all, 'exception-records', exceptionType, filters] as const,
    },
};
