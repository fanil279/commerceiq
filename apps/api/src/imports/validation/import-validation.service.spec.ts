import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { OLIST_FILE_HEADERS, OLIST_FILE_NAMES, type OlistFileName } from '@commerceiq/shared';
import { CsvParserService } from '../csv/csv-parser.service';
import { ImportValidationService } from './import-validation.service';

const WARNING_ROWS = 25;

function csv(fileName: OlistFileName, rows: string[]): string {
    return `${OLIST_FILE_HEADERS[fileName].join(',')}\n${rows.join('\n')}\n`;
}

async function writeFixture(directory: string): Promise<void> {
    const products = Array.from({ length: WARNING_ROWS }, (_, index) => {
        const id = `p${index + 1}`;
        return `${id},beleza_saude,10,20,1,100,10,10,10`;
    });
    const items = Array.from({ length: WARNING_ROWS }, (_, index) => {
        return `o1,${index + 1},p${index + 1},s1,2018-01-03 10:00:00,50.00,0.00`;
    });

    const files: Record<OlistFileName, string> = {
        'product_category_name_translation.csv': csv('product_category_name_translation.csv', [
            'beleza_saude,health_beauty',
        ]),
        'olist_customers_dataset.csv': csv('olist_customers_dataset.csv', [
            'c1,u1,01037,sao paulo,SP',
        ]),
        'olist_sellers_dataset.csv': csv('olist_sellers_dataset.csv', ['s1,01037,sao paulo,SP']),
        'olist_products_dataset.csv': csv('olist_products_dataset.csv', products),
        'olist_orders_dataset.csv': csv('olist_orders_dataset.csv', [
            'o1,c1,delivered,2018-01-01 10:00:00,2018-01-01 11:00:00,2018-01-02 10:00:00,2018-01-05 10:00:00,2018-01-10 00:00:00',
        ]),
        'olist_order_items_dataset.csv': csv('olist_order_items_dataset.csv', items),
        'olist_order_payments_dataset.csv': csv('olist_order_payments_dataset.csv', [
            'o1,1,credit_card,1,0.00',
        ]),
        'olist_order_reviews_dataset.csv': csv('olist_order_reviews_dataset.csv', [
            'r1,o1,5,,,2018-01-06 10:00:00,2018-01-07 10:00:00',
        ]),
        'olist_geolocation_dataset.csv': csv('olist_geolocation_dataset.csv', [
            '01037,-23.5,-46.6,sao paulo,SP',
        ]),
    };

    for (const fileName of OLIST_FILE_NAMES) {
        await writeFile(path.join(directory, fileName), files[fileName]);
    }
}

describe('import validation warning counts', () => {
    let directory: string;
    const service = new ImportValidationService(new CsvParserService());

    beforeEach(async () => {
        directory = await mkdtemp(path.join(tmpdir(), 'commerceiq-warnings-'));
        await writeFixture(directory);
    });

    afterEach(async () => {
        await rm(directory, { recursive: true, force: true });
    });

    it('counts every warning by type even when stored samples are capped', async () => {
        const outcome = await service.validateDirectory(directory);
        const storedZeroFreight = outcome.issues.filter(
            (issue) => issue.severity === 'warning' && issue.ruleCode === 'ZERO_FREIGHT',
        );

        expect(outcome.blocking).toBe(false);
        expect(outcome.warningCountsByType.ZERO_FREIGHT).toBe(WARNING_ROWS);
        expect(outcome.warningCountsByType.ZERO_PAYMENT).toBe(1);
        expect(outcome.warningCountsByType.PAYMENT_ITEM_MISMATCH).toBe(1);
        expect(storedZeroFreight).toHaveLength(20);
        expect(outcome.warningCount).toBe(
            Object.values(outcome.warningCountsByType).reduce((sum, count) => sum + count, 0),
        );
        expect(outcome.warningCount).toBeGreaterThan(storedZeroFreight.length);
        expect(
            outcome.files.find((file) => file.fileName === 'olist_order_items_dataset.csv')
                ?.warningCount,
        ).toBe(WARNING_ROWS);
    });
});
