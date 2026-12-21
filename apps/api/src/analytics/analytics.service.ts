import { Injectable, NotFoundException } from '@nestjs/common';
import {
    ORDER_STATUSES,
    type AnalyticsQuery,
    type CategoriesResponse,
    type DashboardResponse,
    type DeliveryOrderRow,
    type DeliveryOutcome,
    type DeliveryResponse,
    type ExceptionRecordsQuery,
    type ExceptionRecordsResponse,
    type ExceptionsResponse,
    type FilterOptionsResponse,
    type OrderRow,
    type OrdersResponse,
    type ReportKey,
    type ReportResponse,
    type ReviewsResponse,
    type SellersResponse,
} from '@commerceiq/shared';
import { Prisma } from '../generated/prisma/client';
import { PrismaService } from '../database/prisma.service';
import {
    asDateOnly,
    asIso,
    asNullableNumber,
    asNumber,
    echoFilters,
    itemScopeSql,
    orderFilterSql,
    paginate,
    paginationSql,
    reportingCategorySql,
    salesStatusSql,
    sortDirSql,
} from './analytics-sql';

const ORDER_SORT: Record<string, string> = {
    purchaseTimestamp: 'o.order_purchase_timestamp',
    orderStatus: 'o.order_status',
    merchandiseValue: 'm.merchandise_value',
    paymentValue: 'p.payment_value',
    customerState: 'c.customer_state',
    orderId: 'o.order_id',
    deliveredCarrierDate: 'o.order_delivered_carrier_date',
    deliveredCustomerDate: 'o.order_delivered_customer_date',
    estimatedDeliveryDate: 'o.order_estimated_delivery_date',
    deliveryDelayDays: 'delivery_delay_days',
};

const DELIVERY_ORDER_SORT: Record<string, string> = {
    purchaseTimestamp: 'o.order_purchase_timestamp',
    customerState: 'c.customer_state',
    orderId: 'o.order_id',
    deliveredCarrierDate: 'o.order_delivered_carrier_date',
    deliveredCustomerDate: 'o.order_delivered_customer_date',
    estimatedDeliveryDate: 'o.order_estimated_delivery_date',
    deliveryDelayDays: 'delivery_delay_days',
    deliveryOutcome: 'delivery_outcome',
};

const DELIVERY_DELAY_SQL = Prisma.sql`
    CASE
        WHEN o.order_delivered_customer_date IS NULL THEN NULL
        ELSE (o.order_delivered_customer_date::date - o.order_estimated_delivery_date::date)
    END
`;

const DELIVERY_OUTCOME_SQL = Prisma.sql`
    CASE
        WHEN o.order_status <> 'delivered' THEN 'not_applicable'
        WHEN o.order_delivered_customer_date IS NULL THEN 'excluded'
        WHEN o.order_delivered_customer_date::date > o.order_estimated_delivery_date::date THEN 'late'
        ELSE 'on_time'
    END
`;

const SELLER_SORT: Record<string, string> = {
    itemCount: 'item_count',
    orderCount: 'order_count',
    merchandiseValue: 'merchandise_value',
    freightValue: 'freight_value',
    reviewScore: 'review_score',
    sellerId: 'seller_id',
};

@Injectable()
export class AnalyticsService {
    constructor(private readonly prisma: PrismaService) {}

    async getFilterOptions(): Promise<FilterOptionsResponse> {
        await this.assertDataset();
        const [customerStates, sellerStates, categories, period] = await Promise.all([
            this.prisma.$queryRaw<Array<{ value: string }>>(
                Prisma.sql`SELECT DISTINCT customer_state AS value FROM customers ORDER BY 1`,
            ),
            this.prisma.$queryRaw<Array<{ value: string }>>(
                Prisma.sql`SELECT DISTINCT seller_state AS value FROM sellers ORDER BY 1`,
            ),
            this.prisma.$queryRaw<Array<{ value: string }>>(Prisma.sql`
                SELECT DISTINCT CASE
                    WHEN p.product_category_name IS NULL THEN 'missing'
                    ELSE COALESCE(t.product_category_name_english, p.product_category_name)
                END AS value
                FROM products p
                LEFT JOIN product_category_translations t
                  ON t.product_category_name = p.product_category_name
                ORDER BY 1
            `),
            this.getPeriod(),
        ]);

        return {
            customerStates: customerStates.map((row) => row.value),
            sellerStates: sellerStates.map((row) => row.value),
            categories: categories.map((row) => row.value),
            period,
        };
    }

    async getDashboardOverview(query: AnalyticsQuery) {
        const dashboard = await this.getDashboard(query);
        return {
            filters: dashboard.filters,
            period: dashboard.period,
            kpis: dashboard.kpis,
            populations: dashboard.populations,
            exclusions: dashboard.exclusions,
        };
    }

    async getOrderTrends(query: AnalyticsQuery) {
        await this.assertDataset();
        const [orderTrend, period] = await Promise.all([
            this.getOrderTrend(query),
            this.getPeriod(),
        ]);
        return {
            filters: echoFilters(query),
            period,
            orderTrend,
        };
    }

