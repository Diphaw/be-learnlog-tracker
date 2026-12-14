import { z } from 'zod';
import { paginationQuerySchema } from '../../../common/schemas/pagination.schema.js';
import { slugifyTagName, toTagDto, type TagDto } from '../../tags/schemas/tag.schema.js';
import type { Note } from '../entities/note.entity.js';
import { NoteStatus } from '../enums/note-status.enum.js';

const noteStatusSchema = z.enum([NoteStatus.DRAFT, NoteStatus.PUBLISHED, NoteStatus.ARCHIVED]);

const booleanQuerySchema = z
  .enum(['true', 'false'])
  .transform((value) => value === 'true')
  .optional();

const tagsArraySchema = z
  .array(z.string().trim().min(1).max(50))
  .max(20, 'A note can have at most 20 tags');

export const createNoteSchema = z.object({
  title: z.string().trim().min(1, 'Title is required').max(255),
  content: z.string().min(1, 'Content is required'),
  summary: z.string().trim().max(500).nullable().optional(),
  sourceUrl: z.url('Source URL must be a valid URL').max(1000).nullable().optional(),
  isPinned: z.boolean().default(false),
  status: noteStatusSchema.default(NoteStatus.PUBLISHED),
  tags: tagsArraySchema.default([]),
});

export type CreateNoteInput = z.infer<typeof createNoteSchema>;

export const updateNoteSchema = z
  .object({
    title: z.string().trim().min(1).max(255).optional(),
    content: z.string().min(1).optional(),
    summary: z.string().trim().max(500).nullable().optional(),
    sourceUrl: z.url('Source URL must be a valid URL').max(1000).nullable().optional(),
    isPinned: z.boolean().optional(),
    status: noteStatusSchema.optional(),
    tags: tagsArraySchema.optional(),
  })
  .refine(
    (data) =>
      data.title !== undefined ||
      data.content !== undefined ||
      data.summary !== undefined ||
      data.sourceUrl !== undefined ||
      data.isPinned !== undefined ||
      data.status !== undefined ||
      data.tags !== undefined,
    { message: 'At least one field must be provided to update a note' },
  );

export type UpdateNoteInput = z.infer<typeof updateNoteSchema>;

export const toggleNotePinSchema = z.object({
  isPinned: z.boolean().optional(),
});

export type ToggleNotePinInput = z.infer<typeof toggleNotePinSchema>;

export const listNotesQuerySchema = paginationQuerySchema.extend({
  search: z.string().trim().max(200).optional(),
  status: noteStatusSchema.optional(),
  isPinned: booleanQuerySchema,
  tags: z
    .union([z.string(), z.array(z.string())])
    .optional()
    .transform((value) => {
      if (!value) {
        return [];
      }

      const raw = Array.isArray(value) ? value : value.split(',');
      return [...new Set(raw.map((item) => slugifyTagName(item)).filter((s) => s.length > 0))];
    }),
});

export type ListNotesQuery = z.infer<typeof listNotesQuerySchema>;

export interface NoteDto {
  id: string;
  title: string;
  content: string;
  summary: string | null;
  sourceUrl: string | null;
  isPinned: boolean;
  status: NoteStatus;
  tags: TagDto[];
  createdAt: Date;
  updatedAt: Date;
}

export function toNoteDto(note: Note): NoteDto {
  const tags = note.tags.isInitialized() ? note.tags.getItems().map(toTagDto) : [];

  return {
    id: note.id,
    title: note.title,
    content: note.content,
    summary: note.summary,
    sourceUrl: note.sourceUrl,
    isPinned: note.isPinned,
    status: note.status,
    tags,
    createdAt: note.createdAt,
    updatedAt: note.updatedAt,
  };
}
