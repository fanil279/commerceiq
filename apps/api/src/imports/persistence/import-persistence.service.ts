import path from 'node:path';
import { Injectable } from '@nestjs/common';
import { OLIST_FILE_NAMES, type OlistFileName } from '@commerceiq/shared';
import { PrismaService } from '../../database/prisma.service';
import { CsvParserService } from '../csv/csv-parser.service';
import {
    mapCustomer,
    mapGeolocation,
    mapOrder,
    mapOrderItem,
    mapPayment,
    mapProduct,
    mapReview,
    mapSeller,
    mapTranslation,
} from './row-mappers';

const BATCH_SIZE = 1000;

type Tx = Parameters<Parameters<PrismaService['$transaction']>[0]>[0];

@Injectable()
export class ImportPersistenceService {
    constructor(
        private readonly prisma: PrismaService,
        private readonly csvParser: CsvParserService,
    ) {}

    async replaceDataset(
        directory: string,
        onProgress?: (step: string, percent: number) => Promise<void>,
    ): Promise<Record<OlistFileName, number>> {
        const storedCounts = Object.fromEntries(
            OLIST_FILE_NAMES.map((fileName) => [fileName, 0]),
        ) as Record<OlistFileName, number>;

        await this.prisma.$transaction(
            async (tx) => {
                await this.clearAnalyticalTables(tx);

                for (const [index, fileName] of OLIST_FILE_NAMES.entries()) {
                    await onProgress?.(
                        `Loading ${fileName}`,
                        40 + Math.round(((index + 1) / OLIST_FILE_NAMES.length) * 55),
                    );
                    storedCounts[fileName] = await this.loadFile(tx, directory, fileName);
                }
            },
            {
                maxWait: 15000,
                timeout: 900000,
            },
        );

        return storedCounts;
    }

    async collectPostLoadWarnings(): Promise<
        Array<{ fileName: string; ruleCode: string; message: string; count: number }>
    > {
        const duplicateRows = await this.prisma.$queryRaw<Array<{ extra_rows: bigint }>>`
            SELECT COALESCE(SUM(cnt - 1), 0) AS extra_rows
            FROM (
                SELECT COUNT(*) AS cnt
                FROM geolocation_observations
                GROUP BY
                    geolocation_zip_code_prefix,
                    geolocation_lat,
                    geolocation_lng,
                    geolocation_city,
                    geolocation_state
                HAVING COUNT(*) > 1
            ) duplicates
        `;

        const extraRows = Number(duplicateRows[0]?.extra_rows ?? 0);
        if (extraRows === 0) {
            return [];
        }

        return [
            {
                fileName: 'olist_geolocation_dataset.csv',
                ruleCode: 'GEOLOCATION_DUPLICATE_ROWS',
                message: `${extraRows} geolocation rows are exact duplicates of another observation.`,
                count: extraRows,
            },
        ];
    }

    private async clearAnalyticalTables(tx: Tx): Promise<void> {
        await tx.geolocationObservation.deleteMany();
        await tx.orderReview.deleteMany();
        await tx.orderPayment.deleteMany();
        await tx.orderItem.deleteMany();
        await tx.order.deleteMany();
        await tx.product.deleteMany();
        await tx.seller.deleteMany();
        await tx.customer.deleteMany();
        await tx.productCategoryTranslation.deleteMany();
    }

    private async loadFile(tx: Tx, directory: string, fileName: OlistFileName): Promise<number> {
        const filePath = path.join(directory, fileName);
        let stored = 0;
        let buffer: unknown[] = [];

        const flush = async () => {
            if (buffer.length === 0) {
                return;
            }

            await this.insertBatch(tx, fileName, buffer);
            stored += buffer.length;
            buffer = [];
        };

        await this.csvParser.parseFile(filePath, {
            onRow: async (row) => {
                buffer.push(this.mapRow(fileName, row));
                if (buffer.length >= BATCH_SIZE) {
                    await flush();
                }
            },
        });

        await flush();
        return stored;
    }

    private mapRow(fileName: OlistFileName, row: Record<string, string>): unknown {
        switch (fileName) {
            case 'product_category_name_translation.csv':
                return mapTranslation(row);
            case 'olist_customers_dataset.csv':
                return mapCustomer(row);
            case 'olist_sellers_dataset.csv':
                return mapSeller(row);
            case 'olist_products_dataset.csv':
                return mapProduct(row);
            case 'olist_orders_dataset.csv':
                return mapOrder(row);
            case 'olist_order_items_dataset.csv':
                return mapOrderItem(row);
            case 'olist_order_payments_dataset.csv':
                return mapPayment(row);
            case 'olist_order_reviews_dataset.csv':
                return mapReview(row);
            case 'olist_geolocation_dataset.csv':
                return mapGeolocation(row);
        }
    }

    private async insertBatch(tx: Tx, fileName: OlistFileName, buffer: unknown[]): Promise<void> {
        switch (fileName) {
            case 'product_category_name_translation.csv':
                await tx.productCategoryTranslation.createMany({ data: buffer as never[] });
                return;
            case 'olist_customers_dataset.csv':
                await tx.customer.createMany({ data: buffer as never[] });
                return;
            case 'olist_sellers_dataset.csv':
                await tx.seller.createMany({ data: buffer as never[] });
                return;
            case 'olist_products_dataset.csv':
                await tx.product.createMany({ data: buffer as never[] });
                return;
            case 'olist_orders_dataset.csv':
                await tx.order.createMany({ data: buffer as never[] });
                return;
            case 'olist_order_items_dataset.csv':
                await tx.orderItem.createMany({ data: buffer as never[] });
                return;
            case 'olist_order_payments_dataset.csv':
                await tx.orderPayment.createMany({ data: buffer as never[] });
                return;
            case 'olist_order_reviews_dataset.csv':
                await tx.orderReview.createMany({ data: buffer as never[] });
                return;
            case 'olist_geolocation_dataset.csv':
                await tx.geolocationObservation.createMany({ data: buffer as never[] });
                return;
        }
    }
}