    async getDashboard(query: AnalyticsQuery): Promise<DashboardResponse> {
        await this.assertDataset();
        const filters = orderFilterSql(query);
        const salesStatus = salesStatusSql(query);

        const [
            counts,
            sales,
            payments,
            delivery,
            reviews,
            statusCounts,
            orderTrend,
            deliveryTrend,
            topSellers,
            topCategories,
            reviewDistribution,
            period,
        ] = await Promise.all([
            this.prisma.$queryRaw<Array<Record<string, unknown>>>(Prisma.sql`
                SELECT
                    COUNT(*) AS total_orders,
                    COUNT(*) FILTER (WHERE o.order_status = 'delivered') AS delivered_orders,
                    COUNT(*) FILTER (WHERE o.order_status = 'canceled') AS cancelled_orders,
                    COUNT(*) FILTER (WHERE o.order_status = 'unavailable') AS unavailable_orders,
                    COUNT(*) FILTER (
                        WHERE o.order_status = 'delivered' AND o.order_delivered_customer_date IS NULL
                    ) AS delivered_missing_customer_date,
                    COUNT(*) FILTER (
                        WHERE o.order_status = 'delivered' AND m.order_id IS NULL
                    ) AS delivered_without_items,
                    COUNT(*) FILTER (WHERE p.order_id IS NULL) AS orders_without_payments,
                    COUNT(*) FILTER (WHERE r.order_id IS NULL) AS unreviewed_orders
                FROM orders o
                LEFT JOIN order_merchandise m ON m.order_id = o.order_id
                LEFT JOIN order_payment_totals p ON p.order_id = o.order_id
                LEFT JOIN order_review_scores r ON r.order_id = o.order_id
                WHERE ${filters}
            `),
            this.prisma.$queryRaw<Array<Record<string, unknown>>>(Prisma.sql`
                SELECT
                    COALESCE(SUM(i.price), 0) AS merchandise_value,
                    COALESCE(SUM(i.freight_value), 0) AS freight_value,
                    COUNT(DISTINCT o.order_id) AS delivered_sales_orders
                FROM orders o
                JOIN order_items i ON i.order_id = o.order_id
                WHERE ${salesStatus} AND ${filters} AND ${itemScopeSql(query)}
            `),
            this.prisma.$queryRaw<Array<Record<string, unknown>>>(Prisma.sql`
                SELECT
                    COALESCE(SUM(p.payment_value), 0) AS payment_value,
                    COUNT(*) AS payment_orders
                FROM orders o
                JOIN order_payment_totals p ON p.order_id = o.order_id
                WHERE ${filters}
            `),
            this.prisma.$queryRaw<Array<Record<string, unknown>>>(Prisma.sql`
                SELECT
                    AVG(EXTRACT(EPOCH FROM (o.order_delivered_customer_date - o.order_purchase_timestamp)) / 86400.0) AS avg_days,
                    COUNT(*) AS eligible_orders,
                    COUNT(*) FILTER (
                        WHERE o.order_delivered_customer_date::date > o.order_estimated_delivery_date::date
                    ) AS late_orders
                FROM orders o
                WHERE o.order_status = 'delivered'
                  AND o.order_delivered_customer_date IS NOT NULL
                  AND ${filters}
            `),
            this.prisma.$queryRaw<Array<Record<string, unknown>>>(Prisma.sql`
                SELECT AVG(r.review_score) AS average_review_score, COUNT(*) AS scored_orders
                FROM orders o
                JOIN order_review_scores r ON r.order_id = o.order_id
                WHERE ${filters}
            `),
            this.getStatusCounts(query),
            this.getOrderTrend(query),
            this.getDeliveryTrend(query),
            this.getSellerRows({
                ...query,
                page: 1,
                pageSize: 8,
                sortBy: 'merchandiseValue',
                sortDir: 'desc',
            }),
            this.getCategoryRows(query, 8),
            this.getReviewDistribution(query),
            this.getPeriod(),
        ]);

        const countRow = counts[0] ?? {};
        const salesRow = sales[0] ?? {};
        const paymentRow = payments[0] ?? {};
        const deliveryRow = delivery[0] ?? {};
        const reviewRow = reviews[0] ?? {};
        const eligible = asNumber(deliveryRow.eligible_orders);
        const lateOrders = asNumber(deliveryRow.late_orders);
        const salesOrders = asNumber(salesRow.delivered_sales_orders);
        const merchandiseValue = asNumber(salesRow.merchandise_value);

        return {
            filters: echoFilters(query),
            period,
            kpis: {
                totalOrders: asNumber(countRow.total_orders),
                deliveredOrders: asNumber(countRow.delivered_orders),
                cancelledOrders: asNumber(countRow.cancelled_orders),
                unavailableOrders: asNumber(countRow.unavailable_orders),
                merchandiseValue,
                freightValue: asNumber(salesRow.freight_value),
                paymentValue: asNumber(paymentRow.payment_value),
                merchandiseAverageOrderValue:
                    salesOrders > 0 ? merchandiseValue / salesOrders : null,
                averageDeliveryDays: asNullableNumber(deliveryRow.avg_days),
                lateDeliveryRate: eligible > 0 ? lateOrders / eligible : null,
                onTimeDeliveryRate: eligible > 0 ? (eligible - lateOrders) / eligible : null,
                averageReviewScore: asNullableNumber(reviewRow.average_review_score),
            },
            populations: {
                deliveredSalesOrders: salesOrders,
                paymentOrders: asNumber(paymentRow.payment_orders),
                deliveryEligibleOrders: eligible,
                scoredOrders: asNumber(reviewRow.scored_orders),
            },
            exclusions: {
                deliveredMissingCustomerDate: asNumber(countRow.delivered_missing_customer_date),
                deliveredWithoutItems: asNumber(countRow.delivered_without_items),
                ordersWithoutPayments: asNumber(countRow.orders_without_payments),
                unreviewedOrders: asNumber(countRow.unreviewed_orders),
            },
            statusCounts,
            orderTrend,
            deliveryTrend,
            topSellers: topSellers.rows,
            topCategories,
            reviewDistribution,
        };
    }

    async getOrders(query: AnalyticsQuery): Promise<OrdersResponse> {
        await this.assertDataset();
        const filters = orderFilterSql(query);
        const searchSql = query.search
            ? Prisma.sql`AND o.order_id ILIKE ${`%${query.search}%`}`
            : Prisma.empty;
        const sortColumn = Prisma.raw(
            ORDER_SORT[query.sortBy ?? ''] ?? 'o.order_purchase_timestamp',
        );

        const [summary, statusCounts, orderTrend, total, rows, period] = await Promise.all([
            this.prisma.$queryRaw<Array<Record<string, unknown>>>(Prisma.sql`
                SELECT
                    COUNT(*) AS total_orders,
                    COALESCE(SUM(m.merchandise_value), 0) AS merchandise_value,
                    COALESCE(SUM(m.freight_value), 0) AS freight_value,
                    COALESCE(SUM(p.payment_value), 0) AS payment_value,
                    COUNT(*) FILTER (WHERE m.order_id IS NULL) AS orders_without_items
                FROM orders o
                LEFT JOIN order_merchandise m ON m.order_id = o.order_id
                LEFT JOIN order_payment_totals p ON p.order_id = o.order_id
                WHERE ${filters} ${searchSql}
            `),
            this.getStatusCounts(query),
            this.getOrderTrend(query),
            this.prisma.$queryRaw<Array<{ total: unknown }>>(Prisma.sql`
                SELECT COUNT(*) AS total
                FROM orders o
                WHERE ${filters} ${searchSql}
            `),
            this.prisma.$queryRaw<Array<Record<string, unknown>>>(Prisma.sql`
                SELECT
                    o.order_id,
                    o.order_status,
                    o.order_purchase_timestamp,
                    c.customer_state,
                    m.merchandise_value,
                    m.freight_value,
                    p.payment_value,
                    o.order_delivered_carrier_date,
                    o.order_delivered_customer_date,
                    o.order_estimated_delivery_date,
                    ${DELIVERY_DELAY_SQL} AS delivery_delay_days,
                    ${DELIVERY_OUTCOME_SQL} AS delivery_outcome
                FROM orders o
                JOIN customers c ON c.customer_id = o.customer_id
                LEFT JOIN order_merchandise m ON m.order_id = o.order_id
                LEFT JOIN order_payment_totals p ON p.order_id = o.order_id
                WHERE ${filters} ${searchSql}
                ORDER BY ${sortColumn} ${sortDirSql(query)} NULLS LAST, o.order_id ASC
                ${paginationSql(query)}
            `),
            this.getPeriod(),
        ]);

        const summaryRow = summary[0] ?? {};
        return {
            filters: echoFilters(query),
            period,
            summaries: {
                totalOrders: asNumber(summaryRow.total_orders),
                merchandiseValue: asNumber(summaryRow.merchandise_value),
                freightValue: asNumber(summaryRow.freight_value),
                paymentValue: asNumber(summaryRow.payment_value),
                ordersWithoutItems: asNumber(summaryRow.orders_without_items),
            },
            statusCounts,
            orderTrend,
            rows: rows.map((row) => mapOrderRow(row)),
            pagination: paginate(asNumber(total[0]?.total), query),
        };
    }

