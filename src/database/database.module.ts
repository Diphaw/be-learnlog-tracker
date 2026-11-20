import { MikroOrmModule } from '@mikro-orm/nestjs';
import { PostgreSqlDriver } from '@mikro-orm/postgresql';
import { Module } from '@nestjs/common';
import { databaseConfig, type DatabaseConfig } from '../config/database.config.js';
import { createMikroOrmOptions } from './mikro-orm.config.js';

@Module({
  imports: [
    MikroOrmModule.forRootAsync({
      driver: PostgreSqlDriver,
      inject: [databaseConfig.KEY],
      useFactory: (config: DatabaseConfig) => ({
        ...createMikroOrmOptions(config),
        autoLoadEntities: true,
        registerRequestContext: true,
      }),
    }),
  ],
  exports: [MikroOrmModule],
})
export class DatabaseModule {}
