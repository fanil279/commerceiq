import {
    BadRequestException,
    Body,
    Controller,
    Get,
    Param,
    Post,
    Query,
    UploadedFiles,
    UseInterceptors,
} from '@nestjs/common';
import { FilesInterceptor } from '@nestjs/platform-express';
import { ApiBody, ApiConsumes, ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { importIssueQuerySchema, localImportRequestSchema } from '@commerceiq/shared';
import { ImportsService } from './imports.service';

@ApiTags('imports')
@Controller('imports')
export class ImportsController {
    constructor(private readonly importsService: ImportsService) {}

    @Post()
    @ApiOperation({ summary: 'Upload the nine Olist CSV files and start an import' })
    @ApiConsumes('multipart/form-data')
    @ApiBody({
        schema: {
            type: 'object',
            properties: {
                files: { type: 'array', items: { type: 'string', format: 'binary' } },
                confirmReplace: { type: 'boolean' },
            },
            required: ['files'],
        },
    })
    @UseInterceptors(
        FilesInterceptor('files', 9, {
            limits: { fileSize: 80 * 1024 * 1024 },
        }),
    )
    upload(
        @UploadedFiles()
        files: Array<{ originalname: string; mimetype: string; size: number; buffer: Buffer }>,
        @Body('confirmReplace') confirmReplace?: string,
    ) {
        return this.importsService.startUploadImport(files ?? [], confirmReplace === 'true');
    }

    @Post('local')
    @ApiOperation({ summary: 'Import the Olist files from the configured local directory' })
    startLocal(@Body() body: unknown) {
        const parsed = localImportRequestSchema.safeParse(body ?? {});
        if (!parsed.success) {
            throw new BadRequestException('confirmReplace must be a boolean when provided.');
        }
        return this.importsService.startLocalImport(parsed.data.confirmReplace);
    }

    @Get('latest')
    @ApiOperation({ summary: 'Return the latest import summary' })
    @ApiOkResponse({ description: 'Latest import summary' })
    latest() {
        return this.importsService.getLatestSummary();
    }

    @Get(':id')
    @ApiOperation({ summary: 'Return one import summary and a bounded issue sample' })
    getOne(@Param('id') id: string) {
        return this.importsService.getSummary(id);
    }

    @Get(':id/issues')
    @ApiOperation({ summary: 'Return stored import errors and warning samples' })
    getIssues(@Param('id') id: string, @Query() query: Record<string, string>) {
        const parsed = importIssueQuerySchema.safeParse(query);
        if (!parsed.success) {
            throw new BadRequestException('Issue query parameters are invalid.');
        }
        return this.importsService.getIssues(id, parsed.data);
    }
}
