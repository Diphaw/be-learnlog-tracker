import { randomUUID } from 'node:crypto';
import { MikroORM } from '@mikro-orm/core';
import { AuthenticationModule, PasswordHasher, TokenService } from '@nestjs/authentication';
import {
  HttpStatus,
  Injectable,
  type INestApplication,
  type MiddlewareConsumer,
  Module,
  type NestModule,
} from '@nestjs/common';
import { APP_FILTER, APP_INTERCEPTOR } from '@nestjs/core';
import { Test, type TestingModule } from '@nestjs/testing';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { configureApp } from '../src/app.setup.js';
import { ERROR_CODES } from '../src/common/constants/error-codes.constant.js';
import { HEADER_REQUEST_ID } from '../src/common/constants/headers.constant.js';
import {
  DomainException,
  EntityNotFoundException,
  ResourceConflictException,
} from '../src/common/exceptions/domain.exception.js';
import { GlobalExceptionFilter } from '../src/common/filters/global-exception.filter.js';
import { RequestContextInterceptor } from '../src/common/interceptors/request-context.interceptor.js';
import { TransformResponseInterceptor } from '../src/common/interceptors/transform-response.interceptor.js';
import { RequestIdMiddleware } from '../src/common/middleware/request-id.middleware.js';
import { AuthController } from '../src/modules/auth/auth.controller.js';
import { AuthService } from '../src/modules/auth/auth.service.js';
import { JwtAuthProvider } from '../src/modules/auth/providers/jwt-auth.provider.js';
import { HealthController } from '../src/modules/health/health.controller.js';
import { User } from '../src/modules/users/entities/user.entity.js';
import { UserRole } from '../src/modules/users/enums/user-role.enum.js';
import {
  toUserProfile,
  type ChangePasswordInput,
  type UpdateProfileInput,
  type UserProfile,
} from '../src/modules/users/schemas/user.schema.js';
import { UsersController } from '../src/modules/users/users.controller.js';
import { UsersService, type CreateUserInput } from '../src/modules/users/users.service.js';

@Injectable()
class InMemoryUsersService {
  private readonly users = new Map<string, User>();

  constructor(
    private readonly passwordHasher: PasswordHasher,
    private readonly tokenService: TokenService,
  ) {}

  normalizeEmail(email: string): string {
    return email.trim().toLowerCase();
  }

  async findById(id: string): Promise<User | null> {
    const user = this.users.get(id);
    if (!user || user.isDeleted()) {
      return null;
    }
    return user;
  }

  async findByEmail(email: string): Promise<User | null> {
    const normalized = this.normalizeEmail(email);
    for (const user of this.users.values()) {
      if (user.email === normalized && !user.isDeleted()) {
        return user;
      }
    }
    return null;
  }

  async create(input: CreateUserInput): Promise<User> {
    const email = this.normalizeEmail(input.email);
    for (const existing of this.users.values()) {
      if (existing.email === email) {
        throw new ResourceConflictException('Email is already registered');
      }
    }

    const user = new User();
    user.id = randomUUID();
    user.email = email;
    user.name = input.name.trim();
    user.passwordHash = input.passwordHash;
    user.role = input.role ?? UserRole.USER;
    this.users.set(user.id, user);
    return user;
  }

  async updatePasswordHash(userId: string, passwordHash: string): Promise<void> {
    const user = await this.findById(userId);
    if (user) {
      user.passwordHash = passwordHash;
    }
  }

  async getProfile(userId: string): Promise<UserProfile> {
    const user = await this.findById(userId);
    if (!user) {
      throw new EntityNotFoundException('User', userId);
    }
    return toUserProfile(user);
  }

  async updateProfile(userId: string, input: UpdateProfileInput): Promise<UserProfile> {
    const user = await this.findById(userId);
    if (!user) {
      throw new EntityNotFoundException('User', userId);
    }

    if (input.name !== undefined) {
      user.name = input.name;
    }
    if (input.avatarUrl !== undefined) {
      user.avatarUrl = input.avatarUrl;
    }
    if (input.timezone !== undefined) {
      user.timezone = input.timezone;
    }
    user.updatedAt = new Date();
    return toUserProfile(user);
  }

