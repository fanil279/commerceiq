import { BadRequestException, Controller, Get, Param, Query } from '@nestjs/common';
import { ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { analyticsQuerySchema, reportKeySchema } from '@commerceiq/shared';
import { AnalyticsService } from './analytics.service';

@ApiTags('analytics')
@Controller()
export class AnalyticsController {
    constructor(private readonly analyticsService: AnalyticsService) {}

    @Get('filters')
    @ApiOperation({ summary: 'Return analytical filter options for the loaded dataset' })
    filters() {
        return this.analyticsService.getFilterOptions();
    }

    @Get('dashboard')
    @ApiOperation({ summary: 'Return dashboard KPIs for the active filters' })
    @ApiOkResponse({ description: 'Dashboard KPIs, trends and exclusion counts' })
    dashboard(@Query() query: Record<string, string>) {
        return this.analyticsService.getDashboard(parseQuery(query));
    }

    @Get('orders')
    @ApiOperation({ summary: 'Return order analysis' })
    orders(@Query() query: Record<string, string>) {
        return this.analyticsService.getOrders(parseQuery(query));
    }

    @Get('delivery')
    @ApiOperation({ summary: 'Return delivery analysis' })
    delivery(@Query() query: Record<string, string>) {
        return this.analyticsService.getDelivery(parseQuery(query));
    }

    @Get('sellers')
    @ApiOperation({ summary: 'Return seller comparison' })
    sellers(@Query() query: Record<string, string>) {
        return this.analyticsService.getSellers(parseQuery(query));
    }

    @Get('categories')
    @ApiOperation({ summary: 'Return category analysis' })
    categories(@Query() query: Record<string, string>) {
        return this.analyticsService.getCategories(parseQuery(query));
    }

    @Get('reviews')
    @ApiOperation({ summary: 'Return review analysis' })
    reviews(@Query() query: Record<string, string>) {
        return this.analyticsService.getReviews(parseQuery(query));
    }

    @Get('exceptions')
    @ApiOperation({ summary: 'Return data-quality exception counts' })
    exceptions() {
        return this.analyticsService.getExceptions();
    }

    @Get('reports/:reportKey')
    @ApiOperation({ summary: 'Return a named decision-support report' })
    report(@Param('reportKey') reportKey: string, @Query() query: Record<string, string>) {
        const parsedKey = reportKeySchema.safeParse(reportKey);
        if (!parsedKey.success) {
            throw new BadRequestException('Unknown report key.');
        }
        return this.analyticsService.getReport(parsedKey.data, parseQuery(query));
    }
}

function parseQuery(query: Record<string, string>) {
    const parsed = analyticsQuerySchema.safeParse(query);
    if (!parsed.success) {
        throw new BadRequestException(parsed.error.issues[0]?.message ?? 'Analytical filters are invalid.');
    }
    return parsed.data;
}
