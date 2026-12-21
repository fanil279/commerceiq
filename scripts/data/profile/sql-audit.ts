import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import path from 'node:path';
import { Client } from 'pg';

const execFileAsync = promisify(execFile);

const TABLES = [
    {
        file: 'olist_customers_dataset.csv',
        table: 'customers',
        columns: [
            'customer_id',
            'customer_unique_id',
            'customer_zip_code_prefix',
            'customer_city',
            'customer_state',
        ],
    },
    {
        file: 'olist_geolocation_dataset.csv',
        table: 'geolocation',
        columns: [
            'geolocation_zip_code_prefix',
            'geolocation_lat',
            'geolocation_lng',
            'geolocation_city',
            'geolocation_state',
        ],
    },
    {
        file: 'olist_orders_dataset.csv',
        table: 'orders',
        columns: [
            'order_id',
            'customer_id',
            'order_status',
            'order_purchase_timestamp',
            'order_approved_at',
            'order_delivered_carrier_date',
            'order_delivered_customer_date',
            'order_estimated_delivery_date',
        ],
    },
    {
        file: 'olist_order_items_dataset.csv',
        table: 'order_items',
        columns: [
            'order_id',
            'order_item_id',
            'product_id',
            'seller_id',
            'shipping_limit_date',
            'price',
            'freight_value',
        ],
    },
    {
        file: 'olist_order_payments_dataset.csv',
        table: 'order_payments',
        columns: [
            'order_id',
            'payment_sequential',
            'payment_type',
            'payment_installments',
            'payment_value',
        ],
    },
    {
        file: 'olist_order_reviews_dataset.csv',
        table: 'order_reviews',
        columns: [
            'review_id',
            'order_id',
            'review_score',
            'review_comment_title',
            'review_comment_message',
            'review_creation_date',
            'review_answer_timestamp',
        ],
    },
    {
        file: 'olist_products_dataset.csv',
        table: 'products',
        columns: [
            'product_id',
            'product_category_name',
            'product_name_lenght',
            'product_description_lenght',
            'product_photos_qty',
            'product_weight_g',
            'product_length_cm',
            'product_height_cm',
            'product_width_cm',
        ],
    },
    {
        file: 'olist_sellers_dataset.csv',
        table: 'sellers',
        columns: ['seller_id', 'seller_zip_code_prefix', 'seller_city', 'seller_state'],
    },
    {
        file: 'product_category_name_translation.csv',
        table: 'category_translation',
        columns: ['product_category_name', 'product_category_name_english'],
    },
] as const;

async function copyCsvIntoContainer(rawDir: string, fileName: string): Promise<void> {
    await execFileAsync('docker', [
        'cp',
        path.join(rawDir, fileName),
        `commerceiq-postgres:/tmp/${fileName}`,
    ]);
}

