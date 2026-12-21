import {
    asNullableNumber,
    asNumber,
    itemScopeSql,
    orderFilterSql,
    paginate,
} from './analytics-sql';
import type { AnalyticsQuery } from '@commerceiq/shared';

const baseQuery: AnalyticsQuery = {
    page: 1,
    pageSize: 25,
    sortDir: 'desc',
};

describe('analytics SQL helpers', () => {
    it('coerces numeric database values without inventing figures', () => {
        expect(asNumber(12)).toBe(12);
        expect(asNumber('12.5')).toBe(12.5);
        expect(asNumber(null)).toBe(0);
        expect(asNullableNumber(null)).toBeNull();
        expect(asNullableNumber('4.086')).toBeCloseTo(4.086);
    });

    it('paginates from the filtered row count', () => {
        expect(
            paginate(99441, {
                page: 2,
                pageSize: 25,
                sortDir: 'desc',
            }),
        ).toEqual({
            page: 2,
            pageSize: 25,
            totalRows: 99441,
            totalPages: 3978,
        });
        expect(
            paginate(0, {
                page: 1,
                pageSize: 25,
                sortDir: 'desc',
            }).totalPages,
        ).toBe(0);
    });

    it('applies seller and category filters with EXISTS predicates', () => {
        const sql = orderFilterSql({
            ...baseQuery,
            sellerId: 'seller-1',
            category: 'health_beauty',
        });
        expect(sql.sql).toContain('EXISTS');
        expect(sql.sql).toContain('order_items');
        expect(sql.values).toEqual(expect.arrayContaining(['seller-1', 'health_beauty']));
    });

    it('keeps seller merchandise filters at item grain', () => {
        const sql = itemScopeSql({
            ...baseQuery,
            sellerId: 'seller-1',
            sellerState: 'SP',
        });
        expect(sql.sql).toContain('seller_id');
        expect(sql.values).toEqual(expect.arrayContaining(['seller-1', 'SP']));
    });
});
