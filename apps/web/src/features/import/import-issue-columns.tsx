import type { ImportIssueSummary } from '@commerceiq/shared';
import { createDataColumnHelper } from '@/components/shared/data-table';

const helper = createDataColumnHelper<ImportIssueSummary>();

export const importIssueColumns = helper.columns([
    helper.accessor('severity', {
        header: 'Severity',
        cell: (info) => (info.getValue() === 'error' ? 'Error' : 'Warning'),
    }),
    helper.accessor('fileName', { header: 'File' }),
    helper.accessor('sourceRowNumber', {
        header: 'Source row',
        cell: (info) => (info.getValue() === null ? 'Unavailable' : String(info.getValue())),
    }),
    helper.accessor('fieldName', {
        header: 'Field',
        cell: (info) => info.getValue() ?? 'Unavailable',
    }),
    helper.accessor('ruleCode', { header: 'Rule' }),
    helper.accessor('message', { header: 'Reason' }),
]);
