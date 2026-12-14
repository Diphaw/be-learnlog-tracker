import { MikroOrmModule } from '@mikro-orm/nestjs';
import { Module } from '@nestjs/common';
import { UsersModule } from '../users/users.module.js';
import { AuthController } from './auth.controller.js';
import { AuthService } from './auth.service.js';
import { RefreshToken } from './entities/refresh-token.entity.js';
import { RevokedRefreshTokenFamily } from './entities/revoked-refresh-token-family.entity.js';
import { JwtAuthProvider } from './providers/jwt-auth.provider.js';
import { MikroOrmRefreshTokenStore } from './stores/mikro-orm-refresh-token.store.js';

@Module({
  imports: [MikroOrmModule.forFeature([RefreshToken, RevokedRefreshTokenFamily]), UsersModule],
  controllers: [AuthController],
  providers: [AuthService, JwtAuthProvider, MikroOrmRefreshTokenStore],
  exports: [AuthService],
})
export class AuthModule {}
