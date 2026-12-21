import { createHash } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const api = 'http://localhost:3001';
const rawDir = path.join(root, 'data/raw/olist');
const outFile = path.join(root, 'docs/testing/evaluation-evidence.json');

const FILES = [
    'product_category_name_translation.csv',
    'olist_customers_dataset.csv',
    'olist_sellers_dataset.csv',
    'olist_products_dataset.csv',
    'olist_orders_dataset.csv',
    'olist_order_items_dataset.csv',
    'olist_order_payments_dataset.csv',
    'olist_order_reviews_dataset.csv',
    'olist_geolocation_dataset.csv',
];

const HEADERS = {
    'product_category_name_translation.csv': 'product_category_name,product_category_name_english',
    'olist_customers_dataset.csv':
        'customer_id,customer_unique_id,customer_zip_code_prefix,customer_city,customer_state',
    'olist_sellers_dataset.csv': 'seller_id,seller_zip_code_prefix,seller_city,seller_state',
    'olist_products_dataset.csv':
        'product_id,product_category_name,product_name_lenght,product_description_lenght,product_photos_qty,product_weight_g,product_length_cm,product_height_cm,product_width_cm',
    'olist_orders_dataset.csv':
        'order_id,customer_id,order_status,order_purchase_timestamp,order_approved_at,order_delivered_carrier_date,order_delivered_customer_date,order_estimated_delivery_date',
    'olist_order_items_dataset.csv':
        'order_id,order_item_id,product_id,seller_id,shipping_limit_date,price,freight_value',
    'olist_order_payments_dataset.csv':
        'order_id,payment_sequential,payment_type,payment_installments,payment_value',
    'olist_order_reviews_dataset.csv':
        'review_id,order_id,review_score,review_comment_title,review_comment_message,review_creation_date,review_answer_timestamp',
    'olist_geolocation_dataset.csv':
        'geolocation_zip_code_prefix,geolocation_lat,geolocation_lng,geolocation_city,geolocation_state',
};

const VALID_ROWS = {
    'product_category_name_translation.csv': 'beleza_saude,health_beauty',
    'olist_customers_dataset.csv': 'c1,u1,01037,sao paulo,SP',
    'olist_sellers_dataset.csv': 's1,01037,sao paulo,SP',
    'olist_products_dataset.csv': 'p1,beleza_saude,10,20,1,100,10,10,10',
    'olist_orders_dataset.csv':
        'o1,c1,delivered,2018-01-01 10:00:00,2018-01-01 11:00:00,2018-01-02 10:00:00,2018-01-05 10:00:00,2018-01-10 00:00:00',
    'olist_order_items_dataset.csv': 'o1,1,p1,s1,2018-01-03 10:00:00,50.00,10.00',
    'olist_order_payments_dataset.csv': 'o1,1,credit_card,1,60.00',
    'olist_order_reviews_dataset.csv': 'r1,o1,5,,,2018-01-06 10:00:00,2018-01-07 10:00:00',
    'olist_geolocation_dataset.csv': '01037,-23.5,-46.6,sao paulo,SP',
};

function sql(query) {
    const result = spawnSync(
        'docker',
        [
            'exec',
            'commerceiq-postgres',
            'psql',
            '-U',
            'commerceiq',
            '-d',
            'commerceiq',
            '-v',
            'ON_ERROR_STOP=1',
            '-t',
            '-A',
            '-F',
            '|',
            '-c',
            query,
        ],
        { encoding: 'utf8' },
    );
    if (result.status !== 0) {
        return { ok: false, error: (result.stderr || result.stdout || '').trim() };
    }
    return { ok: true, value: result.stdout.trim() };
}

function sqlMust(query) {
    const result = sql(query);
    if (!result.ok) {
        throw new Error(result.error);
    }
    return result.value;
}

