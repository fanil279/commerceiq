import { applyDecorators } from '@nestjs/common';
import { ApiPropertyOptional, ApiQuery } from '@nestjs/swagger';
import { ORDER_STATUSES } from '@commerceiq/shared';

export class AnalyticsQueryDto {
    @ApiPropertyOptional({
        example: '2018-01-01',
        description: 'Inclusive purchase start date (YYYY-MM-DD).',
    })
    startDate?: string;

    @ApiPropertyOptional({
        example: '2018-03-31',
        description: 'Inclusive purchase end date (YYYY-MM-DD).',
    })
    endDate?: string;

    @ApiPropertyOptional({ enum: ORDER_STATUSES, description: 'Exact source order status.' })
    status?: (typeof ORDER_STATUSES)[number];

    @ApiPropertyOptional({ example: 'SP' })
    customerState?: string;

    @ApiPropertyOptional({ description: 'Restrict to orders containing this seller.' })
    sellerId?: string;

    @ApiPropertyOptional({ example: 'SP' })
    sellerState?: string;

    @ApiPropertyOptional({
        example: 'health_beauty',
        description: 'Reporting category label, including missing and untranslated source names.',
    })
    category?: string;

    @ApiPropertyOptional({
        description: 'Search orders, sellers or products depending on the endpoint.',
    })
    search?: string;

    @ApiPropertyOptional({ default: 1, minimum: 1 })
    page?: number;

    @ApiPropertyOptional({ default: 25, minimum: 1, maximum: 100 })
    pageSize?: number;

    @ApiPropertyOptional({ description: 'Whitelisted sort column for the current endpoint.' })
    sortBy?: string;

    @ApiPropertyOptional({ enum: ['asc', 'desc'], default: 'desc' })
    sortDir?: 'asc' | 'desc';
}

export function ApiAnalyticsQueries() {
    return applyDecorators(
        ApiQuery({
            name: 'startDate',
            required: false,
            example: '2018-01-01',
            description: 'Inclusive purchase start date (YYYY-MM-DD).',
        }),
        ApiQuery({
            name: 'endDate',
            required: false,
            example: '2018-03-31',
            description: 'Inclusive purchase end date (YYYY-MM-DD).',
        }),
        ApiQuery({
            name: 'status',
            required: false,
            enum: ORDER_STATUSES,
            description: 'Exact source order status.',
        }),
        ApiQuery({ name: 'customerState', required: false, example: 'SP' }),
        ApiQuery({
            name: 'sellerId',
            required: false,
            description: 'Restrict to orders containing this seller.',
        }),
        ApiQuery({ name: 'sellerState', required: false, example: 'SP' }),
        ApiQuery({
            name: 'category',
            required: false,
            example: 'health_beauty',
            description:
                'Reporting category label, including missing and untranslated source names.',
        }),
        ApiQuery({
            name: 'search',
            required: false,
            description: 'Search orders, sellers or products depending on the endpoint.',
        }),
        ApiQuery({ name: 'page', required: false, example: 1 }),
        ApiQuery({ name: 'pageSize', required: false, example: 25 }),
        ApiQuery({
            name: 'sortBy',
            required: false,
            description: 'Whitelisted sort column for the current endpoint.',
        }),
        ApiQuery({ name: 'sortDir', required: false, enum: ['asc', 'desc'], example: 'desc' }),
    );
}
