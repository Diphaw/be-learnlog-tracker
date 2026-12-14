import { registerAs } from '@nestjs/config';
import type { ConfigType } from '@nestjs/config';
import { validateEnv } from './env.schema.js';

export const authConfig = registerAs('auth', () => {
  const env = validateEnv(process.env);

  return {
    jwtSecret: env.JWT_SECRET,
    jwtIssuer: env.JWT_ISSUER,
    jwtAudience: env.JWT_AUDIENCE,
    accessTokenTtl: env.JWT_ACCESS_TTL,
    refreshTokenTtl: env.JWT_REFRESH_TTL,
    refreshTokenAbsoluteTtl: env.JWT_REFRESH_ABSOLUTE_TTL,
  };
});

export type AuthConfig = ConfigType<typeof authConfig>;