async function apiJson(pathname, options = {}) {
    const started = Date.now();
    const response = await fetch(`${api}${pathname}`, options);
    const text = await response.text();
    let body = null;
    try {
        body = text ? JSON.parse(text) : null;
    } catch {
        body = text;
    }
    return {
        status: response.status,
        elapsedMs: Date.now() - started,
        body,
    };
}

async function waitForImport(importBatchId, timeoutMs = 120000) {
    const started = Date.now();
    while (Date.now() - started < timeoutMs) {
        const summary = await apiJson(`/imports/${importBatchId}`);
        if (summary.body?.status && summary.body.status !== 'running') {
            return summary.body;
        }
        await new Promise((resolve) => setTimeout(resolve, 400));
    }
    throw new Error(`Import ${importBatchId} did not finish`);
}

function csvFile(fileName, contents) {
    return new File([contents], fileName, { type: 'text/csv' });
}

function fixtureFiles(overrides = {}) {
    return FILES.map((fileName) => {
        const header = overrides[fileName]?.header ?? HEADERS[fileName];
        const rows = overrides[fileName]?.rows ?? [VALID_ROWS[fileName]];
        return csvFile(fileName, `${header}\n${rows.join('\n')}\n`);
    });
}

async function uploadFiles(files, confirmReplace = true) {
    const form = new FormData();
    for (const file of files) {
        form.append('files', file);
    }
    form.append('confirmReplace', String(confirmReplace));
    return apiJson('/imports', { method: 'POST', body: form });
}

async function hashFile(filePath) {
    const buffer = await readFile(filePath);
    return createHash('sha256').update(buffer).digest('hex');
}

function closeEnough(actual, expected, digits = 2) {
    return Number(actual).toFixed(digits) === Number(expected).toFixed(digits);
}

const evidence = {
    startedAt: new Date().toISOString(),
    database: {},
    kpis: {},
    api: {},
    imports: {},
    performance: {},
    hashes: {},
    constraints: {},
};

const counts = sqlMust(`
SELECT 'customers', COUNT(*) FROM customers
UNION ALL SELECT 'orders', COUNT(*) FROM orders
UNION ALL SELECT 'order_items', COUNT(*) FROM order_items
UNION ALL SELECT 'order_payments', COUNT(*) FROM order_payments
UNION ALL SELECT 'order_reviews', COUNT(*) FROM order_reviews
UNION ALL SELECT 'products', COUNT(*) FROM products
UNION ALL SELECT 'sellers', COUNT(*) FROM sellers
UNION ALL SELECT 'product_category_translations', COUNT(*) FROM product_category_translations
UNION ALL SELECT 'geolocation_observations', COUNT(*) FROM geolocation_observations
`);
evidence.database.counts = Object.fromEntries(
    counts.split('\n').map((line) => {
        const [name, count] = line.split('|');
        return [name, Number(count)];
    }),
);

