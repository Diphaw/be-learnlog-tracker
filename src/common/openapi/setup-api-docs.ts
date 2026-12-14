import type { INestApplication } from '@nestjs/common';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { apiReference } from '@scalar/nestjs-api-reference';
import type { Request, Response } from 'express';
import helmet from 'helmet';

export const API_DOCS_PATH = '/docs' as const;
export const API_OPENAPI_JSON_PATH = '/docs/openapi.json' as const;
export const BEARER_AUTH_NAME = 'bearer' as const;

export interface SetupApiDocsOptions {
  title?: string;
  description?: string;
  version?: string;
}

const scalarCspMiddleware = helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      scriptSrc: ["'self'", "'unsafe-inline'", "'unsafe-eval'", 'https://cdn.jsdelivr.net'],
      styleSrc: [
        "'self'",
        "'unsafe-inline'",
        'https://cdn.jsdelivr.net',
        'https://fonts.googleapis.com',
      ],
      fontSrc: ["'self'", 'data:', 'https://cdn.jsdelivr.net', 'https://fonts.gstatic.com'],
      imgSrc: ["'self'", 'data:', 'https:'],
      connectSrc: ["'self'", 'https://cdn.jsdelivr.net'],
    },
  },
});

/**
 * Generates an OpenAPI 3 document from controllers + Standard Schema (Zod) definitions
 * and mounts both raw JSON (`/docs/openapi.json`) and Scalar UI (`/docs`).
 */
export function setupApiDocs(app: INestApplication, options: SetupApiDocsOptions = {}): void {
  const config = new DocumentBuilder()
    .setTitle(options.title ?? 'LearnLog Tracker API')
    .setDescription(
      options.description ?? 'REST API documentation for LearnLog Tracker (NestJS 12 + Zod)',
    )
    .setVersion(options.version ?? '1.0')
    .addBearerAuth(
      {
        type: 'http',
        scheme: 'bearer',
        bearerFormat: 'JWT',
        description: 'Paste your JWT access token',
      },
      BEARER_AUTH_NAME,
    )
    .build();

  const document = SwaggerModule.createDocument(app, config);

  app.use(API_OPENAPI_JSON_PATH, (_req: Request, res: Response) => {
    res.json(document);
  });

  app.use(
    API_DOCS_PATH,
    scalarCspMiddleware,
    apiReference({
      content: document,
      theme: 'default',
      layout: 'modern',
    }),
  );
}
