import type { UserProfile } from '../../users/schemas/user.schema.js';

export type AuthUser = UserProfile;

declare module '@nestjs/authentication' {
  interface AuthenticationTypes {
    user: AuthUser;
  }
}