    async getDelivery(query: AnalyticsQuery): Promise<DeliveryResponse> {
        await this.assertDataset();
        const filters = orderFilterSql(query);
        const searchSql = query.search
            ? Prisma.sql`AND o.order_id ILIKE ${`%${query.search}%`}`
            : Prisma.empty;
        const sortColumn = Prisma.raw(
            DELIVERY_ORDER_SORT[query.sortBy ?? ''] ?? 'o.order_purchase_timestamp',
        );
        const [kpis, comparison, trend, states, period, orderTotal, orderRows] = await Promise.all([
            this.prisma.$queryRaw<Array<Record<string, unknown>>>(Prisma.sql`
                SELECT
                    AVG(EXTRACT(EPOCH FROM (o.order_delivered_customer_date - o.order_purchase_timestamp)) / 86400.0) AS avg_days,
                    COUNT(*) FILTER (WHERE o.order_delivered_customer_date IS NOT NULL) AS eligible_orders,
                    COUNT(*) FILTER (
                        WHERE o.order_delivered_customer_date IS NOT NULL
                          AND o.order_delivered_customer_date::date > o.order_estimated_delivery_date::date
                    ) AS late_orders,
                    COUNT(*) FILTER (
                        WHERE o.order_delivered_customer_date IS NOT NULL
                          AND o.order_delivered_customer_date::date <= o.order_estimated_delivery_date::date
                    ) AS on_time_orders,
                    COUNT(*) FILTER (
                        WHERE o.order_status = 'delivered' AND o.order_delivered_customer_date IS NULL
                    ) AS excluded_delivered
                FROM orders o
                WHERE ${filters}
                  AND o.order_status = 'delivered'
            `),
            this.prisma.$queryRaw<Array<Record<string, unknown>>>(Prisma.sql`
                SELECT
                    COUNT(*) FILTER (
                        WHERE o.order_delivered_customer_date::date < o.order_estimated_delivery_date::date
                    ) AS early_orders,
                    COUNT(*) FILTER (
                        WHERE o.order_delivered_customer_date::date = o.order_estimated_delivery_date::date
                    ) AS on_estimate_orders,
                    COUNT(*) FILTER (
                        WHERE o.order_delivered_customer_date::date > o.order_estimated_delivery_date::date
                    ) AS late_orders
                FROM orders o
                WHERE ${filters}
                  AND o.order_status = 'delivered'
                  AND o.order_delivered_customer_date IS NOT NULL
            `),
            this.getDeliveryTrend(query),
            this.prisma.$queryRaw<Array<Record<string, unknown>>>(Prisma.sql`
                SELECT
                    c.customer_state,
                    COUNT(*) AS eligible_orders,
                    COUNT(*) FILTER (
                        WHERE o.order_delivered_customer_date::date > o.order_estimated_delivery_date::date
                    ) AS late_orders,
                    AVG(EXTRACT(EPOCH FROM (o.order_delivered_customer_date - o.order_purchase_timestamp)) / 86400.0) AS avg_days
                FROM orders o
                JOIN customers c ON c.customer_id = o.customer_id
                WHERE ${filters}
                  AND o.order_status = 'delivered'
                  AND o.order_delivered_customer_date IS NOT NULL
                GROUP BY c.customer_state
                ORDER BY late_orders DESC, c.customer_state ASC
            `),
            this.getPeriod(),
            this.prisma.$queryRaw<Array<{ total: unknown }>>(Prisma.sql`
                SELECT COUNT(*) AS total
                FROM orders o
                WHERE ${filters}
                  AND o.order_status = 'delivered'
                  ${searchSql}
            `),
            this.prisma.$queryRaw<Array<Record<string, unknown>>>(Prisma.sql`
                SELECT
                    o.order_id,
                    o.order_status,
                    o.order_purchase_timestamp,
                    c.customer_state,
                    o.order_delivered_carrier_date,
                    o.order_delivered_customer_date,
                    o.order_estimated_delivery_date,
                    ${DELIVERY_DELAY_SQL} AS delivery_delay_days,
                    ${DELIVERY_OUTCOME_SQL} AS delivery_outcome
                FROM orders o
                JOIN customers c ON c.customer_id = o.customer_id
                WHERE ${filters}
                  AND o.order_status = 'delivered'
                  ${searchSql}
                ORDER BY ${sortColumn} ${sortDirSql(query)} NULLS LAST, o.order_id ASC
                ${paginationSql(query)}
            `),
        ]);

        const kpiRow = kpis[0] ?? {};
        const comparisonRow = comparison[0] ?? {};
        const eligible = asNumber(kpiRow.eligible_orders);
        const lateOrders = asNumber(kpiRow.late_orders);

        return {
            filters: echoFilters(query),
            period,
            kpis: {
                averageDeliveryDays: asNullableNumber(kpiRow.avg_days),
                lateDeliveryRate: eligible > 0 ? lateOrders / eligible : null,
                onTimeDeliveryRate:
                    eligible > 0 ? asNumber(kpiRow.on_time_orders) / eligible : null,
                lateOrders,
                onTimeOrders: asNumber(kpiRow.on_time_orders),
                eligibleOrders: eligible,
                excludedDeliveredOrders: asNumber(kpiRow.excluded_delivered),
            },
            estimateComparison: [
                {
                    key: 'early',
                    label: 'Before estimate',
                    count: asNumber(comparisonRow.early_orders),
                },
                {
                    key: 'on_estimate',
                    label: 'On estimate date',
                    count: asNumber(comparisonRow.on_estimate_orders),
                },
                {
                    key: 'late',
                    label: 'After estimate',
                    count: asNumber(comparisonRow.late_orders),
                },
            ],
            deliveryTrend: trend,
            byCustomerState: states.map((row) => {
                const stateEligible = asNumber(row.eligible_orders);
                const stateLate = asNumber(row.late_orders);
                return {
                    customerState: String(row.customer_state),
                    eligibleOrders: stateEligible,
                    lateOrders: stateLate,
                    lateDeliveryRate: stateEligible > 0 ? stateLate / stateEligible : null,
                    averageDeliveryDays: asNullableNumber(row.avg_days),
                };
            }),
            orders: orderRows.map((row) => mapDeliveryOrderRow(row)),
            pagination: paginate(asNumber(orderTotal[0]?.total), query),
        };
    }

    async getSellers(query: AnalyticsQuery): Promise<SellersResponse> {
        await this.assertDataset();
        const result = await this.getSellerRows(query);
        const [multi, period] = await Promise.all([
            this.prisma.$queryRaw<Array<{ total: unknown }>>(Prisma.sql`
                SELECT COUNT(*) AS total
                FROM order_seller_counts s
                JOIN orders o ON o.order_id = s.order_id
                WHERE s.seller_count > 1 AND ${orderFilterSql(query)}
            `),
            this.getPeriod(),
        ]);

        return {
            filters: echoFilters(query),
            period,
            multiSellerOrders: asNumber(multi[0]?.total),
            reviewRule:
                'Seller review score uses the latest order review and only single-seller orders. Multi-seller order reviews are not attributed to a seller.',
            rows: result.rows,
            pagination: paginate(result.totalRows, query),
        };
    }

