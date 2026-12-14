import { Collection, type Opt } from '@mikro-orm/core';
import { Entity, Enum, Index, ManyToMany, ManyToOne, Property } from '@mikro-orm/decorators/legacy';
import { SoftDeletableEntity } from '../../../database/entities/soft-deletable.entity.js';
import { Tag } from '../../tags/entities/tag.entity.js';
import { User } from '../../users/entities/user.entity.js';
import { NoteStatus } from '../enums/note-status.enum.js';

@Entity({ tableName: 'notes' })
@Index({ properties: ['user', 'status', 'isPinned'] })
@Index({ properties: ['user', 'createdAt'] })
export class Note extends SoftDeletableEntity {
  @ManyToOne(() => User, { deleteRule: 'cascade' })
  user: User;

  @Property({ type: 'varchar', length: 255 })
  title: string;

  @Property({ type: 'text' })
  content: string;

  @Property({ type: 'varchar', length: 500, nullable: true, default: null })
  summary: Opt<string> | null = null;

  @Property({ type: 'varchar', length: 1000, nullable: true, default: null })
  sourceUrl: Opt<string> | null = null;

  @Property({ type: 'boolean', default: false })
  isPinned: Opt<boolean> = false;

  @Enum({ items: () => NoteStatus, default: NoteStatus.PUBLISHED })
  status: Opt<NoteStatus> = NoteStatus.PUBLISHED;

  @ManyToMany(() => Tag, undefined, {
    owner: true,
    pivotTable: 'note_tags',
    joinColumn: 'note_id',
    inverseJoinColumn: 'tag_id',
  })
  tags = new Collection<Tag>(this);
}
