import { MikroORM } from '@mikro-orm/core';
import {
  Body,
  Controller,
  type INestApplication,
  type MiddlewareConsumer,
  Module,
  type NestModule,
  Post,
} from '@nestjs/common';
import { APP_FILTER, APP_INTERCEPTOR } from '@nestjs/core';
import { Test, type TestingModule } from '@nestjs/testing';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { z } from 'zod';
import { configureApp } from '../src/app.setup.js';
import { ERROR_CODES } from '../src/common/constants/error-codes.constant.js';
import { HEADER_REQUEST_ID } from '../src/common/constants/headers.constant.js';
import { GlobalExceptionFilter } from '../src/common/filters/global-exception.filter.js';
import { RequestContextInterceptor } from '../src/common/interceptors/request-context.interceptor.js';
import { TransformResponseInterceptor } from '../src/common/interceptors/transform-response.interceptor.js';
import { RequestIdMiddleware } from '../src/common/middleware/request-id.middleware.js';
import { HealthController } from '../src/modules/health/health.controller.js';

const testEchoSchema = z.object({
  title: z.string().trim().min(3),
  minutes: z.coerce.number().int().positive(),
});

type TestEchoBody = z.infer<typeof testEchoSchema>;

@Controller({ path: 'test-echo', version: '1' })
class TestEchoController {
  @Post()
  echo(@Body({ schema: testEchoSchema }) body: TestEchoBody): TestEchoBody {
    return body;
  }
}

@Module({
  controllers: [HealthController, TestEchoController],
  providers: [
    {
      provide: MikroORM,
      useValue: { isConnected: async () => Promise.resolve(true) },
    },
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
class HttpPipelineTestModule implements NestModule {
  configure(consumer: MiddlewareConsumer): void {
    consumer.apply(RequestIdMiddleware).forRoutes('*');
  }
}

describe('HTTP Foundation Pipeline (e2e)', () => {
  let app: INestApplication<App>;
  let ormMock: { isConnected: ReturnType<typeof vi.fn> };

  beforeEach(async () => {
    ormMock = {
      isConnected: vi.fn().mockResolvedValue(true),
    };

    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [HttpPipelineTestModule],
    })
      .overrideProvider(MikroORM)
      .useValue(ormMock)
      .compile();

    app = moduleFixture.createNestApplication();
    configureApp(app, {
      apiPrefix: 'api',
      corsOrigins: ['http://localhost:3000'],
      enableShutdownHooks: false,
    });

    await app.init();
  });

  afterEach(async () => {
    if (app) {
      await app.close();
    }
  });

  it('GET /api/v1/health wraps response in standard envelope with X-Request-Id', async () => {
    const response = await request(app.getHttpServer())
      .get('/api/v1/health')
      .set(HEADER_REQUEST_ID, 'trace-abc-123')
      .expect(200);

    expect(response.headers[HEADER_REQUEST_ID]).toBe('trace-abc-123');
    expect(response.body).toEqual({
      success: true,
      data: {
        status: 'ok',
        uptimeSeconds: expect.any(Number),
      },
      meta: {
        requestId: 'trace-abc-123',
        timestamp: expect.any(String),
      },
    });
  });

  it('GET /api/v1/health/ready returns 200 when DB is up and 503 when DB is down', async () => {
    await request(app.getHttpServer())
      .get('/api/v1/health/ready')
      .expect(200)
      .expect((res) => {
        expect(res.body.success).toBe(true);
        expect(res.body.data).toEqual({
          status: 'ready',
          checks: { database: 'up' },
        });
      });

    ormMock.isConnected.mockResolvedValue(false);

    await request(app.getHttpServer())
      .get('/api/v1/health/ready')
      .expect(503)
      .expect((res) => {
        expect(res.body.success).toBe(false);
        expect(res.body.error.code).toBe(ERROR_CODES.DATABASE_ERROR);
      });
  });

  it('validates and transforms payloads via Zod + StandardSchemaValidationPipe', async () => {
    await request(app.getHttpServer())
      .post('/api/v1/test-echo')
      .send({ title: '  NestJS 12  ', minutes: '45' })
      .expect(201)
      .expect((res) => {
        expect(res.body.success).toBe(true);
        expect(res.body.data).toEqual({
          title: 'NestJS 12',
          minutes: 45,
        });
      });

    await request(app.getHttpServer())
      .post('/api/v1/test-echo')
      .send({ title: 'ab', minutes: -5 })
      .expect(400)
      .expect((res) => {
        expect(res.body.success).toBe(false);
        expect(res.body.error.code).toBe(ERROR_CODES.VALIDATION_ERROR);
        expect(res.body.error.details).toEqual(
          expect.arrayContaining([
            expect.objectContaining({ field: 'title' }),
            expect.objectContaining({ field: 'minutes' }),
          ]),
        );
      });
  });

  it('returns consistent 404 envelope with requestId for unknown routes', async () => {
    const response = await request(app.getHttpServer()).get('/api/v1/does-not-exist').expect(404);

    expect(response.headers[HEADER_REQUEST_ID]).toBeDefined();
    expect(response.body).toEqual({
      success: false,
      error: {
        code: ERROR_CODES.NOT_FOUND,
        message: expect.any(String),
      },
      meta: {
        requestId: response.headers[HEADER_REQUEST_ID],
        timestamp: expect.any(String),
        path: '/api/v1/does-not-exist',
      },
    });
  });
});