    async getCategories(query: AnalyticsQuery): Promise<CategoriesResponse> {
        await this.assertDataset();
        const [rows, products, period] = await Promise.all([
            this.getCategoryRows(query),
            this.getProductRows(query),
            this.getPeriod(),
        ]);
        return {
            filters: echoFilters(query),
            period,
            reviewRule:
                'Category and product review scores use the latest order review. An order contributes once to each category or product it contains.',
            rows,
            products: products.rows,
            pagination: paginate(products.totalRows, query),
        };
    }

    async getReviews(query: AnalyticsQuery): Promise<ReviewsResponse> {
        await this.assertDataset();
        const filters = orderFilterSql(query);
        const [summary, distribution, comparison, period] = await Promise.all([
            this.prisma.$queryRaw<Array<Record<string, unknown>>>(Prisma.sql`
                SELECT
                    AVG(r.review_score) AS average_review_score,
                    COUNT(r.order_id) AS scored_orders,
                    COUNT(*) FILTER (WHERE r.order_id IS NULL) AS unreviewed_orders
                FROM orders o
                LEFT JOIN order_review_scores r ON r.order_id = o.order_id
                WHERE ${filters}
            `),
            this.getReviewDistribution(query),
            this.prisma.$queryRaw<Array<Record<string, unknown>>>(Prisma.sql`
                SELECT
                    CASE
                        WHEN o.order_delivered_customer_date::date > o.order_estimated_delivery_date::date
                        THEN 'late' ELSE 'on_time'
                    END AS outcome,
                    COUNT(*) AS scored_orders,
                    AVG(r.review_score) AS average_review_score
                FROM orders o
                JOIN order_review_scores r ON r.order_id = o.order_id
                WHERE ${filters}
                  AND o.order_status = 'delivered'
                  AND o.order_delivered_customer_date IS NOT NULL
                GROUP BY 1
            `),
            this.getPeriod(),
        ]);

        const summaryRow = summary[0] ?? {};
        const comparisonMap = new Map(comparison.map((row) => [String(row.outcome), row] as const));

        return {
            filters: echoFilters(query),
            period,
            grain: 'order_latest_review',
            averageReviewScore: asNullableNumber(summaryRow.average_review_score),
            scoredOrders: asNumber(summaryRow.scored_orders),
            unreviewedOrders: asNumber(summaryRow.unreviewed_orders),
            distribution,
            deliveryComparison: (['on_time', 'late'] as const).map((outcome) => {
                const row = comparisonMap.get(outcome);
                return {
                    outcome,
                    scoredOrders: asNumber(row?.scored_orders),
                    averageReviewScore: asNullableNumber(row?.average_review_score),
                };
            }),
        };
    }

    async getExceptions(): Promise<ExceptionsResponse> {
        await this.assertDataset();
        const [row] = await this.prisma.$queryRaw<Array<Record<string, unknown>>>(Prisma.sql`
            SELECT
                COUNT(*) FILTER (
                    WHERE o.order_status = 'delivered' AND o.order_delivered_customer_date IS NULL
                ) AS delivered_missing_customer_date,
                COUNT(*) FILTER (WHERE m.order_id IS NULL) AS orders_without_items,
                COUNT(*) FILTER (WHERE p.order_id IS NULL) AS orders_without_payments,
                COUNT(*) FILTER (WHERE r.order_id IS NULL) AS orders_without_reviews,
                (SELECT COUNT(*) FROM products WHERE product_category_name IS NULL) AS uncategorised_products,
                (SELECT COUNT(*) FROM order_seller_counts WHERE seller_count > 1) AS multi_seller_orders
            FROM orders o
            LEFT JOIN order_merchandise m ON m.order_id = o.order_id
            LEFT JOIN order_payment_totals p ON p.order_id = o.order_id
            LEFT JOIN order_review_scores r ON r.order_id = o.order_id
        `);
        const untranslated = await this.prisma.$queryRaw<Array<{ name: string }>>(Prisma.sql`
            SELECT DISTINCT p.product_category_name AS name
            FROM products p
            LEFT JOIN product_category_translations t
              ON t.product_category_name = p.product_category_name
            WHERE p.product_category_name IS NOT NULL
              AND t.product_category_name IS NULL
            ORDER BY 1
        `);

        return {
            deliveredMissingCustomerDate: asNumber(row?.delivered_missing_customer_date),
            ordersWithoutItems: asNumber(row?.orders_without_items),
            ordersWithoutPayments: asNumber(row?.orders_without_payments),
            ordersWithoutReviews: asNumber(row?.orders_without_reviews),
            uncategorisedProducts: asNumber(row?.uncategorised_products),
            untranslatedCategories: untranslated.map((item) => item.name),
            multiSellerOrders: asNumber(row?.multi_seller_orders),
        };
    }

