import type { ImportFileSummary } from '@commerceiq/shared';
import { createDataColumnHelper } from '@/components/shared/data-table';

const helper = createDataColumnHelper<ImportFileSummary>();

export const importFileColumns = helper.columns([
    helper.accessor('fileName', { header: 'File processed' }),
    helper.accessor('rowsRead', { header: 'Records read' }),
    helper.accessor('rowsStored', { header: 'Records imported' }),
    helper.accessor('rowsRejected', { header: 'Records rejected' }),
    helper.accessor('warningCount', { header: 'Warnings' }),
]);