evidence.database.integrity = {
    unmatchedOrderCustomers: Number(
        sqlMust(
            'SELECT COUNT(*) FROM orders o LEFT JOIN customers c ON c.customer_id = o.customer_id WHERE c.customer_id IS NULL',
        ),
    ),
    unmatchedItems: Number(
        sqlMust(
            'SELECT COUNT(*) FROM order_items i LEFT JOIN orders o ON o.order_id = i.order_id LEFT JOIN products p ON p.product_id = i.product_id LEFT JOIN sellers s ON s.seller_id = i.seller_id WHERE o.order_id IS NULL OR p.product_id IS NULL OR s.seller_id IS NULL',
        ),
    ),
    unmatchedPayments: Number(
        sqlMust(
            'SELECT COUNT(*) FROM order_payments p LEFT JOIN orders o ON o.order_id = p.order_id WHERE o.order_id IS NULL',
        ),
    ),
    unmatchedReviews: Number(
        sqlMust(
            'SELECT COUNT(*) FROM order_reviews r LEFT JOIN orders o ON o.order_id = r.order_id WHERE o.order_id IS NULL',
        ),
    ),
    duplicateOrderCustomers: Number(
        sqlMust(
            'SELECT COUNT(*) FROM (SELECT customer_id FROM orders GROUP BY customer_id HAVING COUNT(*) > 1) d',
        ),
    ),
    duplicateReviewKeys: Number(
        sqlMust(
            'SELECT COUNT(*) FROM (SELECT review_id, order_id FROM order_reviews GROUP BY 1,2 HAVING COUNT(*) > 1) d',
        ),
    ),
    ordersWithoutItems: Number(
        sqlMust(
            'SELECT COUNT(*) FROM orders o LEFT JOIN order_items i ON i.order_id = o.order_id WHERE i.order_id IS NULL',
        ),
    ),
    ordersWithoutPayments: Number(
        sqlMust(
            'SELECT COUNT(*) FROM orders o LEFT JOIN order_payments p ON p.order_id = o.order_id WHERE p.order_id IS NULL',
        ),
    ),
    ordersWithoutReviews: Number(
        sqlMust(
            'SELECT COUNT(*) FROM orders o LEFT JOIN order_reviews r ON r.order_id = o.order_id WHERE r.order_id IS NULL',
        ),
    ),
    zip01037: sqlMust(
        "SELECT customer_zip_code_prefix FROM customers WHERE customer_zip_code_prefix = '01037' LIMIT 1",
    ),
    canceledSpelling: Number(
        sqlMust("SELECT COUNT(*) FROM orders WHERE order_status = 'canceled'"),
    ),
    cancelledSpelling: Number(
        sqlMust("SELECT COUNT(*) FROM orders WHERE order_status = 'cancelled'"),
    ),
    primaryKeys: Number(
        sqlMust(
            "SELECT COUNT(*) FROM pg_constraint WHERE contype = 'p' AND connamespace = 'public'::regnamespace",
        ),
    ),
    foreignKeys: Number(
        sqlMust(
            "SELECT COUNT(*) FROM pg_constraint WHERE contype = 'f' AND connamespace = 'public'::regnamespace",
        ),
    ),
    checkConstraints: sqlMust(
        "SELECT conname FROM pg_constraint WHERE contype = 'c' AND connamespace = 'public'::regnamespace ORDER BY 1",
    ).split('\n'),
};

