import { z } from 'zod';
import { ORDER_STATUSES } from '../constants/olist';

const emptyToUndefined = (value: unknown) =>
    value === '' || value === undefined ? undefined : value;

const dateStringSchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Dates must use YYYY-MM-DD.');

export const analyticsQuerySchema = z
    .object({
        startDate: z.preprocess(emptyToUndefined, dateStringSchema.optional()),
        endDate: z.preprocess(emptyToUndefined, dateStringSchema.optional()),
        status: z.preprocess(emptyToUndefined, z.enum(ORDER_STATUSES).optional()),
        customerState: z.preprocess(emptyToUndefined, z.string().min(1).max(8).optional()),
        sellerId: z.preprocess(emptyToUndefined, z.string().min(1).max(64).optional()),
        sellerState: z.preprocess(emptyToUndefined, z.string().min(1).max(8).optional()),
        category: z.preprocess(emptyToUndefined, z.string().min(1).max(120).optional()),
        search: z.preprocess(emptyToUndefined, z.string().min(1).max(80).optional()),
        page: z.coerce.number().int().min(1).default(1),
        pageSize: z.coerce.number().int().min(1).max(100).default(25),
        sortBy: z.preprocess(emptyToUndefined, z.string().min(1).max(40).optional()),
        sortDir: z.preprocess(emptyToUndefined, z.enum(['asc', 'desc']).default('desc')),
    })
    .refine((value) => !value.startDate || !value.endDate || value.endDate >= value.startDate, {
        message: 'End date must be on or after the start date.',
        path: ['endDate'],
    });

export const reportKeySchema = z.enum(['orders', 'delivery', 'sellers', 'categories', 'reviews']);

const kpiNumberSchema = z.number().nullable();

export const analyticsFiltersEchoSchema = z.object({
    startDate: z.string().nullable(),
    endDate: z.string().nullable(),
    status: z.enum(ORDER_STATUSES).nullable(),
    customerState: z.string().nullable(),
    sellerId: z.string().nullable(),
    sellerState: z.string().nullable(),
    category: z.string().nullable(),
    search: z.string().nullable(),
});

export const analyticsPeriodSchema = z.object({
    minPurchaseDate: z.string().nullable(),
    maxPurchaseDate: z.string().nullable(),
});

export const statusCountSchema = z.object({
    status: z.enum(ORDER_STATUSES),
    count: z.number().int().nonnegative(),
});

export const monthPointSchema = z.object({
    month: z.string(),
    orderCount: z.number().int().nonnegative(),
    deliveredCount: z.number().int().nonnegative(),
    cancelledCount: z.number().int().nonnegative(),
});

export const deliveryMonthPointSchema = z.object({
    month: z.string(),
    eligibleOrders: z.number().int().nonnegative(),
    lateOrders: z.number().int().nonnegative(),
    lateDeliveryRate: kpiNumberSchema,
    averageDeliveryDays: kpiNumberSchema,
});

export const namedCountSchema = z.object({
    key: z.string(),
    label: z.string(),
    count: z.number().int().nonnegative(),
});

export const reviewBucketSchema = z.object({
    score: z.number().int().min(1).max(5),
    count: z.number().int().nonnegative(),
    share: kpiNumberSchema,
});

export const sellerRowSchema = z.object({
    sellerId: z.string(),
    sellerCity: z.string(),
    sellerState: z.string(),
    itemCount: z.number().int().nonnegative(),
    orderCount: z.number().int().nonnegative(),
    merchandiseValue: z.number(),
    freightValue: z.number(),
    reviewScore: kpiNumberSchema,
    scoredOrders: z.number().int().nonnegative(),
});

export const categoryRowSchema = z.object({
    category: z.string(),
    itemCount: z.number().int().nonnegative(),
    orderCount: z.number().int().nonnegative(),
    merchandiseValue: z.number(),
    freightValue: z.number(),
    reviewScore: kpiNumberSchema,
    scoredOrders: z.number().int().nonnegative(),
});

