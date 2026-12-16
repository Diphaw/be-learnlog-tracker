import type { Duration } from '@nestjs/authentication';
import { z } from 'zod';

const DEFAULT_DEV_JWT_SECRET = 'dev-only-jwt-secret-change-me-in-production-32bytes!';

const booleanFromEnv = z
  .enum(['true', 'false', '1', '0'])
  .transform((value) => value === 'true' || value === '1');

const durationPattern = /^\d+(ms|s|m|h|d|w)$/;

function isDurationString(value: string): value is Extract<Duration, string> {
  return durationPattern.test(value);
}

const durationFromEnv = z
  .string()
  .trim()
  .refine(isDurationString, 'Must be a valid duration string (e.g. 15m, 30d, 90d)');

export const envSchema = z
  .object({
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    APP_NAME: z.string().trim().min(1).default('be-learnlog-tracker'),
    PORT: z.coerce.number().int().min(1).max(65535).default(4000),
    API_PREFIX: z.string().trim().min(1).default('api'),
    CORS_ORIGINS: z
      .string()
      .default('http://localhost:3000,http://localhost:5173')
      .transform((value) =>
        value
          .split(',')
          .map((origin) => origin.trim())
          .filter((origin) => origin.length > 0),
      ),
    LOG_LEVEL: z.enum(['fatal', 'error', 'warn', 'log', 'debug', 'verbose']).default('debug'),
    DOCS_ENABLED: booleanFromEnv.optional(),

    DB_HOST: z.string().trim().min(1).default('localhost'),
    DB_PORT: z.coerce.number().int().min(1).max(65535).default(5432),
    DB_USER: z.string().trim().min(1).default('postgres'),
    DB_PASSWORD: z.string().default('postgres'),
    DB_NAME: z.string().trim().min(1).default('learnlog_tracker'),
    DB_SSL: booleanFromEnv.default(false),
    DB_DEBUG: booleanFromEnv.default(false),
    DB_POOL_MIN: z.coerce.number().int().min(0).default(2),
    DB_POOL_MAX: z.coerce.number().int().min(1).default(10),

    JWT_SECRET: z.string().min(32).default(DEFAULT_DEV_JWT_SECRET),
    JWT_ISSUER: z.string().trim().min(1).default('be-learnlog-tracker'),
    JWT_AUDIENCE: z.string().trim().min(1).default('fe-learnlog-tracker'),
    JWT_ACCESS_TTL: durationFromEnv.default('15m'),
    JWT_REFRESH_TTL: durationFromEnv.default('30d'),
    JWT_REFRESH_ABSOLUTE_TTL: durationFromEnv.default('90d'),
  })
  .superRefine((env, ctx) => {
    if (env.NODE_ENV === 'production' && env.JWT_SECRET === DEFAULT_DEV_JWT_SECRET) {
      ctx.addIssue({
        code: 'custom',
        path: ['JWT_SECRET'],
        message: 'JWT_SECRET must be explicitly set to a strong secret in production',
      });
    }
  });

export type EnvConfig = z.infer<typeof envSchema>;

export function validateEnv(rawEnv: Record<string, unknown>): EnvConfig {
  const parsed = envSchema.safeParse(rawEnv);

  if (!parsed.success) {
    const formattedIssues = parsed.error.issues
      .map((issue) => `  - ${issue.path.join('.') || 'root'}: ${issue.message}`)
      .join('\n');

    throw new Error(`Invalid environment variables:\n${formattedIssues}`);
  }

  return parsed.data;
}