const kpiSql = {
    totalOrders: Number(sqlMust('SELECT COUNT(*) FROM orders')),
    deliveredOrders: Number(
        sqlMust("SELECT COUNT(*) FROM orders WHERE order_status = 'delivered'"),
    ),
    cancelledOrders: Number(sqlMust("SELECT COUNT(*) FROM orders WHERE order_status = 'canceled'")),
    unavailableOrders: Number(
        sqlMust("SELECT COUNT(*) FROM orders WHERE order_status = 'unavailable'"),
    ),
    merchandiseAll: sqlMust('SELECT COALESCE(SUM(price), 0) FROM order_items'),
    merchandiseDelivered: sqlMust(`
        SELECT COALESCE(SUM(i.price), 0)
        FROM order_items i
        JOIN orders o ON o.order_id = i.order_id
        WHERE o.order_status = 'delivered'
    `),
    freightDelivered: sqlMust(`
        SELECT COALESCE(SUM(i.freight_value), 0)
        FROM order_items i
        JOIN orders o ON o.order_id = i.order_id
        WHERE o.order_status = 'delivered'
    `),
    paymentValue: sqlMust('SELECT COALESCE(SUM(payment_value), 0) FROM order_payments'),
    avgDeliveryDays: sqlMust(`
        SELECT AVG(EXTRACT(EPOCH FROM (order_delivered_customer_date - order_purchase_timestamp)) / 86400.0)
        FROM orders
        WHERE order_status = 'delivered' AND order_delivered_customer_date IS NOT NULL
    `),
    eligibleDelivery: Number(
        sqlMust(`
            SELECT COUNT(*) FROM orders
            WHERE order_status = 'delivered' AND order_delivered_customer_date IS NOT NULL
        `),
    ),
    lateOrders: Number(
        sqlMust(`
            SELECT COUNT(*) FROM orders
            WHERE order_status = 'delivered'
              AND order_delivered_customer_date IS NOT NULL
              AND order_delivered_customer_date::date > order_estimated_delivery_date::date
        `),
    ),
    onTimeOrders: Number(
        sqlMust(`
            SELECT COUNT(*) FROM orders
            WHERE order_status = 'delivered'
              AND order_delivered_customer_date IS NOT NULL
              AND order_delivered_customer_date::date <= order_estimated_delivery_date::date
        `),
    ),
    excludedDelivered: Number(
        sqlMust(`
            SELECT COUNT(*) FROM orders
            WHERE order_status = 'delivered' AND order_delivered_customer_date IS NULL
        `),
    ),
    avgReview: sqlMust('SELECT AVG(review_score) FROM order_review_scores'),
    scoredOrders: Number(sqlMust('SELECT COUNT(*) FROM order_review_scores')),
    unreviewedOrders: Number(
        sqlMust(
            'SELECT COUNT(*) FROM orders o LEFT JOIN order_review_scores r ON r.order_id = o.order_id WHERE r.order_id IS NULL',
        ),
    ),
    multiSellerOrders: Number(
        sqlMust('SELECT COUNT(*) FROM order_seller_counts WHERE seller_count > 1'),
    ),
    naiveDeliveredMerchandise: sqlMust(`
        SELECT COALESCE(SUM(i.price), 0)
        FROM orders o
        JOIN order_items i ON i.order_id = o.order_id
        JOIN order_payments p ON p.order_id = o.order_id
        WHERE o.order_status = 'delivered'
    `),
    dateFilteredOrders: Number(
        sqlMust(`
            SELECT COUNT(*) FROM orders
            WHERE order_purchase_timestamp >= '2018-01-01'
              AND order_purchase_timestamp < '2018-04-01'
        `),
    ),
    categoryMerchandise: sqlMust(`
        SELECT COALESCE(SUM(i.price), 0)
        FROM order_items i
        JOIN orders o ON o.order_id = i.order_id
        WHERE o.order_status = 'delivered'
    `),
};

const topSeller = sqlMust(`
    SELECT i.seller_id, COUNT(*) AS item_count, SUM(i.price) AS merchandise_value
    FROM order_items i
    JOIN orders o ON o.order_id = i.order_id
    WHERE o.order_status = 'delivered'
    GROUP BY i.seller_id
    ORDER BY SUM(i.price) DESC
    LIMIT 1
`).split('|');

kpiSql.topSeller = {
    sellerId: topSeller[0],
    itemCount: Number(topSeller[1]),
    merchandiseValue: topSeller[2],
};

const dashboard = await apiJson('/dashboard');
const dashboardRepeat = await apiJson('/dashboard');
const delivery = await apiJson('/delivery');
const sellers = await apiJson('/sellers?pageSize=1&sortBy=merchandiseValue&sortDir=desc');
const categories = await apiJson('/categories?pageSize=100');
const reviews = await apiJson('/reviews');
const exceptions = await apiJson('/exceptions');
const filtered = await apiJson('/dashboard?startDate=2018-01-01&endDate=2018-03-31');
const invalidRange = await apiJson('/dashboard?startDate=2018-06-01&endDate=2018-01-01');
const invalidStatus = await apiJson('/orders?status=cancelled');
const emptySearch = await apiJson('/orders?search=zzzz-no-such-order');
const ordersPage2 = await apiJson('/orders?page=2&pageSize=25');
const ordersSorted = await apiJson('/orders?sortBy=merchandiseValue&sortDir=asc&pageSize=5');
const sellerFiltered = await apiJson(
    `/sellers?sellerId=${encodeURIComponent(kpiSql.topSeller.sellerId)}`,
);
const reports = {};
for (const key of ['orders', 'delivery', 'sellers', 'categories', 'reviews']) {
    reports[key] = await apiJson(`/reports/${key}`);
}