  async changePassword(userId: string, input: ChangePasswordInput): Promise<void> {
    const user = await this.findById(userId);
    if (!user) {
      throw new EntityNotFoundException('User', userId);
    }

    const valid = await this.passwordHasher.verify(input.currentPassword, user.passwordHash);
    if (!valid) {
      throw new DomainException({
        code: ERROR_CODES.BAD_REQUEST,
        message: 'Current password is incorrect',
        statusCode: HttpStatus.BAD_REQUEST,
      });
    }

    user.passwordHash = await this.passwordHasher.hash(input.newPassword);
    await this.tokenService.revokeAll(user.id);
  }

  async deleteAccount(userId: string): Promise<void> {
    const user = await this.findById(userId);
    if (!user) {
      throw new EntityNotFoundException('User', userId);
    }

    user.softDelete();
    await this.tokenService.revokeAll(user.id);
  }
}

@Module({
  imports: [
    AuthenticationModule.forRoot({
      isGlobal: true,
      globalGuard: true,
      allowInMemoryStorage: true,
      password: { logN: 10 },
      accessToken: {
        key: 'e2e-test-jwt-secret-key-with-at-least-32-characters!',
        issuer: 'be-learnlog-tracker',
        audience: 'fe-learnlog-tracker',
        ttl: '15m',
      },
      refreshToken: {
        ttl: '30d',
        absoluteTtl: '90d',
      },
    }),
  ],
  controllers: [HealthController, AuthController, UsersController],
  providers: [
    {
      provide: MikroORM,
      useValue: { isConnected: async () => Promise.resolve(true) },
    },
    {
      provide: UsersService,
      useClass: InMemoryUsersService,
    },
    AuthService,
    JwtAuthProvider,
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
class AppPipelineTestModule implements NestModule {
  configure(consumer: MiddlewareConsumer): void {
    consumer.apply(RequestIdMiddleware).forRoutes('*');
  }
}

describe('HTTP, Auth & Users Pipeline (e2e)', () => {
  let app: INestApplication<App>;
  let ormMock: { isConnected: ReturnType<typeof vi.fn> };

  beforeEach(async () => {
    ormMock = {
      isConnected: vi.fn().mockResolvedValue(true),
    };

    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppPipelineTestModule],
    })
      .overrideProvider(MikroORM)
      .useValue(ormMock)
      .compile();

    app = moduleFixture.createNestApplication();
    configureApp(app, {
      apiPrefix: 'api',
      corsOrigins: ['http://localhost:3000'],
      appName: 'be-learnlog-tracker',
      docsEnabled: true,
      enableShutdownHooks: false,
    });

    await app.init();
  });

  afterEach(async () => {
    if (app) {
      await app.close();
    }
  });

  it('allows public health endpoints and reports DB readiness', async () => {
    const healthRes = await request(app.getHttpServer())
      .get('/api/v1/health')
      .set(HEADER_REQUEST_ID, 'trace-abc-123')
      .expect(200);

    expect(healthRes.headers[HEADER_REQUEST_ID]).toBe('trace-abc-123');
    expect(healthRes.body).toEqual({
      statusCode: 200,
      code: 'HEALTH_OK',
      message: 'Service Healthy',
      data: {
        status: 'ok',
        uptimeSeconds: expect.any(Number),
      },
    });

    await request(app.getHttpServer()).get('/api/v1/health/ready').expect(200);

    ormMock.isConnected.mockResolvedValue(false);
    await request(app.getHttpServer())
      .get('/api/v1/health/ready')
      .expect(503)
      .expect((res) => {
        expect(res.body.statusCode).toBe(503);
        expect(res.body.code).toBe(ERROR_CODES.DATABASE_ERROR);
      });
  });

  it('rejects unauthenticated access to protected endpoints with 401', async () => {
    await request(app.getHttpServer()).get('/api/v1/auth/me').expect(401);
    await request(app.getHttpServer()).get('/api/v1/users/me').expect(401);
  });

  it('validates register payloads via Zod + StandardSchemaValidationPipe', async () => {
    await request(app.getHttpServer())
      .post('/api/v1/auth/register')
      .send({ name: 'A', email: 'not-an-email', password: 'short' })
      .expect(400)
      .expect((res) => {
        expect(res.body.statusCode).toBe(400);
        expect(res.body.code).toBe(ERROR_CODES.VALIDATION_ERROR);
        expect(res.body.errors).toEqual(
          expect.arrayContaining([
            expect.objectContaining({ field: 'name' }),
            expect.objectContaining({ field: 'email' }),
            expect.objectContaining({ field: 'password' }),
          ]),
        );
      });
  });

  it('executes full auth & user lifecycle with rotating refresh tokens and reuse detection', async () => {
    // 1. Register
    const registerRes = await request(app.getHttpServer())
      .post('/api/v1/auth/register')
      .send({
        name: '  Alice Developer  ',
        email: 'ALICE@Example.com',
        password: 'password123',
      })
      .expect(201);

    expect(registerRes.body).toEqual({
      statusCode: 201,
      code: 'AUTH_REGISTERED',
      message: 'Register Success',
      data: {
        access_token: expect.any(String),
        refresh_token: expect.any(String),
        token_type: 'bearer',
        expires_in: 900,
      },
    });

    const firstAccessToken: string = registerRes.body.data.access_token;
    const firstRefreshToken: string = registerRes.body.data.refresh_token;

    // Duplicate email -> 409 CONFLICT
    await request(app.getHttpServer())
      .post('/api/v1/auth/register')
      .send({
        name: 'Alice Duplicate',
        email: 'alice@example.com',
        password: 'password123',
      })
      .expect(409)
      .expect((res) => {
        expect(res.body.statusCode).toBe(409);
        expect(res.body.code).toBe(ERROR_CODES.CONFLICT);
      });

    // 2. Get current user via Bearer token
    await request(app.getHttpServer())
      .get('/api/v1/auth/me')
      .set('Authorization', `Bearer ${firstAccessToken}`)
      .expect(200)
      .expect((res) => {
        expect(res.body.code).toBe('AUTH_ME');
        expect(res.body.data).toEqual(
          expect.objectContaining({
            name: 'Alice Developer',
            email: 'alice@example.com',
            role: UserRole.USER,
          }),
        );
        expect(res.body.data.passwordHash).toBeUndefined();
      });

    // 3. Update profile via /users/me (including timezone)
    await request(app.getHttpServer())
      .patch('/api/v1/users/me')
      .set('Authorization', `Bearer ${firstAccessToken}`)
      .send({
        name: 'Alice Senior',
        avatarUrl: 'https://cdn.example.com/alice.png',
        timezone: 'Asia/Singapore',
      })
      .expect(200)
      .expect((res) => {
        expect(res.body.code).toBe('USER_PROFILE_UPDATED');
        expect(res.body.data.name).toBe('Alice Senior');
        expect(res.body.data.avatarUrl).toBe('https://cdn.example.com/alice.png');
        expect(res.body.data.timezone).toBe('Asia/Singapore');
      });

    // 4. Refresh token rotation
    const refreshRes = await request(app.getHttpServer())
      .post('/api/v1/auth/refresh')
      .send({ refreshToken: firstRefreshToken })
      .expect(200);

    const rotatedRefreshToken: string = refreshRes.body.data.refresh_token;
    expect(refreshRes.body.code).toBe('AUTH_TOKEN_REFRESHED');
    expect(rotatedRefreshToken).not.toBe(firstRefreshToken);

    // 5. Reusing an already-rotated token revokes the entire family (401)
    await request(app.getHttpServer())
      .post('/api/v1/auth/refresh')
      .send({ refreshToken: firstRefreshToken })
      .expect(401);

    await request(app.getHttpServer())
      .post('/api/v1/auth/refresh')
      .send({ refreshToken: rotatedRefreshToken })
      .expect(401);

    // 6. Login again + change password
    const loginRes = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ email: 'alice@example.com', password: 'password123' })
      .expect(200);

    expect(loginRes.body.code).toBe('AUTH_VALID');
    expect(loginRes.body.message).toBe('Login Success');
    const freshAccessToken: string = loginRes.body.data.access_token;
    const freshRefreshToken: string = loginRes.body.data.refresh_token;

    await request(app.getHttpServer())
      .patch('/api/v1/users/me/password')
      .set('Authorization', `Bearer ${freshAccessToken}`)
      .send({ currentPassword: 'password123', newPassword: 'new-password-456' })
      .expect(200)
      .expect((res) => {
        expect(res.body).toEqual({
          statusCode: 200,
          code: 'USER_PASSWORD_UPDATED',
          message: 'Password Updated',
        });
      });

    // Refresh token issued before password change is now revoked
    await request(app.getHttpServer())
      .post('/api/v1/auth/refresh')
      .send({ refreshToken: freshRefreshToken })
      .expect(401);

    // Login with new password succeeds
    const reLoginRes = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ email: 'alice@example.com', password: 'new-password-456' })
      .expect(200);

    const newAccessToken: string = reLoginRes.body.data.access_token;
    const newRefreshToken: string = reLoginRes.body.data.refresh_token;

    // 7. Logout revokes token family
    await request(app.getHttpServer())
      .post('/api/v1/auth/logout')
      .send({ refreshToken: newRefreshToken })
      .expect(200)
      .expect((res) => {
        expect(res.body).toEqual({
          statusCode: 200,
          code: 'AUTH_LOGGED_OUT',
          message: 'Logout Success',
        });
      });

    await request(app.getHttpServer())
      .post('/api/v1/auth/refresh')
      .send({ refreshToken: newRefreshToken })
      .expect(401);

    // 8. Soft-delete account immediately invalidates Bearer JWT validation
    await request(app.getHttpServer())
      .delete('/api/v1/users/me')
      .set('Authorization', `Bearer ${newAccessToken}`)
      .expect(200)
      .expect((res) => {
        expect(res.body).toEqual({
          statusCode: 200,
          code: 'USER_ACCOUNT_DELETED',
          message: 'Account Deleted',
        });
      });

    await request(app.getHttpServer())
      .get('/api/v1/users/me')
      .set('Authorization', `Bearer ${newAccessToken}`)
      .expect(401);
  });

  it('serves Scalar API docs at /docs and OpenAPI JSON with Zod schemas at /docs/openapi.json', async () => {
    const docsRes = await request(app.getHttpServer()).get('/docs').expect(200);
    expect(docsRes.headers['content-type']).toContain('text/html');
    expect(docsRes.headers['content-security-policy']).toContain('https://cdn.jsdelivr.net');

    const healthRes = await request(app.getHttpServer()).get('/api/v1/health').expect(200);
    expect(healthRes.headers['content-security-policy']).not.toContain('https://cdn.jsdelivr.net');

    const specRes = await request(app.getHttpServer()).get('/docs/openapi.json').expect(200);
    expect(specRes.body.openapi).toMatch(/^3\./);
    expect(specRes.body.paths['/api/v1/auth/register']?.post?.requestBody).toBeDefined();
    expect(specRes.body.paths['/api/v1/users/me']?.get).toBeDefined();
    expect(specRes.body.paths['/api/v1/health']?.get).toBeDefined();
  });

  it('returns consistent 404 envelope with requestId header for unknown routes', async () => {
    const response = await request(app.getHttpServer()).get('/api/v1/does-not-exist').expect(404);

    expect(response.headers[HEADER_REQUEST_ID]).toBeDefined();
    expect(response.body).toEqual({
      statusCode: 404,
      code: ERROR_CODES.NOT_FOUND,
      message: expect.any(String),
    });
  });
});
