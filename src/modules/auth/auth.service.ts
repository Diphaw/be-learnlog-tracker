import { PasswordHasher, TokenService, type TokenPair } from '@nestjs/authentication';
import { HttpStatus, Injectable } from '@nestjs/common';
import { ERROR_CODES } from '../../common/constants/error-codes.constant.js';
import { DomainException } from '../../common/exceptions/domain.exception.js';
import { UsersService } from '../users/users.service.js';
import type { LoginInput, RegisterInput } from './schemas/auth.schema.js';

export interface AuthTokenResponse {
  access_token: string;
  refresh_token: string;
  token_type: 'bearer';
  expires_in: number;
}

function toAuthTokenResponse(tokens: TokenPair): AuthTokenResponse {
  return {
    access_token: tokens.accessToken,
    refresh_token: tokens.refreshToken,
    token_type: 'bearer',
    expires_in: tokens.expiresIn,
  };
}

@Injectable()
export class AuthService {
  constructor(
    private readonly usersService: UsersService,
    private readonly passwordHasher: PasswordHasher,
    private readonly tokenService: TokenService,
  ) {}

  async register(input: RegisterInput): Promise<AuthTokenResponse> {
    const passwordHash = await this.passwordHasher.hash(input.password);

    const user = await this.usersService.create({
      email: input.email,
      name: input.name,
      passwordHash,
    });

    const tokens = await this.tokenService.issue(user.id, {
      method: 'password',
    });

    return toAuthTokenResponse(tokens);
  }

  async login(input: LoginInput): Promise<AuthTokenResponse> {
    const user = await this.usersService.findByEmail(input.email);

    // Always run verify (even when user is null) to keep response timing constant.
    const isPasswordValid = await this.passwordHasher.verify(input.password, user?.passwordHash);

    if (!user || !isPasswordValid) {
      throw new DomainException({
        code: ERROR_CODES.UNAUTHORIZED,
        message: 'Invalid email or password',
        statusCode: HttpStatus.UNAUTHORIZED,
      });
    }

    if (this.passwordHasher.needsRehash(user.passwordHash)) {
      const upgradedHash = await this.passwordHasher.hash(input.password);
      await this.usersService.updatePasswordHash(user.id, upgradedHash);
    }

    const tokens = await this.tokenService.issue(user.id, {
      method: 'password',
    });

    return toAuthTokenResponse(tokens);
  }

  async refresh(refreshToken: string): Promise<AuthTokenResponse> {
    const tokens = await this.tokenService.refresh(refreshToken);
    return toAuthTokenResponse(tokens);
  }

  async logout(refreshToken: string): Promise<void> {
    await this.tokenService.revoke(refreshToken);
  }

  async logoutAll(userId: string): Promise<void> {
    await this.tokenService.revokeAll(userId);
  }
}