evidence.kpis = {
    sql: kpiSql,
    dashboard: dashboard.body?.kpis,
    delivery: delivery.body?.kpis,
    reviews: {
        averageReviewScore: reviews.body?.kpis?.averageReviewScore,
        scoredOrders: reviews.body?.kpis?.scoredOrders,
        unreviewedOrders: reviews.body?.exclusions?.unreviewedOrders,
    },
    sellers: {
        multiSellerOrders: sellers.body?.multiSellerOrders,
        topRow: sellers.body?.rows?.[0],
    },
    categories: {
        missingPresent: Boolean(categories.body?.rows?.some((row) => row.category === 'missing')),
        untranslated: ['pc_gamer', 'portateis_cozinha_e_preparadores_de_alimentos'].map((name) => ({
            name,
            present: Boolean(categories.body?.rows?.some((row) => row.category === name)),
        })),
        merchandiseSum: (categories.body?.rows ?? []).reduce(
            (sum, row) => sum + Number(row.merchandiseValue),
            0,
        ),
    },
    exceptions: exceptions.body,
    filteredOrders: filtered.body?.kpis?.totalOrders,
    comparison: {
        totalOrders: dashboard.body?.kpis?.totalOrders === kpiSql.totalOrders,
        deliveredOrders: dashboard.body?.kpis?.deliveredOrders === kpiSql.deliveredOrders,
        cancelledOrders: dashboard.body?.kpis?.cancelledOrders === kpiSql.cancelledOrders,
        merchandiseValue: closeEnough(
            dashboard.body?.kpis?.merchandiseValue,
            kpiSql.merchandiseDelivered,
        ),
        freightValue: closeEnough(dashboard.body?.kpis?.freightValue, kpiSql.freightDelivered),
        paymentValue: closeEnough(dashboard.body?.kpis?.paymentValue, kpiSql.paymentValue),
        averageDeliveryDays: closeEnough(
            dashboard.body?.kpis?.averageDeliveryDays,
            kpiSql.avgDeliveryDays,
            8,
        ),
        lateDeliveryRate: closeEnough(
            dashboard.body?.kpis?.lateDeliveryRate,
            kpiSql.lateOrders / kpiSql.eligibleDelivery,
            8,
        ),
        averageReviewScore: closeEnough(
            dashboard.body?.kpis?.averageReviewScore,
            kpiSql.avgReview,
            8,
        ),
        naiveJoinDiffers:
            Number(kpiSql.naiveDeliveredMerchandise).toFixed(2) !==
            Number(kpiSql.merchandiseDelivered).toFixed(2),
        dateFilter: filtered.body?.kpis?.totalOrders === kpiSql.dateFilteredOrders,
        sellerTop: closeEnough(
            sellers.body?.rows?.[0]?.merchandiseValue,
            kpiSql.topSeller.merchandiseValue,
        ),
        categoryMerchandise: closeEnough(
            (categories.body?.rows ?? []).reduce(
                (sum, row) => sum + Number(row.merchandiseValue),
                0,
            ),
            kpiSql.categoryMerchandise,
        ),
        repeatStable:
            JSON.stringify(dashboard.body?.kpis) === JSON.stringify(dashboardRepeat.body?.kpis),
    },
};