    async getExceptionRecords(query: ExceptionRecordsQuery): Promise<ExceptionRecordsResponse> {
        await this.assertDataset();
        const analyticsQuery = toAnalyticsQuery(query);
        const filters = orderFilterSql(analyticsQuery);
        const search = query.search;
        const definition = EXCEPTION_DEFINITIONS[query.exceptionType];

        if (
            query.exceptionType === 'uncategorised_products' ||
            query.exceptionType === 'untranslated_categories'
        ) {
            const searchSql = search
                ? Prisma.sql`AND (p.product_id ILIKE ${`%${search}%`} OR COALESCE(p.product_category_name, '') ILIKE ${`%${search}%`})`
                : Prisma.empty;
            const categorySql =
                query.exceptionType === 'uncategorised_products'
                    ? Prisma.sql`p.product_category_name IS NULL`
                    : Prisma.sql`p.product_category_name IS NOT NULL AND t.product_category_name IS NULL`;
            const [total, rows] = await Promise.all([
                this.prisma.$queryRaw<Array<{ total: unknown }>>(Prisma.sql`
                    SELECT COUNT(*) AS total
                    FROM products p
                    LEFT JOIN product_category_translations t
                      ON t.product_category_name = p.product_category_name
                    WHERE ${categorySql} ${searchSql}
                `),
                this.prisma.$queryRaw<Array<Record<string, unknown>>>(Prisma.sql`
                    SELECT p.product_id, p.product_category_name
                    FROM products p
                    LEFT JOIN product_category_translations t
                      ON t.product_category_name = p.product_category_name
                    WHERE ${categorySql} ${searchSql}
                    ORDER BY p.product_id ASC
                    ${paginationSql(analyticsQuery)}
                `),
            ]);

            return {
                filters: echoFilters(analyticsQuery),
                exceptionType: query.exceptionType,
                title: definition.title,
                exclusion: definition.exclusion,
                rows: rows.map((row) => ({
                    recordId: String(row.product_id),
                    orderId: null,
                    productId: String(row.product_id),
                    orderStatus: null,
                    purchaseTimestamp: null,
                    customerState: null,
                    estimatedDeliveryDate: null,
                    deliveredCarrierDate: null,
                    deliveredCustomerDate: null,
                    categoryName:
                        row.product_category_name === null ||
                        row.product_category_name === undefined
                            ? 'missing'
                            : String(row.product_category_name),
                    exclusion: definition.exclusion,
                })),
                pagination: paginate(asNumber(total[0]?.total), analyticsQuery),
            };
        }

        const searchSql = search ? Prisma.sql`AND o.order_id ILIKE ${`%${search}%`}` : Prisma.empty;
        const typeSql =
            EXCEPTION_ORDER_SQL[query.exceptionType as keyof typeof EXCEPTION_ORDER_SQL];
        const sortColumn = Prisma.raw(
            EXCEPTION_ORDER_SORT[query.sortBy ?? ''] ?? 'o.order_purchase_timestamp',
        );
        const [total, rows] = await Promise.all([
            this.prisma.$queryRaw<Array<{ total: unknown }>>(Prisma.sql`
                SELECT COUNT(*) AS total
                FROM orders o
                LEFT JOIN order_merchandise m ON m.order_id = o.order_id
                LEFT JOIN order_payment_totals p ON p.order_id = o.order_id
                LEFT JOIN order_review_scores r ON r.order_id = o.order_id
                WHERE ${filters} ${typeSql} ${searchSql}
            `),
            this.prisma.$queryRaw<Array<Record<string, unknown>>>(Prisma.sql`
                SELECT
                    o.order_id,
                    o.order_status,
                    o.order_purchase_timestamp,
                    c.customer_state,
                    o.order_estimated_delivery_date,
                    o.order_delivered_carrier_date,
                    o.order_delivered_customer_date
                FROM orders o
                JOIN customers c ON c.customer_id = o.customer_id
                LEFT JOIN order_merchandise m ON m.order_id = o.order_id
                LEFT JOIN order_payment_totals p ON p.order_id = o.order_id
                LEFT JOIN order_review_scores r ON r.order_id = o.order_id
                WHERE ${filters} ${typeSql} ${searchSql}
                ORDER BY ${sortColumn} ${sortDirSql(analyticsQuery)} NULLS LAST, o.order_id ASC
                ${paginationSql(analyticsQuery)}
            `),
        ]);

        return {
            filters: echoFilters(analyticsQuery),
            exceptionType: query.exceptionType,
            title: definition.title,
            exclusion: definition.exclusion,
            rows: rows.map((row) => ({
                recordId: String(row.order_id),
                orderId: String(row.order_id),
                productId: null,
                orderStatus:
                    row.order_status as ExceptionRecordsResponse['rows'][number]['orderStatus'],
                purchaseTimestamp: asIso(row.order_purchase_timestamp),
                customerState: String(row.customer_state),
                estimatedDeliveryDate: asIso(row.order_estimated_delivery_date),
                deliveredCarrierDate: asIso(row.order_delivered_carrier_date),
                deliveredCustomerDate: asIso(row.order_delivered_customer_date),
                categoryName: null,
                exclusion: definition.exclusion,
            })),
            pagination: paginate(asNumber(total[0]?.total), analyticsQuery),
        };
    }

    async getReport(reportKey: ReportKey, query: AnalyticsQuery): Promise<ReportResponse> {
        if (reportKey === 'orders') {
            const data = await this.getOrders(query);
            return {
                reportKey,
                title: 'Order summary',
                filters: data.filters,
                period: data.period,
                definitions: [
                    'Order counts use order rows and the source status spellings.',
                    'Merchandise value is the sum of item price. Freight and payment value are separate measures.',
                ],
                exclusions: [
                    `${data.summaries.ordersWithoutItems} orders in the current filters have no item rows.`,
                ],
                summaries: [
                    { label: 'Orders', value: String(data.summaries.totalOrders) },
                    {
                        label: 'Merchandise value',
                        value: data.summaries.merchandiseValue.toFixed(2),
                    },
                    { label: 'Freight value', value: data.summaries.freightValue.toFixed(2) },
                    { label: 'Payment value', value: data.summaries.paymentValue.toFixed(2) },
                ],
                columns: [
                    { key: 'orderId', label: 'Order' },
                    { key: 'orderStatus', label: 'Status' },
                    { key: 'purchaseTimestamp', label: 'Purchase timestamp' },
                    { key: 'customerState', label: 'Customer state' },
                    { key: 'merchandiseValue', label: 'Merchandise value' },
                    { key: 'paymentValue', label: 'Payment value' },
                ],
                rows: data.rows.map((row) => ({
                    orderId: row.orderId,
                    orderStatus: row.orderStatus,
                    purchaseTimestamp: row.purchaseTimestamp,
                    customerState: row.customerState,
                    merchandiseValue: row.merchandiseValue,
                    paymentValue: row.paymentValue,
                })),
                pagination: data.pagination,
            };
        }

        if (reportKey === 'delivery') {
            const data = await this.getDelivery(query);
            const rows = data.byCustomerState.map((row) => ({
                customerState: row.customerState,
                eligibleOrders: row.eligibleOrders,
                lateOrders: row.lateOrders,
                lateDeliveryRate: row.lateDeliveryRate,
                averageDeliveryDays: row.averageDeliveryDays,
            }));
            return paginateReport({
                reportKey,
                title: 'Delivery summary',
                filters: data.filters,
                period: data.period,
                definitions: [
                    'Late delivery compares customer-delivery calendar dates with the estimated calendar date.',
                    'On-time and late rates use the same eligible delivered population.',
                ],
                exclusions: [
                    `${data.kpis.excludedDeliveredOrders} delivered orders are missing a customer delivery date and are excluded from duration and lateness.`,
                ],
                summaries: [
                    { label: 'Eligible delivered orders', value: String(data.kpis.eligibleOrders) },
                    { label: 'Late orders', value: String(data.kpis.lateOrders) },
                    {
                        label: 'Late-delivery rate',
                        value: formatRate(data.kpis.lateDeliveryRate),
                    },
                    {
                        label: 'Average delivery days',
                        value: formatNullable(data.kpis.averageDeliveryDays),
                    },
                ],
                columns: [
                    { key: 'customerState', label: 'Customer state' },
                    { key: 'eligibleOrders', label: 'Eligible orders' },
                    { key: 'lateOrders', label: 'Late orders' },
                    { key: 'lateDeliveryRate', label: 'Late-delivery rate' },
                    { key: 'averageDeliveryDays', label: 'Average delivery days' },
                ],
                rows,
                query,
            });
        }

        if (reportKey === 'sellers') {
            const data = await this.getSellers(query);
            return {
                reportKey,
                title: 'Seller comparison',
                filters: data.filters,
                period: data.period,
                definitions: [
                    'Seller merchandise value and freight are summed from item rows.',
                    data.reviewRule,
                ],
                exclusions: [
                    `${data.multiSellerOrders} multi-seller orders contribute items to each seller and are excluded from seller review scores.`,
                ],
                summaries: [
                    { label: 'Sellers in result', value: String(data.pagination.totalRows) },
                    { label: 'Multi-seller orders', value: String(data.multiSellerOrders) },
                ],
                columns: [
                    { key: 'sellerId', label: 'Seller' },
                    { key: 'sellerState', label: 'State' },
                    { key: 'itemCount', label: 'Items' },
                    { key: 'orderCount', label: 'Orders' },
                    { key: 'merchandiseValue', label: 'Merchandise value' },
                    { key: 'reviewScore', label: 'Review score' },
                ],
                rows: data.rows.map((row) => ({
                    sellerId: row.sellerId,
                    sellerState: row.sellerState,
                    itemCount: row.itemCount,
                    orderCount: row.orderCount,
                    merchandiseValue: row.merchandiseValue,
                    reviewScore: row.reviewScore,
                })),
                pagination: data.pagination,
            };
        }

        if (reportKey === 'categories') {
            const data = await this.getCategories(query);
            return paginateReport({
                reportKey,
                title: 'Category summary',
                filters: data.filters,
                period: data.period,
                definitions: [
                    'Category merchandise value is summed from item rows joined to products.',
                    'Missing categories are labelled missing. Untranslated categories keep their source names.',
                ],
                exclusions: [
                    'Payments are not joined into category totals.',
                    'Category review scores use latest order reviews and count each order once per category.',
                ],
                summaries: [{ label: 'Categories', value: String(data.rows.length) }],
                columns: [
                    { key: 'category', label: 'Category' },
                    { key: 'itemCount', label: 'Items' },
                    { key: 'orderCount', label: 'Orders' },
                    { key: 'merchandiseValue', label: 'Merchandise value' },
                    { key: 'freightValue', label: 'Freight value' },
                ],
                rows: data.rows.map((row) => ({ ...row })),
                query,
            });
        }

        const data = await this.getReviews(query);
        return paginateReport({
            reportKey,
            title: 'Review summary',
            filters: data.filters,
            period: data.period,
            definitions: [
                'Average review score uses the latest review for each order.',
                'The distribution is order-level, not review-row level.',
            ],
            exclusions: [
                `${data.unreviewedOrders} orders have no review and are excluded from the average.`,
            ],
            summaries: [
                { label: 'Average review score', value: formatNullable(data.averageReviewScore) },
                { label: 'Scored orders', value: String(data.scoredOrders) },
                { label: 'Unreviewed orders', value: String(data.unreviewedOrders) },
            ],
            columns: [
                { key: 'score', label: 'Score' },
                { key: 'count', label: 'Orders' },
                { key: 'share', label: 'Share' },
            ],
            rows: data.distribution.map((row) => ({
                score: row.score,
                count: row.count,
                share: row.share,
            })),
            query,
        });
    }

