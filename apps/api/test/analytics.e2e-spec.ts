import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import {
    dashboardResponseSchema,
    deliveryResponseSchema,
    exceptionRecordsResponseSchema,
    ordersResponseSchema,
} from '@commerceiq/shared';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { PrismaService } from '../src/database/prisma.service';

describe('Analytics API', () => {
    let app: INestApplication;
    let prisma: PrismaService;

    beforeAll(async () => {
        const moduleRef = await Test.createTestingModule({
            imports: [AppModule],
        }).compile();

        app = moduleRef.createNestApplication();
        await app.init();
        prisma = app.get(PrismaService);
    });

    afterAll(async () => {
        await app.close();
    });

    it('returns dashboard KPIs that match independent SQL', async () => {
        const [orders] = await prisma.$queryRaw<
            Array<{
                total_orders: bigint;
                delivered_orders: bigint;
                cancelled_orders: bigint;
            }>
        >`
            SELECT
                COUNT(*) AS total_orders,
                COUNT(*) FILTER (WHERE order_status = 'delivered') AS delivered_orders,
                COUNT(*) FILTER (WHERE order_status = 'canceled') AS cancelled_orders
            FROM orders
        `;
        const [sales] = await prisma.$queryRaw<Array<{ merchandise_value: unknown }>>`
            SELECT COALESCE(SUM(i.price), 0) AS merchandise_value
            FROM order_items i
            JOIN orders o ON o.order_id = i.order_id
            WHERE o.order_status = 'delivered'
        `;
        const [delivery] = await prisma.$queryRaw<
            Array<{ eligible: bigint; late_orders: bigint; excluded: bigint }>
        >`
            SELECT
                COUNT(*) FILTER (
                    WHERE order_status = 'delivered' AND order_delivered_customer_date IS NOT NULL
                ) AS eligible,
                COUNT(*) FILTER (
                    WHERE order_status = 'delivered'
                      AND order_delivered_customer_date IS NOT NULL
                      AND order_delivered_customer_date::date > order_estimated_delivery_date::date
                ) AS late_orders,
                COUNT(*) FILTER (
                    WHERE order_status = 'delivered' AND order_delivered_customer_date IS NULL
                ) AS excluded
            FROM orders
        `;
        const [reviews] = await prisma.$queryRaw<Array<{ average_review_score: unknown }>>`
            SELECT AVG(review_score) AS average_review_score
            FROM order_review_scores
        `;

        const response = await request(app.getHttpServer()).get('/dashboard').expect(200);
        const body = dashboardResponseSchema.parse(response.body);

        expect(body.kpis.totalOrders).toBe(Number(orders.total_orders));
        expect(body.kpis.deliveredOrders).toBe(Number(orders.delivered_orders));
        expect(body.kpis.cancelledOrders).toBe(Number(orders.cancelled_orders));
        expect(body.kpis.merchandiseValue).toBeCloseTo(Number(sales.merchandise_value), 2);
        expect(body.populations.deliveryEligibleOrders).toBe(Number(delivery.eligible));
        expect(body.exclusions.deliveredMissingCustomerDate).toBe(Number(delivery.excluded));
        expect(body.kpis.lateDeliveryRate).toBeCloseTo(
            Number(delivery.late_orders) / Number(delivery.eligible),
            8,
        );
        expect(body.kpis.averageReviewScore).toBeCloseTo(Number(reviews.average_review_score), 8);
        expect(body.kpis.onTimeDeliveryRate).toBeCloseTo(1 - (body.kpis.lateDeliveryRate ?? 0), 8);
    });

    it('changes dashboard totals when a purchase-date range is applied', async () => {
        const unfiltered = await request(app.getHttpServer()).get('/dashboard').expect(200);
        const filtered = await request(app.getHttpServer())
            .get('/dashboard')
            .query({ startDate: '2018-01-01', endDate: '2018-03-31' })
            .expect(200);

        expect(filtered.body.kpis.totalOrders).toBeGreaterThan(0);
        expect(filtered.body.kpis.totalOrders).toBeLessThan(unfiltered.body.kpis.totalOrders);
    });

    it('uses the calendar-date late rule and excludes delivered orders without a customer date', async () => {
        const response = await request(app.getHttpServer()).get('/delivery').expect(200);
        expect(response.body.kpis.excludedDeliveredOrders).toBe(8);
        expect(response.body.kpis.lateOrders + response.body.kpis.onTimeOrders).toBe(
            response.body.kpis.eligibleOrders,
        );
        expect(response.body.estimateComparison).toEqual(
            expect.arrayContaining([
                expect.objectContaining({ key: 'early' }),
                expect.objectContaining({ key: 'on_estimate' }),
                expect.objectContaining({ key: 'late' }),
            ]),
        );
    });

    it('returns order and delivery dates without changing late-delivery KPIs', async () => {
        const orders = await request(app.getHttpServer())
            .get('/orders')
            .query({ pageSize: 1 })
            .expect(200);
        const orderBody = ordersResponseSchema.parse(orders.body);
        expect(orderBody.rows[0]?.estimatedDeliveryDate).toEqual(expect.any(String));
        expect(orderBody.rows[0]).toHaveProperty('deliveredCarrierDate');
        expect(orderBody.rows[0]).toHaveProperty('deliveredCustomerDate');
        expect(orderBody.rows[0]?.deliveryOutcome).toEqual(expect.any(String));

        const delivery = await request(app.getHttpServer())
            .get('/delivery')
            .query({ pageSize: 1 })
            .expect(200);
        const deliveryBody = deliveryResponseSchema.parse(delivery.body);
        expect(deliveryBody.kpis.lateOrders).toBe(6534);
        expect(deliveryBody.kpis.onTimeOrders).toBe(89936);
        expect(deliveryBody.kpis.eligibleOrders).toBe(96470);
        expect(deliveryBody.kpis.excludedDeliveredOrders).toBe(8);
        expect(deliveryBody.pagination.totalRows).toBe(96478);
        expect(deliveryBody.orders[0]?.estimatedDeliveryDate).toEqual(expect.any(String));
        expect(deliveryBody.orders[0]).toHaveProperty('deliveredCarrierDate');
        expect(deliveryBody.orders[0]).toHaveProperty('deliveredCustomerDate');

        const [sample] = await prisma.$queryRaw<
            Array<{ order_id: string; delay_days: number; outcome: string }>
        >`
            SELECT
                order_id,
                (order_delivered_customer_date::date - order_estimated_delivery_date::date) AS delay_days,
                CASE
                    WHEN order_delivered_customer_date::date > order_estimated_delivery_date::date
                        THEN 'late'
                    ELSE 'on_time'
                END AS outcome
            FROM orders
            WHERE order_status = 'delivered'
              AND order_delivered_customer_date IS NOT NULL
            ORDER BY order_id
            LIMIT 1
        `;
        const matching = await request(app.getHttpServer())
            .get('/delivery')
            .query({ search: sample.order_id, pageSize: 1 })
            .expect(200);
        expect(matching.body.orders[0].orderId).toBe(sample.order_id);
        expect(matching.body.orders[0].deliveryDelayDays).toBe(Number(sample.delay_days));
        expect(matching.body.orders[0].deliveryOutcome).toBe(sample.outcome);
    });

    it('returns exception counts and paginated exception records', async () => {
        const counts = await request(app.getHttpServer()).get('/exceptions').expect(200);
        expect(counts.body.deliveredMissingCustomerDate).toBe(8);
        expect(counts.body.ordersWithoutItems).toBe(775);
        expect(counts.body.ordersWithoutPayments).toBe(1);
        expect(counts.body.ordersWithoutReviews).toBe(768);
        expect(counts.body.uncategorisedProducts).toBe(610);

        const missingDates = await request(app.getHttpServer())
            .get('/exceptions/records')
            .query({ exceptionType: 'missing_customer_delivery_date', pageSize: 8 })
            .expect(200);
        const missingBody = exceptionRecordsResponseSchema.parse(missingDates.body);
        expect(missingBody.pagination.totalRows).toBe(8);
        expect(missingBody.exclusion).toMatch(/Excluded from average delivery duration/);
        expect(missingBody.rows[0]?.deliveredCustomerDate).toBeNull();

        const uncategorised = await request(app.getHttpServer())
            .get('/exceptions/records')
            .query({ exceptionType: 'uncategorised_products', pageSize: 1 })
            .expect(200);
        expect(uncategorised.body.pagination.totalRows).toBe(610);
        expect(uncategorised.body.rows[0].productId).toEqual(expect.any(String));
    });

    it('returns grain-safe seller and product review fields', async () => {
        const sellers = await request(app.getHttpServer()).get('/sellers').expect(200);
        expect(sellers.body.multiSellerOrders).toBe(1278);
        expect(sellers.body.rows[0]).toEqual(
            expect.objectContaining({
                itemCount: expect.any(Number),
                orderCount: expect.any(Number),
                scoredOrders: expect.any(Number),
            }),
        );

        const products = await request(app.getHttpServer()).get('/analytics/products').expect(200);
        expect(products.body.rows[0]).toEqual(
            expect.objectContaining({
                category: expect.any(String),
                reviewScore: expect.anything(),
                scoredOrders: expect.any(Number),
            }),
        );
        expect(products.body.products[0]).toEqual(
            expect.objectContaining({
                productId: expect.any(String),
                scoredOrders: expect.any(Number),
            }),
        );
        expect(products.body.pagination.pageSize).toBe(25);
    });

    it('keeps seller-filtered merchandise at item grain', async () => {
        const sellers = await request(app.getHttpServer())
            .get('/sellers')
            .query({ pageSize: 1 })
            .expect(200);
        const sellerId = sellers.body.rows[0].sellerId as string;
        const [independent] = await prisma.$queryRaw<Array<{ merchandise_value: unknown }>>`
            SELECT COALESCE(SUM(i.price), 0) AS merchandise_value
            FROM order_items i
            JOIN orders o ON o.order_id = i.order_id
            WHERE o.order_status = 'delivered'
              AND i.seller_id = ${sellerId}
        `;
        const dashboard = await request(app.getHttpServer())
            .get('/dashboard/overview')
            .query({ sellerId })
            .expect(200);

        expect(dashboard.body.kpis.merchandiseValue).toBeCloseTo(
            Number(independent.merchandise_value),
            2,
        );
        expect(dashboard.body.kpis.totalOrders).toBeGreaterThan(0);
    });

    it('rejects invalid analytical filters', async () => {
        await request(app.getHttpServer())
            .get('/dashboard')
            .query({ startDate: '2018-06-01', endDate: '2018-01-01' })
            .expect(400);
        await request(app.getHttpServer())
            .get('/orders')
            .query({ status: 'cancelled' })
            .expect(400);
        await request(app.getHttpServer()).get('/orders').query({ pageSize: 101 }).expect(400);
        await request(app.getHttpServer()).get('/reports/unknown').expect(400);
    });
});
