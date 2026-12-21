export const queryKeys = {
    imports: {
        all: ['imports'] as const,
        latest: () => [...queryKeys.imports.all, 'latest'] as const,
        detail: (importBatchId: string) =>
            [...queryKeys.imports.all, 'detail', importBatchId] as const,
        issues: (importBatchId: string) =>
            [...queryKeys.imports.all, 'issues', importBatchId] as const,
    },
};
