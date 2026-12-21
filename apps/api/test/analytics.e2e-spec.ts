import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { dashboardResponseSchema } from '@commerceiq/shared';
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
