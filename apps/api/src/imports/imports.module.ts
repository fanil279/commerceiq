import { Module } from '@nestjs/common';
import { CsvParserService } from './csv/csv-parser.service';
import { ImportsController } from './imports.controller';
import { ImportsService } from './imports.service';
import { ImportPersistenceService } from './persistence/import-persistence.service';
import { ImportValidationService } from './validation/import-validation.service';

@Module({
    controllers: [ImportsController],
    providers: [
        CsvParserService,
        ImportValidationService,
        ImportPersistenceService,
        ImportsService,
    ],
})
export class ImportsModule {}