export const productRowSchema = z.object({
    productId: z.string(),
    category: z.string(),
    itemCount: z.number().int().nonnegative(),
    orderCount: z.number().int().nonnegative(),
    merchandiseValue: z.number(),
    reviewScore: kpiNumberSchema,
    scoredOrders: z.number().int().nonnegative(),
});

export const deliveryOutcomeSchema = z.enum(['on_time', 'late', 'excluded', 'not_applicable']);

export const orderRowSchema = z.object({
    orderId: z.string(),
    orderStatus: z.enum(ORDER_STATUSES),
    purchaseTimestamp: z.string(),
    customerState: z.string(),
    merchandiseValue: kpiNumberSchema,
    freightValue: kpiNumberSchema,
    paymentValue: kpiNumberSchema,
    deliveredCarrierDate: z.string().nullable(),
    deliveredCustomerDate: z.string().nullable(),
    estimatedDeliveryDate: z.string(),
    deliveryDelayDays: kpiNumberSchema,
    deliveryOutcome: deliveryOutcomeSchema,
});

export const deliveryOrderRowSchema = z.object({
    orderId: z.string(),
    orderStatus: z.enum(ORDER_STATUSES),
    purchaseTimestamp: z.string(),
    customerState: z.string(),
    deliveredCarrierDate: z.string().nullable(),
    deliveredCustomerDate: z.string().nullable(),
    estimatedDeliveryDate: z.string(),
    deliveryDelayDays: kpiNumberSchema,
    deliveryOutcome: deliveryOutcomeSchema,
});

export const paginationSchema = z.object({
    page: z.number().int().positive(),
    pageSize: z.number().int().positive(),
    totalRows: z.number().int().nonnegative(),
    totalPages: z.number().int().nonnegative(),
});

export const dashboardResponseSchema = z.object({
    filters: analyticsFiltersEchoSchema,
    period: analyticsPeriodSchema,
    kpis: z.object({
        totalOrders: z.number().int().nonnegative(),
        deliveredOrders: z.number().int().nonnegative(),
        cancelledOrders: z.number().int().nonnegative(),
        unavailableOrders: z.number().int().nonnegative(),
        merchandiseValue: z.number(),
        freightValue: z.number(),
        paymentValue: z.number(),
        merchandiseAverageOrderValue: kpiNumberSchema,
        averageDeliveryDays: kpiNumberSchema,
        lateDeliveryRate: kpiNumberSchema,
        onTimeDeliveryRate: kpiNumberSchema,
        averageReviewScore: kpiNumberSchema,
    }),
    populations: z.object({
        deliveredSalesOrders: z.number().int().nonnegative(),
        paymentOrders: z.number().int().nonnegative(),
        deliveryEligibleOrders: z.number().int().nonnegative(),
        scoredOrders: z.number().int().nonnegative(),
    }),
    exclusions: z.object({
        deliveredMissingCustomerDate: z.number().int().nonnegative(),
        deliveredWithoutItems: z.number().int().nonnegative(),
        ordersWithoutPayments: z.number().int().nonnegative(),
        unreviewedOrders: z.number().int().nonnegative(),
    }),
    statusCounts: z.array(statusCountSchema),
    orderTrend: z.array(monthPointSchema),
    deliveryTrend: z.array(deliveryMonthPointSchema),
    topSellers: z.array(sellerRowSchema),
    topCategories: z.array(categoryRowSchema),
    reviewDistribution: z.array(reviewBucketSchema),
});

export const ordersResponseSchema = z.object({
    filters: analyticsFiltersEchoSchema,
    period: analyticsPeriodSchema,
    summaries: z.object({
        totalOrders: z.number().int().nonnegative(),
        merchandiseValue: z.number(),
        freightValue: z.number(),
        paymentValue: z.number(),
        ordersWithoutItems: z.number().int().nonnegative(),
    }),
    statusCounts: z.array(statusCountSchema),
    orderTrend: z.array(monthPointSchema),
    rows: z.array(orderRowSchema),
    pagination: paginationSchema,
});

