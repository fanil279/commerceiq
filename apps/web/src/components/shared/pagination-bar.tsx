'use client';

import { Button } from '@/components/ui/button';

type PaginationBarProps = {
    page: number;
    totalPages: number;
    totalRows: number;
    onPageChange: (page: number) => void;
};

export function PaginationBar({ page, totalPages, totalRows, onPageChange }: PaginationBarProps) {
    return (
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-sm text-muted-foreground">
                Page {totalPages === 0 ? 0 : page} of {totalPages} · {totalRows} rows
            </p>
            <div className="flex gap-2">
                <Button
                    type="button"
                    variant="outline"
                    disabled={page <= 1}
                    onClick={() => onPageChange(page - 1)}
                >
                    Previous
                </Button>
                <Button
                    type="button"
                    variant="outline"
                    disabled={totalPages === 0 || page >= totalPages}
                    onClick={() => onPageChange(page + 1)}
                >
                    Next
                </Button>
            </div>
        </div>
    );
}
