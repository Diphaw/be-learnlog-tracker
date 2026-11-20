import { z } from 'zod';
import type { PaginatedResult, PaginationMeta } from '../interfaces/api-response.interface.js';

export const paginationQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  sortOrder: z.enum(['asc', 'desc']).default('desc'),
});

export type PaginationQuery = z.infer<typeof paginationQuerySchema>;

export function buildPaginationMeta(
  page: number,
  limit: number,
  totalItems: number,
): PaginationMeta {
  const totalPages = totalItems === 0 ? 0 : Math.ceil(totalItems / limit);

  return {
    page,
    limit,
    totalItems,
    totalPages,
    hasNextPage: page < totalPages,
    hasPreviousPage: page > 1,
  };
}

export function createPaginatedResult<T>(
  items: T[],
  totalItems: number,
  query: Pick<PaginationQuery, 'page' | 'limit'>,
): PaginatedResult<T> {
  return {
    items,
    pagination: buildPaginationMeta(query.page, query.limit, totalItems),
  };
}
