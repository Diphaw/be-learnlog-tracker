import { Entity, PrimaryKey, Property } from '@mikro-orm/decorators/legacy';

@Entity({ tableName: 'revoked_refresh_token_families' })
export class RevokedRefreshTokenFamily {
  @PrimaryKey({ type: 'varchar', length: 64 })
  familyId: string;

  @Property({ type: 'timestamptz' })
  revokedAt: Date;
}
