import { BadRequestException, Controller, Get, Param, Query } from '@nestjs/common';
import {
    ApiBadRequestResponse,
    ApiNotFoundResponse,
    ApiOkResponse,
    ApiOperation,
    ApiTags,
} from '@nestjs/swagger';
import {
    analyticsQuerySchema,
    exceptionRecordsQuerySchema,
    reportKeySchema,
    type AnalyticsQuery,
    type ExceptionRecordsQuery,
} from '@commerceiq/shared';
import { ApiAnalyticsQueries } from './analytics-query.dto';
import { AnalyticsService } from './analytics.service';

@ApiTags('analytics')
@Controller()
export class AnalyticsController {
    constructor(private readonly analyticsService: AnalyticsService) {}

    @Get('filters')
    @ApiOperation({ summary: 'Return analytical filter options for the loaded dataset' })
    @ApiNotFoundResponse({ description: 'No analytical dataset is loaded.' })
    filters() {
        return this.analyticsService.getFilterOptions();
    }

    @Get('dashboard')
    @ApiOperation({ summary: 'Return dashboard KPIs, trends and comparison lists' })
    @ApiAnalyticsQueries()
    @ApiOkResponse({ description: 'Dashboard KPIs, trends and exclusion counts' })
    @ApiBadRequestResponse({ description: 'Analytical filters are invalid.' })
    @ApiNotFoundResponse({ description: 'No analytical dataset is loaded.' })
    dashboard(@Query() query: Record<string, string>) {
        return this.analyticsService.getDashboard(parseQuery(query));
    }

    @Get('dashboard/overview')
    @ApiOperation({ summary: 'Return dashboard overview KPIs without chart series' })
    @ApiAnalyticsQueries()
    @ApiOkResponse({ description: 'Dashboard overview KPIs' })
    @ApiBadRequestResponse({ description: 'Analytical filters are invalid.' })
    @ApiNotFoundResponse({ description: 'No analytical dataset is loaded.' })
    dashboardOverview(@Query() query: Record<string, string>) {
        return this.analyticsService.getDashboardOverview(parseQuery(query));
    }

    @Get('dashboard/order-trends')
    @ApiOperation({ summary: 'Return historical order activity by purchase month' })
    @ApiAnalyticsQueries()
    @ApiOkResponse({ description: 'Monthly order activity' })
    @ApiBadRequestResponse({ description: 'Analytical filters are invalid.' })
    @ApiNotFoundResponse({ description: 'No analytical dataset is loaded.' })
    dashboardOrderTrends(@Query() query: Record<string, string>) {
        return this.analyticsService.getOrderTrends(parseQuery(query));
    }

    @Get('orders')
    @ApiOperation({ summary: 'Return order analysis' })
    @ApiAnalyticsQueries()
    @ApiOkResponse({ description: 'Order summaries, trend and paginated rows' })
    @ApiBadRequestResponse({ description: 'Analytical filters are invalid.' })
    @ApiNotFoundResponse({ description: 'No analytical dataset is loaded.' })
    orders(@Query() query: Record<string, string>) {
        return this.analyticsService.getOrders(parseQuery(query));
    }

    @Get('analytics/orders')
    @ApiOperation({ summary: 'Alias for order analysis' })
    @ApiAnalyticsQueries()
    @ApiBadRequestResponse({ description: 'Analytical filters are invalid.' })
    analyticsOrders(@Query() query: Record<string, string>) {
        return this.analyticsService.getOrders(parseQuery(query));
    }

    @Get('delivery')
    @ApiOperation({ summary: 'Return delivery analysis' })
    @ApiAnalyticsQueries()
    @ApiOkResponse({ description: 'Delivery KPIs, estimate comparison and trends' })
    @ApiBadRequestResponse({ description: 'Analytical filters are invalid.' })
    @ApiNotFoundResponse({ description: 'No analytical dataset is loaded.' })
    delivery(@Query() query: Record<string, string>) {
        return this.analyticsService.getDelivery(parseQuery(query));
    }

    @Get('analytics/delivery')
    @ApiOperation({ summary: 'Alias for delivery analysis' })
    @ApiAnalyticsQueries()
    @ApiBadRequestResponse({ description: 'Analytical filters are invalid.' })
    analyticsDelivery(@Query() query: Record<string, string>) {
        return this.analyticsService.getDelivery(parseQuery(query));
    }

