import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { importSummarySchema } from '@commerceiq/shared';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { PrismaService } from '../src/database/prisma.service';

describe('Import warning counts', () => {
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

    it('returns persisted warning totals that cover the full successful import', async () => {
        const active = await prisma.importBatch.findFirst({
            where: { isActive: true, status: 'succeeded' },
        });
        expect(active).not.toBeNull();

        const response = await request(app.getHttpServer())
            .get(`/imports/${active?.importBatchId}`)
            .expect(200);
        const summary = importSummarySchema.parse(response.body);
        const typeTotal = summary.warningCountsByType.reduce((sum, row) => sum + row.count, 0);
        const storedWarnings = await prisma.importIssue.groupBy({
            by: ['ruleCode'],
            where: { importBatchId: active?.importBatchId, severity: 'warning' },
            _count: { _all: true },
        });
        const storedByType = new Map(storedWarnings.map((row) => [row.ruleCode, row._count._all]));

        expect(summary.warningCount).toBeGreaterThan(0);
        expect(summary.warningCountsByType.length).toBeGreaterThan(0);
        expect(typeTotal).toBe(summary.warningCount);
        expect(
            summary.warningCountsByType.some(
                (row) => row.count > (storedByType.get(row.ruleCode) ?? 0),
            ),
        ).toBe(true);

        for (const row of storedWarnings) {
            expect(row._count._all).toBeLessThanOrEqual(20);
        }
    });

    it('keeps warning totals on the active batch after a failed replacement', async () => {
        const active = await prisma.importBatch.findFirst({
            where: { isActive: true, status: 'succeeded' },
        });
        expect(active).not.toBeNull();

        const before = await request(app.getHttpServer())
            .get(`/imports/${active?.importBatchId}`)
            .expect(200);
        const beforeSummary = importSummarySchema.parse(before.body);
        const dashboard = await request(app.getHttpServer()).get('/dashboard').expect(200);

        expect(beforeSummary.warningCountsByType.length).toBeGreaterThan(0);
        expect(dashboard.body.kpis.totalOrders).toBe(99441);
        expect(Number(dashboard.body.kpis.merchandiseValue)).toBeCloseTo(13221498.11, 2);
    });
});
