import { createHash } from 'node:crypto';
import { readdir } from 'node:fs/promises';
import path from 'node:path';
import { forEachCsvRow, isMissing, type CsvRow } from './csv';
import { inferValueType, mergeTypes, parseTimestamp, type InferredType } from './infer';

export type ColumnProfile = {
    name: string;
    inferredType: InferredType;
    missingCount: number;
    distinctCount: number;
    unique: boolean;
    min?: string;
    max?: string;
    numericMin?: number;
    numericMax?: number;
    invalidTimestampCount: number;
    sampleValues: string[];
    topValues: Array<{ value: string; count: number }>;
};

export type FileProfile = {
    fileName: string;
    recordCount: number;
    columnCount: number;
    columns: string[];
    duplicateRowCount: number;
    columnProfiles: ColumnProfile[];
    sha256: string;
};

type MutableColumn = {
    name: string;
    inferredType: InferredType;
    missingCount: number;
    values: Map<string, number>;
    invalidTimestampCount: number;
    numericMin?: number;
    numericMax?: number;
    min?: string;
    max?: string;
};

const CATEGORICAL_LIMIT = 25;

function updateMinMax(column: MutableColumn, value: string): void {
    if (column.min === undefined || value < column.min) {
        column.min = value;
    }
    if (column.max === undefined || value > column.max) {
        column.max = value;
    }
}

export async function listCsvFiles(rawDir: string): Promise<string[]> {
    const entries = await readdir(rawDir);
    return entries.filter((entry) => entry.toLowerCase().endsWith('.csv')).sort();
}

export async function hashFile(filePath: string): Promise<string> {
    const { createReadStream } = await import('node:fs');
    const hash = createHash('sha256');
    const stream = createReadStream(filePath);
    for await (const chunk of stream) {
        hash.update(chunk as Buffer);
    }
    return hash.digest('hex');
}

export async function profileCsvFile(filePath: string): Promise<FileProfile> {
    const fileName = path.basename(filePath);
    const columns = new Map<string, MutableColumn>();
    const rowHashes = new Map<string, number>();

    const { columns: header, recordCount } = await forEachCsvRow(filePath, (row: CsvRow) => {
        const rowKey = JSON.stringify(row);
        rowHashes.set(rowKey, (rowHashes.get(rowKey) ?? 0) + 1);

        for (const [name, rawValue] of Object.entries(row)) {
            let column = columns.get(name);
            if (!column) {
                column = {
                    name,
                    inferredType: 'empty',
                    missingCount: 0,
                    values: new Map<string, number>(),
                    invalidTimestampCount: 0,
                };
                columns.set(name, column);
            }

            if (isMissing(rawValue)) {
                column.missingCount += 1;
                continue;
            }

            const value = rawValue;
            column.values.set(value, (column.values.get(value) ?? 0) + 1);
            column.inferredType = mergeTypes(column.inferredType, inferValueType(value));
            updateMinMax(column, value);

            const looksLikeDateField =
                name.includes('date') || name.includes('timestamp') || name.endsWith('_at');
            if (looksLikeDateField && parseTimestamp(value) === null) {
                column.invalidTimestampCount += 1;
            }

            if (NUMBER_LIKE(value)) {
                const numeric = Number(value);
                column.numericMin =
                    column.numericMin === undefined
                        ? numeric
                        : Math.min(column.numericMin, numeric);
                column.numericMax =
                    column.numericMax === undefined
                        ? numeric
                        : Math.max(column.numericMax, numeric);
            }
        }
    });

    let duplicateRowCount = 0;
    for (const count of rowHashes.values()) {
        if (count > 1) {
            duplicateRowCount += count - 1;
        }
    }

    const columnProfiles: ColumnProfile[] = header.map((name) => {
        const column = columns.get(name);
        if (!column) {
            return {
                name,
                inferredType: 'empty',
                missingCount: recordCount,
                distinctCount: 0,
                unique: false,
                invalidTimestampCount: 0,
                sampleValues: [],
                topValues: [],
            };
        }

        const ranked = [...column.values.entries()].sort((left, right) => right[1] - left[1]);
        const topValues =
            ranked.length <= CATEGORICAL_LIMIT ||
            name.includes('status') ||
            name.includes('type') ||
            name.includes('state') ||
            name.includes('score')
                ? ranked.slice(0, CATEGORICAL_LIMIT).map(([value, count]) => ({ value, count }))
                : ranked.slice(0, 8).map(([value, count]) => ({ value, count }));

        return {
            name,
            inferredType: column.inferredType,
            missingCount: column.missingCount,
            distinctCount: column.values.size,
            unique: column.missingCount === 0 && column.values.size === recordCount,
            min: column.min,
            max: column.max,
            numericMin: column.numericMin,
            numericMax: column.numericMax,
            invalidTimestampCount: column.invalidTimestampCount,
            sampleValues: ranked.slice(0, 5).map(([value]) => value),
            topValues,
        };
    });

    return {
        fileName,
        recordCount,
        columnCount: header.length,
        columns: header,
        duplicateRowCount,
        columnProfiles,
        sha256: await hashFile(filePath),
    };
}

function NUMBER_LIKE(value: string): boolean {
    return /^-?\d+(\.\d+)?$/.test(value);
}
