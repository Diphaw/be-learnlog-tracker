import { type INestApplication, VersioningType } from '@nestjs/common';
import helmet from 'helmet';
import { HEADER_REQUEST_ID } from './common/constants/headers.constant.js';
import { setupApiDocs } from './common/openapi/setup-api-docs.js';
import { createValidationPipe } from './common/pipes/validation.pipe.js';
import type { AppConfig } from './config/app.config.js';

export interface ConfigureAppOptions {
  apiPrefix: string;
  corsOrigins: string[];
  appName?: string;
  docsEnabled?: boolean;
  enableShutdownHooks?: boolean;
}

/**
 * Applies all HTTP-layer security, versioning, CORS, validation, and API docs configuration.
 * Shared between `main.ts` and E2E tests to guarantee zero behavioral drift.
 */
export function configureApp(
  app: INestApplication,
  options: Pick<AppConfig, 'apiPrefix' | 'corsOrigins'> &
    Pick<ConfigureAppOptions, 'appName' | 'docsEnabled' | 'enableShutdownHooks'>,
): void {
  app.use(helmet());

  app.enableCors({
    origin: options.corsOrigins,
    credentials: true,
    exposedHeaders: [HEADER_REQUEST_ID],
  });

  app.setGlobalPrefix(options.apiPrefix);

  app.enableVersioning({
    type: VersioningType.URI,
    defaultVersion: '1',
  });

  app.useGlobalPipes(createValidationPipe());

  if (options.docsEnabled) {
    setupApiDocs(app, {
      title: options.appName ? `${options.appName} API` : undefined,
    });
  }

  if (options.enableShutdownHooks ?? true) {
    app.enableShutdownHooks();
  }
}
