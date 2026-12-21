import type { ImportWarningCount } from '@commerceiq/shared';
import { createDataColumnHelper } from '@/components/shared/data-table';
import { formatInteger } from '@/features/analytics/format';

const helper = createDataColumnHelper<ImportWarningCount>();

export const importWarningCountColumns = helper.columns([
    helper.accessor('ruleCode', { header: 'Warning type' }),
    helper.accessor('count', {
        header: 'Count',
        cell: (info) => formatInteger(info.getValue()),
    }),
]);