export const deliveryStateRowSchema = z.object({
    customerState: z.string(),
    eligibleOrders: z.number().int().nonnegative(),
    lateOrders: z.number().int().nonnegative(),
    lateDeliveryRate: kpiNumberSchema,
    averageDeliveryDays: kpiNumberSchema,
});

export const deliveryResponseSchema = z.object({
    filters: analyticsFiltersEchoSchema,
    period: analyticsPeriodSchema,
    kpis: z.object({
        averageDeliveryDays: kpiNumberSchema,
        lateDeliveryRate: kpiNumberSchema,
        onTimeDeliveryRate: kpiNumberSchema,
        lateOrders: z.number().int().nonnegative(),
        onTimeOrders: z.number().int().nonnegative(),
        eligibleOrders: z.number().int().nonnegative(),
        excludedDeliveredOrders: z.number().int().nonnegative(),
    }),
    estimateComparison: z.array(namedCountSchema),
    deliveryTrend: z.array(deliveryMonthPointSchema),
    byCustomerState: z.array(deliveryStateRowSchema),
    orders: z.array(deliveryOrderRowSchema),
    pagination: paginationSchema,
});

export const sellersResponseSchema = z.object({
    filters: analyticsFiltersEchoSchema,
    period: analyticsPeriodSchema,
    multiSellerOrders: z.number().int().nonnegative(),
    reviewRule: z.string(),
    rows: z.array(sellerRowSchema),
    pagination: paginationSchema,
});

export const categoriesResponseSchema = z.object({
    filters: analyticsFiltersEchoSchema,
    period: analyticsPeriodSchema,
    reviewRule: z.string(),
    rows: z.array(categoryRowSchema),
    products: z.array(productRowSchema),
    pagination: paginationSchema,
});

export const reviewsResponseSchema = z.object({
    filters: analyticsFiltersEchoSchema,
    period: analyticsPeriodSchema,
    grain: z.literal('order_latest_review'),
    averageReviewScore: kpiNumberSchema,
    scoredOrders: z.number().int().nonnegative(),
    unreviewedOrders: z.number().int().nonnegative(),
    distribution: z.array(reviewBucketSchema),
    deliveryComparison: z.array(
        z.object({
            outcome: z.enum(['on_time', 'late']),
            scoredOrders: z.number().int().nonnegative(),
            averageReviewScore: kpiNumberSchema,
        }),
    ),
});

export const reportResponseSchema = z.object({
    reportKey: reportKeySchema,
    title: z.string(),
    filters: analyticsFiltersEchoSchema,
    period: analyticsPeriodSchema,
    definitions: z.array(z.string()),
    exclusions: z.array(z.string()),
    summaries: z.array(
        z.object({
            label: z.string(),
            value: z.string(),
        }),
    ),
    columns: z.array(
        z.object({
            key: z.string(),
            label: z.string(),
        }),
    ),
    rows: z.array(z.record(z.string(), z.union([z.string(), z.number(), z.null()]))),
    pagination: paginationSchema,
});

export const exceptionsResponseSchema = z.object({
    deliveredMissingCustomerDate: z.number().int().nonnegative(),
    ordersWithoutItems: z.number().int().nonnegative(),
    ordersWithoutPayments: z.number().int().nonnegative(),
    ordersWithoutReviews: z.number().int().nonnegative(),
    uncategorisedProducts: z.number().int().nonnegative(),
    untranslatedCategories: z.array(z.string()),
    multiSellerOrders: z.number().int().nonnegative(),
});

export const exceptionTypeSchema = z.enum([
    'missing_customer_delivery_date',
    'orders_without_items',
    'orders_without_payments',
    'orders_without_reviews',
    'uncategorised_products',
    'untranslated_categories',
]);

