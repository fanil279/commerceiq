import { analyticsQuerySchema } from '@commerceiq/shared';

describe('analytics query validation', () => {
    it('accepts an empty query and applies pagination defaults', () => {
        const parsed = analyticsQuerySchema.parse({});
        expect(parsed.page).toBe(1);
        expect(parsed.pageSize).toBe(25);
        expect(parsed.sortDir).toBe('desc');
    });

    it('rejects an inverted date range', () => {
        const parsed = analyticsQuerySchema.safeParse({
            startDate: '2018-06-01',
            endDate: '2018-01-01',
        });
        expect(parsed.success).toBe(false);
    });

    it('rejects an unknown order status', () => {
        const parsed = analyticsQuerySchema.safeParse({ status: 'cancelled' });
        expect(parsed.success).toBe(false);
    });

    it('rejects a page size above the documented maximum', () => {
        const parsed = analyticsQuerySchema.safeParse({ pageSize: 101 });
        expect(parsed.success).toBe(false);
    });

    it('rejects a malformed date', () => {
        const parsed = analyticsQuerySchema.safeParse({ startDate: '18-01-2018' });
        expect(parsed.success).toBe(false);
    });
});
