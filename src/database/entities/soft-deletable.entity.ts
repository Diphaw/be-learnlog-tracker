import type { Opt } from '@mikro-orm/core';
import { Entity, Filter, Property } from '@mikro-orm/decorators/legacy';
import { BaseEntity } from './base.entity.js';

@Entity({ abstract: true })
@Filter({
  name: 'notDeleted',
  cond: { deletedAt: null },
  default: true,
})
export abstract class SoftDeletableEntity extends BaseEntity {
  @Property({ type: 'timestamptz', nullable: true, default: null })
  deletedAt: Opt<Date> | null = null;

  softDelete(): void {
    this.deletedAt = new Date();
  }

  restore(): void {
    this.deletedAt = null;
  }

  isDeleted(): boolean {
    return this.deletedAt !== null;
  }
}