    private async assertDataset(): Promise<void> {
        const active = await this.prisma.importBatch.findFirst({ where: { isActive: true } });
        if (!active) {
            throw new NotFoundException('No analytical dataset is loaded.');
        }
    }

    private async getPeriod() {
        const [row] = await this.prisma.$queryRaw<Array<Record<string, unknown>>>(Prisma.sql`
            SELECT MIN(order_purchase_timestamp) AS min_ts, MAX(order_purchase_timestamp) AS max_ts
            FROM orders
        `);
        return {
            minPurchaseDate: asDateOnly(row?.min_ts),
            maxPurchaseDate: asDateOnly(row?.max_ts),
        };
    }

    private async getStatusCounts(query: AnalyticsQuery) {
        const rows = await this.prisma.$queryRaw<
            Array<{ status: string; count: unknown }>
        >(Prisma.sql`
            SELECT o.order_status AS status, COUNT(*) AS count
            FROM orders o
            WHERE ${orderFilterSql(query)}
            GROUP BY o.order_status
        `);
        const counts = new Map(rows.map((row) => [row.status, asNumber(row.count)]));
        return ORDER_STATUSES.map((status) => ({
            status,
            count: counts.get(status) ?? 0,
        }));
    }

    private async getOrderTrend(query: AnalyticsQuery) {
        const rows = await this.prisma.$queryRaw<Array<Record<string, unknown>>>(Prisma.sql`
            SELECT
                to_char(date_trunc('month', o.order_purchase_timestamp), 'YYYY-MM') AS month,
                COUNT(*) AS order_count,
                COUNT(*) FILTER (WHERE o.order_status = 'delivered') AS delivered_count,
                COUNT(*) FILTER (WHERE o.order_status = 'canceled') AS cancelled_count
            FROM orders o
            WHERE ${orderFilterSql(query)}
            GROUP BY 1
            ORDER BY 1
        `);
        return rows.map((row) => ({
            month: String(row.month),
            orderCount: asNumber(row.order_count),
            deliveredCount: asNumber(row.delivered_count),
            cancelledCount: asNumber(row.cancelled_count),
        }));
    }

    private async getDeliveryTrend(query: AnalyticsQuery) {
        const rows = await this.prisma.$queryRaw<Array<Record<string, unknown>>>(Prisma.sql`
            SELECT
                to_char(date_trunc('month', o.order_purchase_timestamp), 'YYYY-MM') AS month,
                COUNT(*) AS eligible_orders,
                COUNT(*) FILTER (
                    WHERE o.order_delivered_customer_date::date > o.order_estimated_delivery_date::date
                ) AS late_orders,
                AVG(EXTRACT(EPOCH FROM (o.order_delivered_customer_date - o.order_purchase_timestamp)) / 86400.0) AS avg_days
            FROM orders o
            WHERE ${orderFilterSql(query)}
              AND o.order_status = 'delivered'
              AND o.order_delivered_customer_date IS NOT NULL
            GROUP BY 1
            ORDER BY 1
        `);
        return rows.map((row) => {
            const eligible = asNumber(row.eligible_orders);
            const late = asNumber(row.late_orders);
            return {
                month: String(row.month),
                eligibleOrders: eligible,
                lateOrders: late,
                lateDeliveryRate: eligible > 0 ? late / eligible : null,
                averageDeliveryDays: asNullableNumber(row.avg_days),
            };
        });
    }

    private async getReviewDistribution(query: AnalyticsQuery) {
        const rows = await this.prisma.$queryRaw<
            Array<{ score: unknown; count: unknown }>
        >(Prisma.sql`
            SELECT r.review_score AS score, COUNT(*) AS count
            FROM orders o
            JOIN order_review_scores r ON r.order_id = o.order_id
            WHERE ${orderFilterSql(query)}
            GROUP BY r.review_score
        `);
        const counts = new Map(rows.map((row) => [asNumber(row.score), asNumber(row.count)]));
        const total = [...counts.values()].reduce((sum, value) => sum + value, 0);
        return [1, 2, 3, 4, 5].map((score) => {
            const count = counts.get(score) ?? 0;
            return {
                score,
                count,
                share: total > 0 ? count / total : null,
            };
        });
    }