evidence.api = {
    invalidRange: { status: invalidRange.status, body: invalidRange.body },
    invalidStatus: { status: invalidStatus.status, body: invalidStatus.body },
    emptySearch: {
        status: emptySearch.status,
        totalOrders: emptySearch.body?.summaries?.totalOrders,
        rows: emptySearch.body?.rows?.length,
    },
    ordersPage2: {
        status: ordersPage2.status,
        page: ordersPage2.body?.pagination?.page,
        firstOrderId: ordersPage2.body?.rows?.[0]?.orderId,
    },
    ordersSortedAsc: {
        status: ordersSorted.status,
        values: ordersSorted.body?.rows?.map((row) => row.merchandiseValue),
    },
    sellerFilter: {
        status: sellerFiltered.status,
        totalRows: sellerFiltered.body?.pagination?.totalRows,
        sellerId: sellerFiltered.body?.rows?.[0]?.sellerId,
    },
    reports: Object.fromEntries(
        Object.entries(reports).map(([key, value]) => [
            key,
            {
                status: value.status,
                title: value.body?.title,
                definitions: value.body?.definitions?.length ?? 0,
            },
        ]),
    ),
    healthDocs: (await fetch(`${api}/docs`)).status,
};

const timings = {
    dashboard: [],
    dashboardFiltered: [],
    sellers: [],
    categories: [],
};
await apiJson('/dashboard');
for (let i = 0; i < 10; i += 1) {
    timings.dashboard.push((await apiJson('/dashboard')).elapsedMs);
    timings.dashboardFiltered.push(
        (await apiJson('/dashboard?startDate=2018-01-01&endDate=2018-03-31')).elapsedMs,
    );
    timings.sellers.push((await apiJson('/sellers')).elapsedMs);
    timings.categories.push((await apiJson('/categories')).elapsedMs);
}
evidence.performance.timings = timings;
evidence.performance.explain = {
    dashboardCounts: sqlMust(`
        EXPLAIN ANALYZE
        SELECT COUNT(*) FROM orders
    `),
    deliveredMerchandise: sqlMust(`
        EXPLAIN ANALYZE
        SELECT COALESCE(SUM(i.price), 0)
        FROM order_items i
        JOIN orders o ON o.order_id = i.order_id
        WHERE o.order_status = 'delivered'
    `),
};

const duplicatePk = sql(`
    BEGIN;
    INSERT INTO orders
    SELECT * FROM orders LIMIT 1;
    ROLLBACK;
`);
const duplicateCustomer = sql(`
    BEGIN;
    INSERT INTO orders (
        order_id, customer_id, order_status, order_purchase_timestamp, order_estimated_delivery_date
    )
    SELECT 'eval-dup-customer', customer_id, order_status, order_purchase_timestamp, order_estimated_delivery_date
    FROM orders LIMIT 1;
    ROLLBACK;
`);
const unknownItemOrder = sql(`
    BEGIN;
    INSERT INTO order_items (
        order_id, order_item_id, product_id, seller_id, shipping_limit_date, price, freight_value
    )
    SELECT 'missing-order', 1, product_id, seller_id, shipping_limit_date, price, freight_value
    FROM order_items LIMIT 1;
    ROLLBACK;
`);
const invalidStatusInsert = sql(`
    BEGIN;
    UPDATE orders SET order_status = 'cancelled' WHERE order_id = (SELECT order_id FROM orders LIMIT 1);
    ROLLBACK;
`);
const negativePrice = sql(`
    BEGIN;
    UPDATE order_items SET price = -1 WHERE order_id = (SELECT order_id FROM order_items LIMIT 1) AND order_item_id = 1;
    ROLLBACK;
`);
evidence.constraints = {
    duplicateOrderRejected: !duplicatePk.ok,
    duplicateCustomerRejected: !duplicateCustomer.ok,
    unknownItemOrderRejected: !unknownItemOrder.ok,
    invalidStatusRejected: !invalidStatusInsert.ok,
    negativePriceRejected: !negativePrice.ok,
    ordersAfterAttempts: Number(sqlMust('SELECT COUNT(*) FROM orders')),
};

