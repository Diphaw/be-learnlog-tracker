import { type INestApplication, VersioningType } from '@nestjs/common';
import helmet from 'helmet';
import { HEADER_REQUEST_ID } from './common/constants/headers.constant.js';
import { createValidationPipe } from './common/pipes/validation.pipe.js';
import type { AppConfig } from './config/app.config.js';

export interface ConfigureAppOptions {
  apiPrefix: string;
  corsOrigins: string[];
  enableShutdownHooks?: boolean;
}

/**
 * Applies all HTTP-layer security, versioning, CORS, and validation configuration.
 * Shared between `main.ts` and E2E tests to guarantee zero behavioral drift.
 */
export function configureApp(
  app: INestApplication,
  options: Pick<AppConfig, 'apiPrefix' | 'corsOrigins'> &
    Pick<ConfigureAppOptions, 'enableShutdownHooks'>,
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

  if (options.enableShutdownHooks ?? true) {
    app.enableShutdownHooks();
  }
}