export async function runSqlAudit(
    rawDir: string,
    databaseUrl: string,
): Promise<Record<string, unknown>> {
    const client = new Client({ connectionString: databaseUrl });
    await client.connect();

    try {
        await client.query('DROP SCHEMA IF EXISTS olist_audit CASCADE');
        await client.query('CREATE SCHEMA olist_audit');

        for (const table of TABLES) {
            const columnSql = table.columns.map((column) => `"${column}" TEXT`).join(', ');
            await client.query(`CREATE TABLE olist_audit.${table.table} (${columnSql})`);
            await copyCsvIntoContainer(rawDir, table.file);
            await execFileAsync('docker', [
                'exec',
                'commerceiq-postgres',
                'psql',
                '-U',
                'commerceiq',
                '-d',
                'commerceiq',
                '-c',
                `\\copy olist_audit.${table.table} FROM '/tmp/${table.file}' WITH (FORMAT csv, HEADER true, ENCODING 'UTF8')`,
            ]);
        }

        const queries: Record<string, string> = {
            rowCounts: `
                SELECT 'customers' AS table_name, COUNT(*)::int AS row_count FROM olist_audit.customers
                UNION ALL SELECT 'geolocation', COUNT(*)::int FROM olist_audit.geolocation
                UNION ALL SELECT 'orders', COUNT(*)::int FROM olist_audit.orders
                UNION ALL SELECT 'order_items', COUNT(*)::int FROM olist_audit.order_items
                UNION ALL SELECT 'order_payments', COUNT(*)::int FROM olist_audit.order_payments
                UNION ALL SELECT 'order_reviews', COUNT(*)::int FROM olist_audit.order_reviews
                UNION ALL SELECT 'products', COUNT(*)::int FROM olist_audit.products
                UNION ALL SELECT 'sellers', COUNT(*)::int FROM olist_audit.sellers
                UNION ALL SELECT 'category_translation', COUNT(*)::int FROM olist_audit.category_translation
                ORDER BY table_name
            `,
            ordersMissingCustomer: `
                SELECT COUNT(*)::int AS unmatched
                FROM olist_audit.orders o
                LEFT JOIN olist_audit.customers c ON c.customer_id = o.customer_id
                WHERE c.customer_id IS NULL
            `,
            itemsMissingOrder: `
                SELECT COUNT(*)::int AS unmatched
                FROM olist_audit.order_items i
                LEFT JOIN olist_audit.orders o ON o.order_id = i.order_id
                WHERE o.order_id IS NULL
            `,
            paymentsMissingOrder: `
                SELECT COUNT(*)::int AS unmatched
                FROM olist_audit.order_payments p
                LEFT JOIN olist_audit.orders o ON o.order_id = p.order_id
                WHERE o.order_id IS NULL
            `,
            reviewsMissingOrder: `
                SELECT COUNT(*)::int AS unmatched
                FROM olist_audit.order_reviews r
                LEFT JOIN olist_audit.orders o ON o.order_id = r.order_id
                WHERE o.order_id IS NULL
            `,
            itemsMissingProduct: `
                SELECT COUNT(*)::int AS unmatched
                FROM olist_audit.order_items i
                LEFT JOIN olist_audit.products p ON p.product_id = i.product_id
                WHERE p.product_id IS NULL
            `,
            itemsMissingSeller: `
                SELECT COUNT(*)::int AS unmatched
                FROM olist_audit.order_items i
                LEFT JOIN olist_audit.sellers s ON s.seller_id = i.seller_id
                WHERE s.seller_id IS NULL
            `,
            naiveJoinExplosion: `
                SELECT
                    COUNT(*)::int AS joined_rows,
                    COUNT(DISTINCT o.order_id)::int AS distinct_orders
                FROM olist_audit.orders o
                JOIN olist_audit.order_items i ON i.order_id = o.order_id
                JOIN olist_audit.order_payments p ON p.order_id = o.order_id
                JOIN olist_audit.order_reviews r ON r.order_id = o.order_id
            `,
            paymentVsItemTotals: `
                WITH item_totals AS (
                    SELECT order_id, SUM(price::numeric + freight_value::numeric) AS item_plus_freight
                    FROM olist_audit.order_items
                    GROUP BY order_id
                ),
                payment_totals AS (
                    SELECT order_id, SUM(payment_value::numeric) AS payment_total
                    FROM olist_audit.order_payments
                    GROUP BY order_id
                )
                SELECT
                    COUNT(*)::int AS orders_compared,
                    COUNT(*) FILTER (
                        WHERE ABS(item_plus_freight - payment_total) > 0.05
                    )::int AS orders_with_total_mismatch
                FROM item_totals
                JOIN payment_totals USING (order_id)
            `,
        };

        const results: Record<string, unknown> = {};
        for (const [name, sql] of Object.entries(queries)) {
            const queryResult = await client.query(sql);
            results[name] = queryResult.rows;
        }
        return results;
    } finally {
        await client.end();
    }
}