const expectedHashes = {
    'olist_customers_dataset.csv':
        '983a422239e1712ded753b3bf9ecf47dc73f144d306029dcfa99e70a226883d2',
    'olist_geolocation_dataset.csv':
        'b514f6fc991b9566aeba02aa5d67e2c3630f034b60a0e05aa0d082a3b66d88d6',
    'olist_order_items_dataset.csv':
        '0bc4d068c4fe38cbb01bd90e8746e3c613fe7b4baef75fab7b0e329701c3e279',
    'olist_order_payments_dataset.csv':
        '4f713964f2815dbbaa40b9488268c55aac3627bfce5aa96cf58d1f3616de3cc0',
    'olist_order_reviews_dataset.csv':
        '012b61c7593e34f51fa614efdf802b9c7056ce6aae5307ddb93236e7cfc797d7',
    'olist_orders_dataset.csv': '8df58ef3d2d7e9944010f7beecd9b75367f5588ec6e3c91cec19ae3345ef9ecf',
    'olist_products_dataset.csv':
        '3e6569628a17fbc75fd206ee357b59e20364b9afa90f5b6cd5b4d624c58aa9cc',
    'olist_sellers_dataset.csv': '1f643d2b950373b85735e7794b20986f528d7a000432e7c6f9bcbb44d0846a0e',
    'product_category_name_translation.csv':
        'a81f0d1f27b27e7293f761bc79e3ce8f348ee39c4b3ed3e49bde38f478586278',
};
for (const [fileName, expected] of Object.entries(expectedHashes)) {
    const actual = await hashFile(path.join(rawDir, fileName));
    evidence.hashes[fileName] = { expected, actual, match: actual === expected };
}

const baselineOrders = Number(sqlMust('SELECT COUNT(*) FROM orders'));
const latestBefore = await apiJson('/imports/latest');

const importCases = [];

importCases.push({
    id: 'TC-IMP-REPLACE-CONFIRM',
    expected: '409 when a dataset is loaded and confirmReplace is omitted',
    result: await apiJson('/imports/local', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ confirmReplace: false }),
    }),
});

const missingFiles = FILES.slice(0, 8).map((fileName) =>
    csvFile(fileName, `${HEADERS[fileName]}\n${VALID_ROWS[fileName]}\n`),
);
importCases.push({
    id: 'TC-IMP-MISSING-FILE',
    expected: '409 listing the missing Olist file',
    result: await uploadFiles(missingFiles),
});

const nonCsv = fixtureFiles();
nonCsv[1] = new File(['not,csv'], 'olist_customers_dataset.csv.txt', { type: 'text/plain' });
importCases.push({
    id: 'TC-IMP-NON-CSV',
    expected: '409 because a non-CSV upload is present or a required CSV is missing',
    result: await uploadFiles(nonCsv),
});

async function runFailedUpload(id, expected, overrides) {
    const started = await uploadFiles(fixtureFiles(overrides), true);
    if (started.status >= 400) {
        return {
            id,
            expected,
            start: started,
            retainedOrders: Number(sqlMust('SELECT COUNT(*) FROM orders')),
        };
    }
    const summary = await waitForImport(started.body.importBatchId);
    const issues = await apiJson(
        `/imports/${started.body.importBatchId}/issues?severity=error&limit=20`,
    );
    const dashboardAfter = await apiJson('/dashboard');
    return {
        id,
        expected,
        startStatus: started.status,
        summary: {
            status: summary.status,
            errorCount: summary.errorCount,
            previousDatasetRetained: summary.previousDatasetRetained,
            issues: (summary.issues ?? []).slice(0, 5),
        },
        errorIssues: issues.body?.issues ?? [],
        retainedOrders: Number(sqlMust('SELECT COUNT(*) FROM orders')),
        dashboardOrders: dashboardAfter.body?.kpis?.totalOrders,
        activeLatest: (await apiJson('/imports/latest')).body?.status,
    };
}

