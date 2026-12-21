import { NestFactory } from '@nestjs/core';
import { ConfigService } from '@nestjs/config';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { API_DOCS_PATH, APP_NAME } from '@commerceiq/shared';
import { AppModule } from './app.module';

async function bootstrap(): Promise<void> {
    const app = await NestFactory.create(AppModule);
    const configService = app.get(ConfigService);

    app.enableShutdownHooks();
    app.enableCors({
        origin: configService
            .getOrThrow<string>('CORS_ORIGIN')
            .split(',')
            .map((origin) => origin.trim())
            .filter(Boolean),
        methods: ['GET', 'POST', 'OPTIONS'],
        allowedHeaders: ['Content-Type', 'Accept'],
    });

    const swaggerConfig = new DocumentBuilder()
        .setTitle(`${APP_NAME} API`)
        .setDescription(
            'REST API for CommerceIQ operational intelligence and decision support. Import endpoints load the Olist CSV files into PostgreSQL. Analytical endpoints return grain-safe KPIs from the active dataset.',
        )
        .setVersion('0.1.0')
        .build();
    const document = SwaggerModule.createDocument(app, swaggerConfig);
    SwaggerModule.setup(API_DOCS_PATH, app, document);

    const port = configService.getOrThrow<number>('API_PORT');
    const host = configService.getOrThrow<string>('API_HOST');
    await app.listen(port, host);
}

void bootstrap();
