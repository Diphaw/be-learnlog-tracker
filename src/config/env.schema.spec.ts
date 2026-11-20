import { validateEnv } from './env.schema.js';

describe('validateEnv', () => {
  it('parses valid environment variables with sensible defaults', () => {
    const config = validateEnv({
      NODE_ENV: 'production',
      PORT: '8080',
      CORS_ORIGINS: 'https://app.example.com, https://admin.example.com',
      DB_SSL: 'true',
      DB_DEBUG: 'false',
    });

    expect(config.NODE_ENV).toBe('production');
    expect(config.PORT).toBe(8080);
    expect(config.CORS_ORIGINS).toEqual(['https://app.example.com', 'https://admin.example.com']);
    expect(config.DB_SSL).toBe(true);
    expect(config.DB_DEBUG).toBe(false);
  });

  it('throws a clear aggregated error on invalid values', () => {
    expect(() =>
      validateEnv({
        NODE_ENV: 'staging',
        PORT: '99999',
      }),
    ).toThrow(/Invalid environment variables/);
  });
});