export const exceptionRecordsQuerySchema = z
    .object({
        startDate: z.preprocess(emptyToUndefined, dateStringSchema.optional()),
        endDate: z.preprocess(emptyToUndefined, dateStringSchema.optional()),
        status: z.preprocess(emptyToUndefined, z.enum(ORDER_STATUSES).optional()),
        customerState: z.preprocess(emptyToUndefined, z.string().min(1).max(8).optional()),
        search: z.preprocess(emptyToUndefined, z.string().min(1).max(80).optional()),
        page: z.coerce.number().int().min(1).default(1),
        pageSize: z.coerce.number().int().min(1).max(100).default(25),
        sortBy: z.preprocess(emptyToUndefined, z.string().min(1).max(40).optional()),
        sortDir: z.preprocess(emptyToUndefined, z.enum(['asc', 'desc']).default('desc')),
        exceptionType: z.preprocess(
            emptyToUndefined,
            exceptionTypeSchema.default('missing_customer_delivery_date'),
        ),
    })
    .refine((value) => !value.startDate || !value.endDate || value.endDate >= value.startDate, {
        message: 'End date must be on or after the start date.',
        path: ['endDate'],
    });

export const exceptionRecordSchema = z.object({
    recordId: z.string(),
    orderId: z.string().nullable(),
    productId: z.string().nullable(),
    orderStatus: z.enum(ORDER_STATUSES).nullable(),
    purchaseTimestamp: z.string().nullable(),
    customerState: z.string().nullable(),
    estimatedDeliveryDate: z.string().nullable(),
    deliveredCarrierDate: z.string().nullable(),
    deliveredCustomerDate: z.string().nullable(),
    categoryName: z.string().nullable(),
    exclusion: z.string(),
});

export const exceptionRecordsResponseSchema = z.object({
    filters: analyticsFiltersEchoSchema,
    exceptionType: exceptionTypeSchema,
    title: z.string(),
    exclusion: z.string(),
    rows: z.array(exceptionRecordSchema),
    pagination: paginationSchema,
});

export const filterOptionsResponseSchema = z.object({
    customerStates: z.array(z.string()),
    sellerStates: z.array(z.string()),
    categories: z.array(z.string()),
    period: analyticsPeriodSchema,
});

export type AnalyticsQuery = z.infer<typeof analyticsQuerySchema>;
export type ReportKey = z.infer<typeof reportKeySchema>;
export type DashboardResponse = z.infer<typeof dashboardResponseSchema>;
export type OrdersResponse = z.infer<typeof ordersResponseSchema>;
export type DeliveryResponse = z.infer<typeof deliveryResponseSchema>;
export type SellersResponse = z.infer<typeof sellersResponseSchema>;
export type CategoriesResponse = z.infer<typeof categoriesResponseSchema>;
export type ReviewsResponse = z.infer<typeof reviewsResponseSchema>;
export type ReportResponse = z.infer<typeof reportResponseSchema>;
export type ExceptionsResponse = z.infer<typeof exceptionsResponseSchema>;
export type ExceptionType = z.infer<typeof exceptionTypeSchema>;
export type ExceptionRecordsQuery = z.infer<typeof exceptionRecordsQuerySchema>;
export type ExceptionRecordsResponse = z.infer<typeof exceptionRecordsResponseSchema>;
export type FilterOptionsResponse = z.infer<typeof filterOptionsResponseSchema>;
export type OrderRow = z.infer<typeof orderRowSchema>;
export type DeliveryOrderRow = z.infer<typeof deliveryOrderRowSchema>;
export type DeliveryOutcome = z.infer<typeof deliveryOutcomeSchema>;
export type SellerRow = z.infer<typeof sellerRowSchema>;
export type CategoryRow = z.infer<typeof categoryRowSchema>;
export type ProductRow = z.infer<typeof productRowSchema>;