    @Get('sellers')
    @ApiOperation({ summary: 'Return seller comparison' })
    @ApiAnalyticsQueries()
    @ApiOkResponse({ description: 'Paginated seller performance rows' })
    @ApiBadRequestResponse({ description: 'Analytical filters are invalid.' })
    @ApiNotFoundResponse({ description: 'No analytical dataset is loaded.' })
    sellers(@Query() query: Record<string, string>) {
        return this.analyticsService.getSellers(parseQuery(query));
    }

    @Get('analytics/sellers')
    @ApiOperation({ summary: 'Alias for seller comparison' })
    @ApiAnalyticsQueries()
    @ApiBadRequestResponse({ description: 'Analytical filters are invalid.' })
    analyticsSellers(@Query() query: Record<string, string>) {
        return this.analyticsService.getSellers(parseQuery(query));
    }

    @Get('categories')
    @ApiOperation({ summary: 'Return category and product analysis' })
    @ApiAnalyticsQueries()
    @ApiOkResponse({ description: 'Category summaries and paginated product rows' })
    @ApiBadRequestResponse({ description: 'Analytical filters are invalid.' })
    @ApiNotFoundResponse({ description: 'No analytical dataset is loaded.' })
    categories(@Query() query: Record<string, string>) {
        return this.analyticsService.getCategories(parseQuery(query));
    }

    @Get('analytics/products')
    @ApiOperation({ summary: 'Return product and category analysis' })
    @ApiAnalyticsQueries()
    @ApiBadRequestResponse({ description: 'Analytical filters are invalid.' })
    analyticsProducts(@Query() query: Record<string, string>) {
        return this.analyticsService.getCategories(parseQuery(query));
    }

    @Get('reviews')
    @ApiOperation({ summary: 'Return review analysis' })
    @ApiAnalyticsQueries()
    @ApiOkResponse({ description: 'Order-level review KPIs and score distribution' })
    @ApiBadRequestResponse({ description: 'Analytical filters are invalid.' })
    @ApiNotFoundResponse({ description: 'No analytical dataset is loaded.' })
    reviews(@Query() query: Record<string, string>) {
        return this.analyticsService.getReviews(parseQuery(query));
    }

    @Get('exceptions')
    @ApiOperation({ summary: 'Return data-quality exception counts' })
    @ApiNotFoundResponse({ description: 'No analytical dataset is loaded.' })
    exceptions() {
        return this.analyticsService.getExceptions();
    }

    @Get('exceptions/records')
    @ApiOperation({ summary: 'Return paginated data-quality exception records' })
    @ApiAnalyticsQueries()
    @ApiOkResponse({ description: 'Exception records and the KPI exclusion that applies to them' })
    @ApiBadRequestResponse({ description: 'Exception filters are invalid.' })
    @ApiNotFoundResponse({ description: 'No analytical dataset is loaded.' })
    exceptionRecords(@Query() query: Record<string, string>) {
        return this.analyticsService.getExceptionRecords(parseExceptionQuery(query));
    }

    @Get('reports/:reportKey')
    @ApiOperation({ summary: 'Return a named decision-support report' })
    @ApiAnalyticsQueries()
    @ApiOkResponse({ description: 'Named decision-support report' })
    @ApiBadRequestResponse({ description: 'Unknown report key or invalid filters.' })
    @ApiNotFoundResponse({ description: 'No analytical dataset is loaded.' })
    report(@Param('reportKey') reportKey: string, @Query() query: Record<string, string>) {
        const parsedKey = reportKeySchema.safeParse(reportKey);
        if (!parsedKey.success) {
            throw new BadRequestException('Unknown report key.');
        }
        return this.analyticsService.getReport(parsedKey.data, parseQuery(query));
    }
}

function parseQuery(query: Record<string, string>): AnalyticsQuery {
    const parsed = analyticsQuerySchema.safeParse(query);
    if (!parsed.success) {
        throw new BadRequestException(
            parsed.error.issues[0]?.message ?? 'Analytical filters are invalid.',
        );
    }
    return parsed.data;
}

function parseExceptionQuery(query: Record<string, string>): ExceptionRecordsQuery {
    const parsed = exceptionRecordsQuerySchema.safeParse(query);
    if (!parsed.success) {
        throw new BadRequestException(
            parsed.error.issues[0]?.message ?? 'Exception filters are invalid.',
        );
    }
    return parsed.data;
}
