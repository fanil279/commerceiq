import { Prisma } from '../generated/prisma/client';
import type { AnalyticsQuery } from '@commerceiq/shared';

export type SqlClient = {
    $queryRaw: <T>(query: Prisma.Sql) => Promise<T>;
};

export function asNumber(value: unknown): number {
    if (value === null || value === undefined) {
        return 0;
    }
    if (typeof value === 'bigint') {
        return Number(value);
    }
    if (typeof value === 'number') {
        return value;
    }
    if (typeof value === 'string') {
        return Number(value);
    }
    if (typeof value === 'object' && value !== null && 'toNumber' in value) {
        return (value as { toNumber: () => number }).toNumber();
    }
    return Number(value);
}

export function asNullableNumber(value: unknown): number | null {
    if (value === null || value === undefined) {
        return null;
    }
    const parsed = asNumber(value);
    return Number.isFinite(parsed) ? parsed : null;
}

export function asIso(value: unknown): string | null {
    if (value === null || value === undefined) {
        return null;
    }
    if (value instanceof Date) {
        return value.toISOString();
    }
    return String(value);
}

export function asDateOnly(value: unknown): string | null {
    const iso = asIso(value);
    return iso ? iso.slice(0, 10) : null;
}

export function echoFilters(query: AnalyticsQuery) {
    return {
        startDate: query.startDate ?? null,
        endDate: query.endDate ?? null,
        status: query.status ?? null,
        customerState: query.customerState ?? null,
        sellerId: query.sellerId ?? null,
        sellerState: query.sellerState ?? null,
        category: query.category ?? null,
        search: query.search ?? null,
    };
}

export function orderFilterSql(query: AnalyticsQuery, alias = 'o'): Prisma.Sql {
    const order = Prisma.raw(alias);
    const parts: Prisma.Sql[] = [Prisma.sql`TRUE`];

    if (query.startDate) {
        parts.push(Prisma.sql`${order}.order_purchase_timestamp >= ${query.startDate}::date`);
    }
    if (query.endDate) {
        parts.push(
            Prisma.sql`${order}.order_purchase_timestamp < (${query.endDate}::date + INTERVAL '1 day')`,
        );
    }
    if (query.status) {
        parts.push(Prisma.sql`${order}.order_status = ${query.status}`);
    }
    if (query.customerState) {
        parts.push(Prisma.sql`EXISTS (
            SELECT 1 FROM customers c
            WHERE c.customer_id = ${order}.customer_id
              AND c.customer_state = ${query.customerState}
        )`);
    }

    return Prisma.join(parts, ' AND ');
}

export function salesStatusSql(query: AnalyticsQuery, alias = 'o'): Prisma.Sql {
    const order = Prisma.raw(alias);
    if (query.status) {
        return Prisma.sql`${order}.order_status = ${query.status}`;
    }
    return Prisma.sql`${order}.order_status = 'delivered'`;
}

export function paginationSql(query: AnalyticsQuery): Prisma.Sql {
    const offset = (query.page - 1) * query.pageSize;
    return Prisma.sql`LIMIT ${query.pageSize} OFFSET ${offset}`;
}

export function sortDirSql(query: AnalyticsQuery): Prisma.Sql {
    return query.sortDir === 'asc' ? Prisma.sql`ASC` : Prisma.sql`DESC`;
}

export function paginate(totalRows: number, query: AnalyticsQuery) {
    return {
        page: query.page,
        pageSize: query.pageSize,
        totalRows,
        totalPages: totalRows === 0 ? 0 : Math.ceil(totalRows / query.pageSize),
    };
}
