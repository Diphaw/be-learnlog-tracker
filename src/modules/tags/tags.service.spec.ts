import { EntityManager } from '@mikro-orm/postgresql';
import { Test, type TestingModule } from '@nestjs/testing';
import {
  EntityNotFoundException,
  ResourceConflictException,
} from '../../common/exceptions/domain.exception.js';
import { DEFAULT_TAG_COLOR, Tag } from './entities/tag.entity.js';
import { slugifyTagName } from './schemas/tag.schema.js';
import { TagsService } from './tags.service.js';

function createTagFixture(overrides: Partial<Tag> = {}): Tag {
  const tag = new Tag();
  tag.id = overrides.id ?? '22222222-2222-4222-8222-222222222222';
  tag.name = overrides.name ?? 'System Design';
  tag.slug = overrides.slug ?? 'system-design';
  tag.color = overrides.color ?? DEFAULT_TAG_COLOR;
  return tag;
}

describe('TagsService', () => {
  let service: TagsService;
  let emMock: {
    find: ReturnType<typeof vi.fn>;
    findOne: ReturnType<typeof vi.fn>;
    create: ReturnType<typeof vi.fn>;
    getReference: ReturnType<typeof vi.fn>;
    persist: ReturnType<typeof vi.fn>;
    remove: ReturnType<typeof vi.fn>;
    flush: ReturnType<typeof vi.fn>;
  };

  beforeEach(async () => {
    const flush = vi.fn().mockResolvedValue(undefined);
    emMock = {
      find: vi.fn(),
      findOne: vi.fn(),
      create: vi.fn((_entity, data: Partial<Tag>) => createTagFixture(data)),
      getReference: vi.fn((_entity, id: string) => ({ id })),
      persist: vi.fn().mockReturnValue({ flush }),
      remove: vi.fn().mockReturnValue({ flush }),
      flush,
    };

    const moduleRef: TestingModule = await Test.createTestingModule({
      providers: [TagsService, { provide: EntityManager, useValue: emMock }],
    }).compile();

    service = moduleRef.get(TagsService);
  });

  it('slugifies tag names consistently', () => {
    expect(slugifyTagName('  System Design  ')).toBe('system-design');
    expect(slugifyTagName('NestJS_12!')).toBe('nestjs-12');
  });

  it('creates a new tag with generated slug and throws on duplicate', async () => {
    emMock.findOne.mockResolvedValueOnce(null);

    const created = await service.create('user-1', {
      name: 'System Design',
      color: '#10b981',
    });

    expect(created.slug).toBe('system-design');
    expect(created.color).toBe('#10b981');

    emMock.findOne.mockResolvedValueOnce(createTagFixture());
    await expect(
      service.create('user-1', { name: 'System Design', color: DEFAULT_TAG_COLOR }),
    ).rejects.toThrow(ResourceConflictException);
  });

  it('reuses existing tags and creates missing ones in findOrCreateByNames', async () => {
    const existing = createTagFixture({ name: 'NestJS', slug: 'nestjs' });
    emMock.find.mockResolvedValue([existing]);

    const resolved = await service.findOrCreateByNames('user-1', [
      'NestJS',
      'nestjs',
      'PostgreSQL',
    ]);

    expect(resolved).toHaveLength(2);
    expect(resolved[0]).toBe(existing);
    expect(resolved[1].slug).toBe('postgresql');
    expect(emMock.persist).toHaveBeenCalledTimes(1);
  });

  it('throws EntityNotFoundException when deleting an unknown or unowned tag', async () => {
    emMock.findOne.mockResolvedValue(null);

    await expect(service.remove('user-1', 'missing-tag')).rejects.toThrow(EntityNotFoundException);
  });
});