    private async getSellerRows(query: AnalyticsQuery) {
        const salesStatus = salesStatusSql(query);
        const searchSql = query.search
            ? Prisma.sql`AND i.seller_id ILIKE ${`%${query.search}%`}`
            : Prisma.empty;
        const sellerSql = query.sellerId
            ? Prisma.sql`AND i.seller_id = ${query.sellerId}`
            : Prisma.empty;
        const stateSql = query.sellerState
            ? Prisma.sql`AND s.seller_state = ${query.sellerState}`
            : Prisma.empty;
        const sortColumn = Prisma.raw(SELLER_SORT[query.sortBy ?? ''] ?? 'merchandise_value');

        const grouped = Prisma.sql`
            SELECT
                i.seller_id,
                s.seller_city,
                s.seller_state,
                COUNT(*) AS item_count,
                COUNT(DISTINCT i.order_id) AS order_count,
                SUM(i.price) AS merchandise_value,
                SUM(i.freight_value) AS freight_value,
                reviews.review_score,
                COALESCE(reviews.scored_orders, 0) AS scored_orders
            FROM order_items i
            JOIN orders o ON o.order_id = i.order_id
            JOIN sellers s ON s.seller_id = i.seller_id
            LEFT JOIN (
                SELECT
                    single.seller_id,
                    AVG(r.review_score) AS review_score,
                    COUNT(*) AS scored_orders
                FROM (
                    SELECT order_id, MIN(seller_id) AS seller_id
                    FROM order_items
                    GROUP BY order_id
                    HAVING COUNT(DISTINCT seller_id) = 1
                ) single
                JOIN orders o ON o.order_id = single.order_id
                JOIN order_review_scores r ON r.order_id = single.order_id
                WHERE ${salesStatus}
                  AND ${orderFilterSql(query)}
                GROUP BY single.seller_id
            ) reviews ON reviews.seller_id = i.seller_id
            WHERE ${salesStatus}
              AND ${orderFilterSql(query)}
              AND ${itemScopeSql(query)}
              ${searchSql}
              ${sellerSql}
              ${stateSql}
            GROUP BY i.seller_id, s.seller_city, s.seller_state, reviews.review_score, reviews.scored_orders
        `;

        const [total, rows] = await Promise.all([
            this.prisma.$queryRaw<Array<{ total: unknown }>>(
                Prisma.sql`SELECT COUNT(*) AS total FROM (${grouped}) seller_rows`,
            ),
            this.prisma.$queryRaw<Array<Record<string, unknown>>>(Prisma.sql`
                SELECT * FROM (${grouped}) seller_rows
                ORDER BY ${sortColumn} ${sortDirSql(query)} NULLS LAST, seller_id ASC
                ${paginationSql(query)}
            `),
        ]);

        return {
            totalRows: asNumber(total[0]?.total),
            rows: rows.map((row) => ({
                sellerId: String(row.seller_id),
                sellerCity: String(row.seller_city),
                sellerState: String(row.seller_state),
                itemCount: asNumber(row.item_count),
                orderCount: asNumber(row.order_count),
                merchandiseValue: asNumber(row.merchandise_value),
                freightValue: asNumber(row.freight_value),
                reviewScore: asNullableNumber(row.review_score),
                scoredOrders: asNumber(row.scored_orders),
            })),
        };
    }

    private async getCategoryRows(query: AnalyticsQuery, limit?: number) {
        const categorySql = query.category
            ? Prisma.sql`AND ${reportingCategorySql()} = ${query.category}`
            : Prisma.empty;
        const limitSql = limit ? Prisma.sql`LIMIT ${limit}` : Prisma.empty;
        const rows = await this.prisma.$queryRaw<Array<Record<string, unknown>>>(Prisma.sql`
            SELECT
                sales.category,
                sales.item_count,
                sales.order_count,
                sales.merchandise_value,
                sales.freight_value,
                reviews.review_score,
                COALESCE(reviews.scored_orders, 0) AS scored_orders
            FROM (
                SELECT
                    ${reportingCategorySql()} AS category,
                    COUNT(*) AS item_count,
                    COUNT(DISTINCT i.order_id) AS order_count,
                    SUM(i.price) AS merchandise_value,
                    SUM(i.freight_value) AS freight_value
                FROM order_items i
                JOIN orders o ON o.order_id = i.order_id
                JOIN products p ON p.product_id = i.product_id
                LEFT JOIN product_category_translations t
                  ON t.product_category_name = p.product_category_name
                WHERE ${salesStatusSql(query)}
                  AND ${orderFilterSql(query)}
                  AND ${itemScopeSql(query)}
                  ${categorySql}
                GROUP BY 1
            ) sales
            LEFT JOIN (
                SELECT
                    category_orders.category,
                    AVG(r.review_score) AS review_score,
                    COUNT(*) AS scored_orders
                FROM (
                    SELECT DISTINCT
                        ${reportingCategorySql()} AS category,
                        i.order_id
                    FROM order_items i
                    JOIN orders o ON o.order_id = i.order_id
                    JOIN products p ON p.product_id = i.product_id
                    LEFT JOIN product_category_translations t
                      ON t.product_category_name = p.product_category_name
                    WHERE ${salesStatusSql(query)}
                      AND ${orderFilterSql(query)}
                      AND ${itemScopeSql(query)}
                      ${categorySql}
                ) category_orders
                JOIN order_review_scores r ON r.order_id = category_orders.order_id
                GROUP BY category_orders.category
            ) reviews ON reviews.category = sales.category
            ORDER BY sales.merchandise_value DESC, sales.category ASC
            ${limitSql}
        `);
        return rows.map((row) => ({
            category: String(row.category),
            itemCount: asNumber(row.item_count),
            orderCount: asNumber(row.order_count),
            merchandiseValue: asNumber(row.merchandise_value),
            freightValue: asNumber(row.freight_value),
            reviewScore: asNullableNumber(row.review_score),
            scoredOrders: asNumber(row.scored_orders),
        }));
    }

