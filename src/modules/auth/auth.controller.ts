import { CurrentUser, Public } from '@nestjs/authentication';
import { Body, Controller, Get, HttpCode, HttpStatus, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { ResponseMessage } from '../../common/decorators/response-message.decorator.js';
import { BEARER_AUTH_NAME } from '../../common/openapi/setup-api-docs.js';
import { AuthService, type AuthTokenResponse } from './auth.service.js';
import {
  loginSchema,
  logoutSchema,
  refreshTokenSchema,
  registerSchema,
  type LoginInput,
  type LogoutInput,
  type RefreshTokenInput,
  type RegisterInput,
} from './schemas/auth.schema.js';
import type { AuthUser } from './types/auth-user.type.js';

@ApiTags('Auth')
@Controller({ path: 'auth', version: '1' })
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Public()
  @Post('register')
  @ResponseMessage('AUTH_REGISTERED', 'Register Success')
  @ApiOperation({ summary: 'Register a new user account' })
  async register(
    @Body({ schema: registerSchema }) body: RegisterInput,
  ): Promise<AuthTokenResponse> {
    return this.authService.register(body);
  }

  @Public()
  @Post('login')
  @HttpCode(HttpStatus.OK)
  @ResponseMessage('AUTH_VALID', 'Login Success')
  @ApiOperation({ summary: 'Sign in with email and password' })
  async login(@Body({ schema: loginSchema }) body: LoginInput): Promise<AuthTokenResponse> {
    return this.authService.login(body);
  }

  @Public()
  @Post('refresh')
  @HttpCode(HttpStatus.OK)
  @ResponseMessage('AUTH_TOKEN_REFRESHED', 'Token Refreshed')
  @ApiOperation({ summary: 'Rotate refresh token and issue a new token pair' })
  async refresh(
    @Body({ schema: refreshTokenSchema }) body: RefreshTokenInput,
  ): Promise<AuthTokenResponse> {
    return this.authService.refresh(body.refreshToken);
  }

  @Public()
  @Post('logout')
  @HttpCode(HttpStatus.OK)
  @ResponseMessage('AUTH_LOGGED_OUT', 'Logout Success')
  @ApiOperation({ summary: 'Revoke current refresh token family' })
  async logout(@Body({ schema: logoutSchema }) body: LogoutInput): Promise<void> {
    await this.authService.logout(body.refreshToken);
  }

  @Post('logout-all')
  @HttpCode(HttpStatus.OK)
  @ApiBearerAuth(BEARER_AUTH_NAME)
  @ResponseMessage('AUTH_LOGGED_OUT_ALL', 'Logged Out From All Devices')
  @ApiOperation({ summary: 'Revoke all refresh tokens across all devices' })
  async logoutAll(@CurrentUser() currentUser: AuthUser): Promise<void> {
    await this.authService.logoutAll(currentUser.id);
  }

  @Get('me')
  @ApiBearerAuth(BEARER_AUTH_NAME)
  @ResponseMessage('AUTH_ME', 'Current User Fetched')
  @ApiOperation({ summary: 'Get the currently authenticated user' })
  getMe(@CurrentUser() currentUser: AuthUser): AuthUser {
    return currentUser;
  }
}
