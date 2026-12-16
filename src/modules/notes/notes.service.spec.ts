import { EntityManager } from '@mikro-orm/postgresql';
import { Test, type TestingModule } from '@nestjs/testing';
import { EntityNotFoundException } from '../../common/exceptions/domain.exception.js';
import { Tag } from '../tags/entities/tag.entity.js';
import { TagsService } from '../tags/tags.service.js';
import { Note } from './entities/note.entity.js';
import { NoteStatus } from './enums/note-status.enum.js';
import { NotesService } from './notes.service.js';

function createNoteFixture(overrides: Partial<Note> = {}, tags: Tag[] = []): Note {
  const note = new Note();
  note.id = overrides.id ?? '33333333-3333-4333-8333-333333333333';
  note.title = overrides.title ?? 'NestJS MikroORM Guide';
  note.content = overrides.content ?? '# Notes\nUnit of Work pattern.';
  note.summary = overrides.summary ?? null;
  note.sourceUrl = overrides.sourceUrl ?? null;
  note.isPinned = overrides.isPinned ?? false;
  note.status = overrides.status ?? NoteStatus.PUBLISHED;

  let storedTags = [...tags];
  note.tags = {
    isInitialized: () => true,
    getItems: () => storedTags,
    set: (items: Tag[]) => {
      storedTags = [...items];
    },
  } as unknown as Note['tags'];

  return note;
}

describe('NotesService', () => {
  let service: NotesService;
  let emMock: {
    findAndCount: ReturnType<typeof vi.fn>;
    findOne: ReturnType<typeof vi.fn>;
    create: ReturnType<typeof vi.fn>;
    getReference: ReturnType<typeof vi.fn>;
    persist: ReturnType<typeof vi.fn>;
    flush: ReturnType<typeof vi.fn>;
  };
  let tagsServiceMock: {
    findOrCreateByNames: ReturnType<typeof vi.fn>;
  };

  beforeEach(async () => {
    const flush = vi.fn().mockResolvedValue(undefined);
    emMock = {
      findAndCount: vi.fn(),
      findOne: vi.fn(),
      create: vi.fn((_entity, data: Partial<Note>) => createNoteFixture(data)),
      getReference: vi.fn((_entity, id: string) => ({ id })),
      persist: vi.fn().mockReturnValue({ flush }),
      flush,
    };
    tagsServiceMock = {
      findOrCreateByNames: vi.fn(),
    };

    const moduleRef: TestingModule = await Test.createTestingModule({
      providers: [
        NotesService,
        { provide: EntityManager, useValue: emMock },
        { provide: TagsService, useValue: tagsServiceMock },
      ],
    }).compile();

    service = moduleRef.get(NotesService);
  });

  it('creates a note and auto-resolves tags in a single unit of work', async () => {
    const tag = new Tag();
    tag.id = 'tag-1';
    tag.name = 'NestJS';
    tag.slug = 'nestjs';
    tagsServiceMock.findOrCreateByNames.mockResolvedValue([tag]);

    const result = await service.create('user-1', {
      title: 'NestJS 12',
      content: '## Standard Schema',
      isPinned: true,
      status: NoteStatus.PUBLISHED,
      tags: ['NestJS'],
    });

    expect(tagsServiceMock.findOrCreateByNames).toHaveBeenCalledWith('user-1', ['NestJS']);
    expect(result.isPinned).toBe(true);
    expect(result.tags).toHaveLength(1);
    expect(result.tags[0].slug).toBe('nestjs');
  });

  it('filters notes by search, status, pin, and tags with pagination', async () => {
    const note = createNoteFixture();
    emMock.findAndCount.mockResolvedValue([[note], 1]);

    const result = await service.listByUser('user-1', {
      page: 1,
      limit: 10,
      sortOrder: 'desc',
      search: 'MikroORM',
      status: NoteStatus.PUBLISHED,
      isPinned: false,
      tags: ['nestjs'],
    });

    expect(emMock.findAndCount).toHaveBeenCalledWith(
      Note,
      expect.objectContaining({
        user: 'user-1',
        status: NoteStatus.PUBLISHED,
        isPinned: false,
        tags: { slug: { $in: ['nestjs'] } },
      }),
      expect.objectContaining({
        limit: 10,
        offset: 0,
      }),
    );
    expect(result.items).toHaveLength(1);
    expect(result.pagination.totalItems).toBe(1);
  });

  it('toggles pin and soft-deletes owned notes', async () => {
    const note = createNoteFixture({ isPinned: false });
    emMock.findOne.mockResolvedValue(note);

    const pinned = await service.togglePin('user-1', note.id, {});
    expect(pinned.isPinned).toBe(true);

    await service.remove('user-1', note.id);
    expect(note.isDeleted()).toBe(true);
  });

  it('throws EntityNotFoundException when note is missing or owned by another user', async () => {
    emMock.findOne.mockResolvedValue(null);

    await expect(service.findOne('user-1', 'missing-note')).rejects.toThrow(
      EntityNotFoundException,
    );
  });
});
