import { z } from 'zod';
import { DEFAULT_TAG_COLOR, type Tag } from '../entities/tag.entity.js';

const hexColorPattern = /^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/;

export function slugifyTagName(name: string): string {
  return name
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9\s_-]/g, '')
    .replace(/[\s_-]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

export const createTagSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, 'Tag name is required')
    .max(50, 'Tag name must be at most 50 characters')
    .refine((val) => slugifyTagName(val).length > 0, 'Tag name must contain letters or numbers'),
  color: z
    .string()
    .trim()
    .regex(hexColorPattern, 'Color must be a valid hex code (e.g. #6366f1)')
    .default(DEFAULT_TAG_COLOR),
});

export type CreateTagInput = z.infer<typeof createTagSchema>;

export const updateTagSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(1)
      .max(50)
      .refine((val) => slugifyTagName(val).length > 0, 'Tag name must contain letters or numbers')
      .optional(),
    color: z
      .string()
      .trim()
      .regex(hexColorPattern, 'Color must be a valid hex code (e.g. #6366f1)')
      .optional(),
  })
  .refine((data) => data.name !== undefined || data.color !== undefined, {
    message: 'At least one field (name or color) must be provided',
  });

export type UpdateTagInput = z.infer<typeof updateTagSchema>;

export const listTagsQuerySchema = z.object({
  search: z.string().trim().max(50).optional(),
});

export type ListTagsQuery = z.infer<typeof listTagsQuerySchema>;

export interface TagDto {
  id: string;
  name: string;
  slug: string;
  color: string;
  createdAt: Date;
  updatedAt: Date;
}

export function toTagDto(tag: Tag): TagDto {
  return {
    id: tag.id,
    name: tag.name,
    slug: tag.slug,
    color: tag.color,
    createdAt: tag.createdAt,
    updatedAt: tag.updatedAt,
  };
}