const failedUploads = [];
failedUploads.push(
    await runFailedUpload('TC-IMP-INVALID-HEADER', 'failed import with HEADER_MISMATCH', {
        'olist_customers_dataset.csv': {
            header: 'customer_id,unique_id,zip,city,state',
            rows: [VALID_ROWS['olist_customers_dataset.csv']],
        },
    }),
);
failedUploads.push(
    await runFailedUpload('TC-IMP-MISSING-FIELD', 'failed import with REQUIRED_FIELD', {
        'olist_customers_dataset.csv': {
            rows: [',u1,01037,sao paulo,SP'],
        },
    }),
);
failedUploads.push(
    await runFailedUpload(
        'TC-IMP-INVALID-VALUE',
        'failed import for review score and negative price',
        {
            'olist_order_reviews_dataset.csv': {
                rows: ['r1,o1,9,,,2018-01-06 10:00:00,2018-01-07 10:00:00'],
            },
            'olist_order_items_dataset.csv': {
                rows: ['o1,1,p1,s1,2018-01-03 10:00:00,-5.00,10.00'],
            },
        },
    ),
);
failedUploads.push(
    await runFailedUpload('TC-IMP-DUPLICATE', 'failed import with DUPLICATE_KEY', {
        'olist_orders_dataset.csv': {
            rows: [
                VALID_ROWS['olist_orders_dataset.csv'],
                'o1,c1,delivered,2018-01-02 10:00:00,2018-01-02 11:00:00,2018-01-03 10:00:00,2018-01-06 10:00:00,2018-01-11 00:00:00',
            ],
        },
        'olist_customers_dataset.csv': {
            rows: [VALID_ROWS['olist_customers_dataset.csv']],
        },
    }),
);
failedUploads.push(
    await runFailedUpload('TC-IMP-INCOMPLETE', 'failed import for missing timestamp and status', {
        'olist_orders_dataset.csv': {
            rows: ['o1,c1,,2018-01-01 10:00:00,,,,'],
        },
    }),
);
failedUploads.push(
    await runFailedUpload('TC-IMP-REFERENTIAL', 'failed import for unknown order on an item', {
        'olist_order_items_dataset.csv': {
            rows: ['missing-order,1,p1,s1,2018-01-03 10:00:00,50.00,10.00'],
        },
    }),
);

const latestAfter = await apiJson('/imports/latest');
const dashboardAfterImports = await apiJson('/dashboard');
evidence.imports = {
    latestBefore: {
        importBatchId: latestBefore.body?.importBatchId,
        status: latestBefore.body?.status,
        elapsedMs: latestBefore.body?.elapsedMs,
        sourceMode: latestBefore.body?.sourceMode,
        warningCount: latestBefore.body?.warningCount,
        errorCount: latestBefore.body?.errorCount,
        files: latestBefore.body?.files,
    },
    baselineOrders,
    cheapCases: importCases.map((item) => ({
        id: item.id,
        expected: item.expected,
        status: item.result.status,
        body: item.result.body,
    })),
    failedUploads,
    after: {
        latestStatus: latestAfter.body?.status,
        previousDatasetRetained: latestAfter.body?.previousDatasetRetained,
        dashboardOrders: dashboardAfterImports.body?.kpis?.totalOrders,
        orders: Number(sqlMust('SELECT COUNT(*) FROM orders')),
    },
};

evidence.finishedAt = new Date().toISOString();
await mkdir(path.dirname(outFile), { recursive: true });
await writeFile(outFile, `${JSON.stringify(evidence, null, 2)}\n`);
console.log(`Wrote ${outFile}`);
console.log(
    JSON.stringify(
        {
            kpiComparison: evidence.kpis.comparison,
            constraintChecks: evidence.constraints,
            importAfter: evidence.imports.after,
            dashboardP95: [...timings.dashboard].sort((a, b) => a - b)[8],
        },
        null,
        2,
    ),
);
