import path from 'node:path';
import { ReflectMetadataProvider } from '@mikro-orm/decorators/legacy';
import { Migrator, TSMigrationGenerator } from '@mikro-orm/migrations';
import { defineConfig, PostgreSqlDriver, type Options } from '@mikro-orm/postgresql';
import { SeedManager } from '@mikro-orm/seeder';
import type { DatabaseConfig } from '../config/database.config.js';
import { validateEnv } from '../config/env.schema.js';

const projectRoot = path.resolve(import.meta.dirname, '../..');

export function createMikroOrmOptions(config: DatabaseConfig): Options {
  return defineConfig({
    driver: PostgreSqlDriver,
    metadataProvider: ReflectMetadataProvider,
    host: config.host,
    port: config.port,
    user: config.user,
    password: config.password,
    dbName: config.dbName,
    debug: config.debug,
    pool: {
      min: config.pool.min,
      max: config.pool.max,
    },
    ...(config.ssl
      ? {
          driverOptions: {
            connection: {
              ssl: {
                rejectUnauthorized: false,
              },
            },
          },
        }
      : {}),
    entities: [path.join(projectRoot, 'dist/**/*.entity.js')],
    entitiesTs: [path.join(projectRoot, 'src/**/*.entity.ts')],
    discovery: {
      warnWhenNoEntities: false,
    },
    extensions: [Migrator, SeedManager],
    migrations: {
      tableName: 'mikro_orm_migrations',
      path: path.join(projectRoot, 'dist/database/migrations'),
      pathTs: path.join(projectRoot, 'src/database/migrations'),
      glob: '!(*.d|*.spec).{js,ts}',
      transactional: true,
      allOrNothing: true,
      safe: false,
      snapshot: true,
      emit: 'ts',
      generator: TSMigrationGenerator,
    },
    seeder: {
      path: path.join(projectRoot, 'dist/database/seeders'),
      pathTs: path.join(projectRoot, 'src/database/seeders'),
      defaultSeeder: 'DatabaseSeeder',
      glob: '*.seeder.{js,ts}',
      emit: 'ts',
    },
  });
}

function loadCliEnv(): DatabaseConfig {
  try {
    process.loadEnvFile(path.join(projectRoot, '.env'));
  } catch {
    // `.env` is optional when environment variables are supplied externally.
  }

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
}

export default createMikroOrmOptions(loadCliEnv());
