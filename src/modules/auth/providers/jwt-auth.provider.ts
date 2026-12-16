import { AuthenticationRegistry, JwtBearerProvider, type JwtClaims } from '@nestjs/authentication';
import { Injectable } from '@nestjs/common';
import { toUserProfile } from '../../users/schemas/user.schema.js';
import { UsersService } from '../../users/users.service.js';
import type { AuthUser } from '../types/auth-user.type.js';

@Injectable()
export class JwtAuthProvider extends JwtBearerProvider<AuthUser> {
  constructor(
    private readonly usersService: UsersService,
    registry: AuthenticationRegistry,
  ) {
    super();
    registry.registerProvider(this);
  }

  protected async validate(claims: JwtClaims): Promise<AuthUser | null> {
    if (!claims.sub) {
      return null;
    }

    const user = await this.usersService.findById(claims.sub);
    return user ? toUserProfile(user) : null;
  }
}
