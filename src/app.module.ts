import { AuthenticationModule } from '@nestjs/authentication';
import { Module, type MiddlewareConsumer, type NestModule } from '@nestjs/common';
import { APP_FILTER, APP_INTERCEPTOR } from '@nestjs/core';
import { GlobalExceptionFilter } from './common/filters/global-exception.filter.js';
import { RequestContextInterceptor } from './common/interceptors/request-context.interceptor.js';
import { TransformResponseInterceptor } from './common/interceptors/transform-response.interceptor.js';
import { RequestIdMiddleware } from './common/middleware/request-id.middleware.js';
import { authConfig, type AuthConfig } from './config/auth.config.js';
import { AppConfigModule } from './config/config.module.js';
import { DatabaseModule } from './database/database.module.js';
import { AuthModule } from './modules/auth/auth.module.js';
import { DashboardModule } from './modules/dashboard/dashboard.module.js';
import { HabitsModule } from './modules/habits/habits.module.js';
import { HealthModule } from './modules/health/health.module.js';
import { NotesModule } from './modules/notes/notes.module.js';
import { TagsModule } from './modules/tags/tags.module.js';
import { UsersModule } from './modules/users/users.module.js';

@Module({
  imports: [
    AppConfigModule,
    DatabaseModule,
    AuthenticationModule.forRootAsync({
      isGlobal: true,
      globalGuard: true,
      inject: [authConfig.KEY],
      useFactory: (config: AuthConfig) => ({
        accessToken: {
          key: config.jwtSecret,
          issuer: config.jwtIssuer,
          audience: config.jwtAudience,
          ttl: config.accessTokenTtl,
        },
        refreshToken: {
          ttl: config.refreshTokenTtl,
          absoluteTtl: config.refreshTokenAbsoluteTtl,
        },
      }),
    }),
    HealthModule,
    UsersModule,
    AuthModule,
    TagsModule,
    NotesModule,
    HabitsModule,
    DashboardModule,
  ],
  providers: [
    {
      provide: APP_FILTER,
      useClass: GlobalExceptionFilter,
    },
    {
      provide: APP_INTERCEPTOR,
      useClass: RequestContextInterceptor,
    },
    {
      provide: APP_INTERCEPTOR,
      useClass: TransformResponseInterceptor,
    },
  ],
})
export class AppModule implements NestModule {
  configure(consumer: MiddlewareConsumer): void {
    consumer.apply(RequestIdMiddleware).forRoutes('*');
  }
}
