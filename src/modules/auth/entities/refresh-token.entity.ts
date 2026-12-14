import type { Opt } from '@mikro-orm/core';
import { Entity, Index, PrimaryKey, Property } from '@mikro-orm/decorators/legacy';

@Entity({ tableName: 'refresh_tokens' })
export class RefreshToken {
  @PrimaryKey({ type: 'varchar', length: 64 })
  id: string;

  @Index()
  @Property({ type: 'varchar', length: 64 })
  familyId: string;

  @Index()
  @Property({ type: 'uuid' })
  userId: string;

  @Property({ type: 'timestamptz' })
  createdAt: Date;

  @Property({ type: 'timestamptz' })
  expiresAt: Date;

  @Index()
  @Property({ type: 'timestamptz' })
  familyExpiresAt: Date;

  @Property({ type: 'timestamptz', nullable: true, default: null })
  usedAt: Opt<Date> | null = null;

  @Property({ type: 'jsonb', nullable: true, default: null })
  claims: Opt<Record<string, unknown>> | null = null;
}
