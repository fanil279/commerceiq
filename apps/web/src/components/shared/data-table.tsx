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

const features = tableFeatures({});

type DataTableProps<TData extends RowData> = {
    columns: Array<ColumnDef<typeof features, TData>>;
    data: TData[];
    caption?: string;
    emptyMessage?: string;
};

export function createDataColumnHelper<TData extends RowData>() {
    return createColumnHelper<typeof features, TData>();
}

export function DataTable<TData extends RowData>({
    columns,
    data,
    caption,
    emptyMessage = 'No rows to display.',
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
                            {group.headers.map((header) => (
                                <TableHead key={header.id}>
                                    {header.isPlaceholder ? null : (
                                        <table.FlexRender header={header} />
                                    )}
                                </TableHead>
                            ))}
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
