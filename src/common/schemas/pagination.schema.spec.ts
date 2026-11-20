import {
  buildPaginationMeta,
  createPaginatedResult,
  paginationQuerySchema,
} from './pagination.schema.js';

describe('pagination.schema', () => {
  it('applies defaults and coerces string query parameters', () => {
    expect(paginationQuerySchema.parse({})).toEqual({
      page: 1,
      limit: 20,
      sortOrder: 'desc',
    });

    expect(paginationQuerySchema.parse({ page: '3', limit: '50', sortOrder: 'asc' })).toEqual({
      page: 3,
      limit: 50,
      sortOrder: 'asc',
    });
  });

  it('rejects out-of-bounds pagination parameters', () => {
    expect(() => paginationQuerySchema.parse({ page: '0' })).toThrow();
    expect(() => paginationQuerySchema.parse({ limit: '101' })).toThrow();
  });

  it('computes accurate pagination metadata', () => {
    expect(buildPaginationMeta(2, 10, 25)).toEqual({
      page: 2,
      limit: 10,
      totalItems: 25,
      totalPages: 3,
      hasNextPage: true,
      hasPreviousPage: true,
    });

    expect(createPaginatedResult(['a'], 0, { page: 1, limit: 10 })).toEqual({
      items: ['a'],
      pagination: {
        page: 1,
        limit: 10,
        totalItems: 0,
        totalPages: 0,
        hasNextPage: false,
        hasPreviousPage: false,
      },
    });
  });
});
