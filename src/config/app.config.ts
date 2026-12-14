import { registerAs } from '@nestjs/config';
import type { ConfigType } from '@nestjs/config';
import { validateEnv } from './env.schema.js';

export const appConfig = registerAs('app', () => {
  const env = validateEnv(process.env);

  return {
    nodeEnv: env.NODE_ENV,
    isProduction: env.NODE_ENV === 'production',
    isDevelopment: env.NODE_ENV === 'development',
    isTest: env.NODE_ENV === 'test',
    name: env.APP_NAME,
    port: env.PORT,
    apiPrefix: env.API_PREFIX,
    corsOrigins: env.CORS_ORIGINS,
    logLevel: env.LOG_LEVEL,
    docsEnabled: env.DOCS_ENABLED ?? env.NODE_ENV !== 'production',
  };
});

export type AppConfig = ConfigType<typeof appConfig>;
