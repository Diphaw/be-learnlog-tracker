import type { FilterQuery } from '@mikro-orm/core';
import { EntityManager } from '@mikro-orm/postgresql';
import { Injectable } from '@nestjs/common';
import { EntityNotFoundException } from '../../common/exceptions/domain.exception.js';
import type { PaginatedResult } from '../../common/interfaces/api-response.interface.js';
import { createPaginatedResult } from '../../common/schemas/pagination.schema.js';
import { TagsService } from '../tags/tags.service.js';
import { User } from '../users/entities/user.entity.js';
import { Note } from './entities/note.entity.js';
import {
  toNoteDto,
  type CreateNoteInput,
  type ListNotesQuery,
  type NoteDto,
  type ToggleNotePinInput,
  type UpdateNoteInput,
} from './schemas/note.schema.js';

@Injectable()
export class NotesService {
  constructor(
    private readonly em: EntityManager,
    private readonly tagsService: TagsService,
  ) {}

  async listByUser(userId: string, query: ListNotesQuery): Promise<PaginatedResult<NoteDto>> {
    const where: FilterQuery<Note> = {
      user: userId,
    };

    if (query.status !== undefined) {
      where.status = query.status;
    }

    if (query.isPinned !== undefined) {
      where.isPinned = query.isPinned;
    }

    if (query.search && query.search.length > 0) {
      const pattern = `%${query.search}%`;
      where.$or = [
        { title: { $ilike: pattern } },
        { content: { $ilike: pattern } },
        { summary: { $ilike: pattern } },
      ];
    }

    if (query.tags.length > 0) {
      where.tags = { slug: { $in: query.tags } };
    }

    const offset = (query.page - 1) * query.limit;
    const [notes, totalItems] = await this.em.findAndCount(Note, where, {
      populate: ['tags'],
      orderBy: [{ isPinned: 'desc' }, { updatedAt: query.sortOrder }],
      limit: query.limit,
      offset,
    });

    return createPaginatedResult(notes.map(toNoteDto), totalItems, query);
  }

  async findOne(userId: string, noteId: string): Promise<NoteDto> {
    const note = await this.findOwnedNoteOrFail(userId, noteId);
    return toNoteDto(note);
  }

  async create(userId: string, input: CreateNoteInput): Promise<NoteDto> {
    const resolvedTags =
      input.tags.length > 0 ? await this.tagsService.findOrCreateByNames(userId, input.tags) : [];

    const note = this.em.create(Note, {
      user: this.em.getReference(User, userId),
      title: input.title,
      content: input.content,
      summary: input.summary ?? null,
      sourceUrl: input.sourceUrl ?? null,
      isPinned: input.isPinned,
      status: input.status,
    });

    if (resolvedTags.length > 0) {
      note.tags.set(resolvedTags);
    }

    await this.em.persist(note).flush();
    return toNoteDto(note);
  }

  async update(userId: string, noteId: string, input: UpdateNoteInput): Promise<NoteDto> {
    const note = await this.findOwnedNoteOrFail(userId, noteId);

    if (input.title !== undefined) {
      note.title = input.title;
    }
    if (input.content !== undefined) {
      note.content = input.content;
    }
    if (input.summary !== undefined) {
      note.summary = input.summary;
    }
    if (input.sourceUrl !== undefined) {
      note.sourceUrl = input.sourceUrl;
    }
    if (input.isPinned !== undefined) {
      note.isPinned = input.isPinned;
    }
    if (input.status !== undefined) {
      note.status = input.status;
    }
    if (input.tags !== undefined) {
      const resolvedTags = await this.tagsService.findOrCreateByNames(userId, input.tags);
      note.tags.set(resolvedTags);
    }

    await this.em.flush();
    return toNoteDto(note);
  }

  async togglePin(userId: string, noteId: string, input: ToggleNotePinInput): Promise<NoteDto> {
    const note = await this.findOwnedNoteOrFail(userId, noteId);
    note.isPinned = input.isPinned ?? !note.isPinned;
    await this.em.flush();
    return toNoteDto(note);
  }

  async remove(userId: string, noteId: string): Promise<void> {
    const note = await this.findOwnedNoteOrFail(userId, noteId);
    note.softDelete();
    await this.em.flush();
  }

  private async findOwnedNoteOrFail(userId: string, noteId: string): Promise<Note> {
    const note = await this.em.findOne(Note, { id: noteId, user: userId }, { populate: ['tags'] });
    if (!note) {
      throw new EntityNotFoundException('Note', noteId);
    }

    return note;
  }
}
