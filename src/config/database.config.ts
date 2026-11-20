import { registerAs } from '@nestjs/config';
import type { ConfigType } from '@nestjs/config';
import { validateEnv } from './env.schema.js';

export const databaseConfig = registerAs('database', () => {
  const env = validateEnv(process.env);

  return {
    host: env.DB_HOST,
    port: env.DB_PORT,
    user: env.DB_USER,
    password: env.DB_PASSWORD,
    dbName: env.DB_NAME,
    ssl: env.DB_SSL,
    debug: env.DB_DEBUG,
    pool: {
      min: env.DB_POOL_MIN,
      max: env.DB_POOL_MAX,
    },
  };
});

export type DatabaseConfig = ConfigType<typeof databaseConfig>;
