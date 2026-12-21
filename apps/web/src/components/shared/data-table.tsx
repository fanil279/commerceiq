'use client';

import {
    createColumnHelper,
    tableFeatures,
    useTable,
    type ColumnDef,
    type RowData,
} from '@tanstack/react-table';
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from '@/components/ui/table';
import { cn } from '@/lib/utils';

const features = tableFeatures({});

type DataTableProps<TData extends RowData> = {
    columns: Array<ColumnDef<typeof features, TData>>;
    data: TData[];
    caption?: string;
    emptyMessage?: string;
    sortBy?: string;
    sortDir?: 'asc' | 'desc';
    sortableColumns?: string[];
    onSortChange?: (columnId: string) => void;
};

export function createDataColumnHelper<TData extends RowData>() {
    return createColumnHelper<typeof features, TData>();
}

export function DataTable<TData extends RowData>({
    columns,
    data,
    caption,
    emptyMessage = 'No rows to display.',
    sortBy,
    sortDir,
    sortableColumns = [],
    onSortChange,
}: DataTableProps<TData>) {
    const table = useTable({
        features,
        columns,
        data,
    });

    return (
        <div className="overflow-hidden rounded-md border border-border bg-surface">
            <Table>
                {caption ? <caption className="sr-only">{caption}</caption> : null}
                <TableHeader>
                    {table.getHeaderGroups().map((group) => (
                        <TableRow key={group.id}>
                            {group.headers.map((header) => {
                                const sortable = sortableColumns.includes(header.column.id);
                                const active = sortBy === header.column.id;
                                return (
                                    <TableHead key={header.id}>
                                        {header.isPlaceholder ? null : sortable ? (
                                            <button
                                                type="button"
                                                className={cn(
                                                    'inline-flex items-center gap-1 font-medium',
                                                    active
                                                        ? 'text-foreground'
                                                        : 'text-muted-foreground',
                                                )}
                                                onClick={() => onSortChange?.(header.column.id)}
                                            >
                                                <table.FlexRender header={header} />
                                                <span aria-hidden="true">
                                                    {active ? (sortDir === 'asc' ? '↑' : '↓') : '↕'}
                                                </span>
                                            </button>
                                        ) : (
                                            <table.FlexRender header={header} />
                                        )}
                                    </TableHead>
                                );
                            })}
                        </TableRow>
                    ))}
                </TableHeader>
                <TableBody>
                    {table.getRowModel().rows.length === 0 ? (
                        <TableRow>
                            <TableCell colSpan={columns.length} className="text-muted-foreground">
                                {emptyMessage}
                            </TableCell>
                        </TableRow>
                    ) : (
                        table.getRowModel().rows.map((row) => (
                            <TableRow key={row.id}>
                                {row.getAllCells().map((cell) => (
                                    <TableCell key={cell.id}>
                                        <table.FlexRender cell={cell} />
                                    </TableCell>
                                ))}
                            </TableRow>
                        ))
                    )}
                </TableBody>
            </Table>
        </div>
    );
}
