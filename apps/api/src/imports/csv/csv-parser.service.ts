import { createReadStream } from 'node:fs';
import { parse } from 'csv-parse';
import { Injectable } from '@nestjs/common';
import { headersMatch } from './field-parsers';

export type CsvRow = Record<string, string>;

export type CsvParseHandlers = {
    onHeader?: (headers: string[]) => void;
    onRow: (row: CsvRow, sourceRowNumber: number) => void | Promise<void>;
};

@Injectable()
export class CsvParserService {
    async parseFile(
        filePath: string,
        handlers: CsvParseHandlers,
    ): Promise<{ headers: string[]; rowsRead: number }> {
        const parser = createReadStream(filePath).pipe(
            parse({
                bom: true,
                columns: true,
                skip_empty_lines: true,
                relax_column_count: false,
                trim: false,
            }),
        );

        let headers: string[] = [];
        let rowsRead = 0;

        for await (const record of parser) {
            const row = record as CsvRow;
            if (headers.length === 0) {
                headers = Object.keys(row);
                handlers.onHeader?.(headers);
            }

            rowsRead += 1;
            await handlers.onRow(row, rowsRead + 1);
        }

        if (headers.length === 0) {
            const headerOnly = await this.readHeaderOnly(filePath);
            headers = headerOnly;
            handlers.onHeader?.(headers);
        }

        return { headers, rowsRead };
    }

    validateHeaders(actual: string[], expected: readonly string[]): boolean {
        return headersMatch(actual, expected);
    }

    private async readHeaderOnly(filePath: string): Promise<string[]> {
        const parser = createReadStream(filePath).pipe(
            parse({
                bom: true,
                to_line: 1,
                trim: false,
            }),
        );

        for await (const record of parser) {
            return record as string[];
        }

        return [];
    }
}
