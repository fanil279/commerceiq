import { createReadStream } from 'node:fs';
import { parse } from 'csv-parse';

export type CsvRow = Record<string, string>;

export async function forEachCsvRow(
    filePath: string,
    onRow: (row: CsvRow, rowNumber: number) => void,
): Promise<{ columns: string[]; recordCount: number }> {
    const parser = createReadStream(filePath).pipe(
        parse({
            bom: true,
            columns: true,
            skip_empty_lines: true,
            relax_column_count: false,
            trim: false,
        }),
    );

    let columns: string[] = [];
    let recordCount = 0;

    for await (const record of parser) {
        const row = record as CsvRow;
        if (columns.length === 0) {
            columns = Object.keys(row);
        }
        recordCount += 1;
        onRow(row, recordCount);
    }

    return { columns, recordCount };
}

export function isMissing(value: string | undefined): boolean {
    return value === undefined || value.trim() === '';
}
