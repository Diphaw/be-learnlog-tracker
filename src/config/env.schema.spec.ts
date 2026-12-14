import { validateEnv } from './env.schema.js';

describe('validateEnv', () => {
  it('parses valid environment variables with sensible defaults', () => {
    const config = validateEnv({
      NODE_ENV: 'production',
      PORT: '8080',
      CORS_ORIGINS: 'https://app.example.com, https://admin.example.com',
      DB_SSL: 'true',
      DB_DEBUG: 'false',
      JWT_SECRET: 'production-super-strong-jwt-secret-at-least-32-chars',
      JWT_ACCESS_TTL: '10m',
      JWT_REFRESH_TTL: '14d',
    });

    expect(config.NODE_ENV).toBe('production');
    expect(config.PORT).toBe(8080);
    expect(config.CORS_ORIGINS).toEqual(['https://app.example.com', 'https://admin.example.com']);
    expect(config.DB_SSL).toBe(true);
    expect(config.DB_DEBUG).toBe(false);
    expect(config.JWT_ACCESS_TTL).toBe('10m');
    expect(config.JWT_REFRESH_TTL).toBe('14d');
  });

  it('rejects default JWT_SECRET in production', () => {
    expect(() =>
      validateEnv({
        NODE_ENV: 'production',
      }),
    ).toThrow(/JWT_SECRET/);
  });

  it('throws a clear aggregated error on invalid values', () => {
    expect(() =>
      validateEnv({
        NODE_ENV: 'staging',
        PORT: '99999',
        JWT_SECRET: 'too-short',
      }),
    ).toThrow(/Invalid environment variables/);
  });
});