    private async getProductRows(query: AnalyticsQuery) {
        const categorySql = query.category
            ? Prisma.sql`AND ${reportingCategorySql()} = ${query.category}`
            : Prisma.empty;
        const searchSql = query.search
            ? Prisma.sql`AND i.product_id ILIKE ${`%${query.search}%`}`
            : Prisma.empty;
        const grouped = Prisma.sql`
            SELECT
                sales.product_id,
                sales.category,
                sales.item_count,
                sales.order_count,
                sales.merchandise_value,
                reviews.review_score,
                COALESCE(reviews.scored_orders, 0) AS scored_orders
            FROM (
                SELECT
                    i.product_id,
                    ${reportingCategorySql()} AS category,
                    COUNT(*) AS item_count,
                    COUNT(DISTINCT i.order_id) AS order_count,
                    SUM(i.price) AS merchandise_value
                FROM order_items i
                JOIN orders o ON o.order_id = i.order_id
                JOIN products p ON p.product_id = i.product_id
                LEFT JOIN product_category_translations t
                  ON t.product_category_name = p.product_category_name
                WHERE ${salesStatusSql(query)}
                  AND ${orderFilterSql(query)}
                  AND ${itemScopeSql(query)}
                  ${categorySql}
                  ${searchSql}
                GROUP BY i.product_id, 2
            ) sales
            LEFT JOIN (
                SELECT
                    product_orders.product_id,
                    AVG(r.review_score) AS review_score,
                    COUNT(*) AS scored_orders
                FROM (
                    SELECT DISTINCT i.product_id, i.order_id
                    FROM order_items i
                    JOIN orders o ON o.order_id = i.order_id
                    JOIN products p ON p.product_id = i.product_id
                    LEFT JOIN product_category_translations t
                      ON t.product_category_name = p.product_category_name
                    WHERE ${salesStatusSql(query)}
                      AND ${orderFilterSql(query)}
                      AND ${itemScopeSql(query)}
                      ${categorySql}
                      ${searchSql}
                ) product_orders
                JOIN order_review_scores r ON r.order_id = product_orders.order_id
                GROUP BY product_orders.product_id
            ) reviews ON reviews.product_id = sales.product_id
        `;
        const [total, rows] = await Promise.all([
            this.prisma.$queryRaw<Array<{ total: unknown }>>(
                Prisma.sql`SELECT COUNT(*) AS total FROM (${grouped}) product_rows`,
            ),
            this.prisma.$queryRaw<Array<Record<string, unknown>>>(Prisma.sql`
                SELECT * FROM (${grouped}) product_rows
                ORDER BY merchandise_value DESC, product_id ASC
                ${paginationSql(query)}
            `),
        ]);
        return {
            totalRows: asNumber(total[0]?.total),
            rows: rows.map((row) => ({
                productId: String(row.product_id),
                category: String(row.category),
                itemCount: asNumber(row.item_count),
                orderCount: asNumber(row.order_count),
                merchandiseValue: asNumber(row.merchandise_value),
                reviewScore: asNullableNumber(row.review_score),
                scoredOrders: asNumber(row.scored_orders),
            })),
        };
    }
}

function formatRate(value: number | null): string {
    return value === null ? 'Unavailable' : `${(value * 100).toFixed(2)}%`;
}

function formatNullable(value: number | null): string {
    return value === null ? 'Unavailable' : value.toFixed(2);
}

const EXCEPTION_DEFINITIONS: Record<
    ExceptionRecordsQuery['exceptionType'],
    { title: string; exclusion: string }
> = {
    missing_customer_delivery_date: {
        title: 'Delivered orders missing a customer delivery date',
        exclusion:
            'Excluded from average delivery duration, late-delivery rate and on-time delivery rate.',
    },
    orders_without_items: {
        title: 'Orders without items',
        exclusion: 'Remain in order counts. Merchandise and freight are unavailable.',
    },
    orders_without_payments: {
        title: 'Orders without payments',
        exclusion: 'Omitted from payment-value totals.',
    },
    orders_without_reviews: {
        title: 'Orders without reviews',
        exclusion: 'Excluded from average review score.',
    },
    uncategorised_products: {
        title: 'Products with no category',
        exclusion: 'Reported in the missing category group. They remain in item totals.',
    },
    untranslated_categories: {
        title: 'Products with untranslated categories',
        exclusion: 'Shown under the source category name. They remain in category totals.',
    },
};

const EXCEPTION_ORDER_SORT: Record<string, string> = {
    recordId: 'o.order_id',
    orderId: 'o.order_id',
    orderStatus: 'o.order_status',
    purchaseTimestamp: 'o.order_purchase_timestamp',
    customerState: 'c.customer_state',
    estimatedDeliveryDate: 'o.order_estimated_delivery_date',
    deliveredCarrierDate: 'o.order_delivered_carrier_date',
    deliveredCustomerDate: 'o.order_delivered_customer_date',
};

const EXCEPTION_ORDER_SQL: Record<
    Exclude<
        ExceptionRecordsQuery['exceptionType'],
        'uncategorised_products' | 'untranslated_categories'
    >,
    Prisma.Sql
> = {
    missing_customer_delivery_date: Prisma.sql`AND o.order_status = 'delivered' AND o.order_delivered_customer_date IS NULL`,
    orders_without_items: Prisma.sql`AND m.order_id IS NULL`,
    orders_without_payments: Prisma.sql`AND p.order_id IS NULL`,
    orders_without_reviews: Prisma.sql`AND r.order_id IS NULL`,
};

function toAnalyticsQuery(query: ExceptionRecordsQuery): AnalyticsQuery {
    return {
        startDate: query.startDate,
        endDate: query.endDate,
        status: query.status,
        customerState: query.customerState,
        search: query.search,
        page: query.page,
        pageSize: query.pageSize,
        sortBy: query.sortBy,
        sortDir: query.sortDir,
    };
}

function mapDeliveryOutcome(value: unknown): DeliveryOutcome {
    if (
        value === 'on_time' ||
        value === 'late' ||
        value === 'excluded' ||
        value === 'not_applicable'
    ) {
        return value;
    }
    return 'not_applicable';
}

function mapOrderRow(row: Record<string, unknown>): OrderRow {
    return {
        orderId: String(row.order_id),
        orderStatus: row.order_status as OrderRow['orderStatus'],
        purchaseTimestamp: asIso(row.order_purchase_timestamp) ?? '',
        customerState: String(row.customer_state),
        merchandiseValue: asNullableNumber(row.merchandise_value),
        freightValue: asNullableNumber(row.freight_value),
        paymentValue: asNullableNumber(row.payment_value),
        deliveredCarrierDate: asIso(row.order_delivered_carrier_date),
        deliveredCustomerDate: asIso(row.order_delivered_customer_date),
        estimatedDeliveryDate: asIso(row.order_estimated_delivery_date) ?? '',
        deliveryDelayDays: asNullableNumber(row.delivery_delay_days),
        deliveryOutcome: mapDeliveryOutcome(row.delivery_outcome),
    };
}

function mapDeliveryOrderRow(row: Record<string, unknown>): DeliveryOrderRow {
    const mapped = mapOrderRow(row);
    return {
        orderId: mapped.orderId,
        orderStatus: mapped.orderStatus,
        purchaseTimestamp: mapped.purchaseTimestamp,
        customerState: mapped.customerState,
        deliveredCarrierDate: mapped.deliveredCarrierDate,
        deliveredCustomerDate: mapped.deliveredCustomerDate,
        estimatedDeliveryDate: mapped.estimatedDeliveryDate,
        deliveryDelayDays: mapped.deliveryDelayDays,
        deliveryOutcome: mapped.deliveryOutcome,
    };
}

function paginateReport(input: {
    reportKey: ReportKey;
    title: string;
    filters: ReportResponse['filters'];
    period: ReportResponse['period'];
    definitions: string[];
    exclusions: string[];
    summaries: ReportResponse['summaries'];
    columns: ReportResponse['columns'];
    rows: ReportResponse['rows'];
    query: AnalyticsQuery;
}): ReportResponse {
    const start = (input.query.page - 1) * input.query.pageSize;
    const rows = input.rows.slice(start, start + input.query.pageSize);
    return {
        reportKey: input.reportKey,
        title: input.title,
        filters: input.filters,
        period: input.period,
        definitions: input.definitions,
        exclusions: input.exclusions,
        summaries: input.summaries,
        columns: input.columns,
        rows,
        pagination: paginate(input.rows.length, input.query),
    };
}
