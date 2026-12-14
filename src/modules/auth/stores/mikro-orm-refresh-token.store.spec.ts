import { EntityManager } from '@mikro-orm/postgresql';
import { AuthenticationStorage } from '@nestjs/authentication';
import { RefreshToken } from '../entities/refresh-token.entity.js';
import { RevokedRefreshTokenFamily } from '../entities/revoked-refresh-token-family.entity.js';
import { MikroOrmRefreshTokenStore } from './mikro-orm-refresh-token.store.js';

describe('MikroOrmRefreshTokenStore', () => {
  let store: MikroOrmRefreshTokenStore;
  let forkMock: {
    findOne: ReturnType<typeof vi.fn>;
    find: ReturnType<typeof vi.fn>;
    create: ReturnType<typeof vi.fn>;
    persist: ReturnType<typeof vi.fn>;
    nativeDelete: ReturnType<typeof vi.fn>;
    nativeUpdate: ReturnType<typeof vi.fn>;
    upsert: ReturnType<typeof vi.fn>;
    upsertMany: ReturnType<typeof vi.fn>;
    count: ReturnType<typeof vi.fn>;
  };
  let storageMock: { registerSource: ReturnType<typeof vi.fn> };

  beforeEach(() => {
    const flush = vi.fn().mockResolvedValue(undefined);
    forkMock = {
      findOne: vi.fn(),
      find: vi.fn(),
      create: vi.fn((_entity, data) => data),
      persist: vi.fn().mockReturnValue({ flush }),
      nativeDelete: vi.fn().mockResolvedValue(0),
      nativeUpdate: vi.fn(),
      upsert: vi.fn().mockResolvedValue(undefined),
      upsertMany: vi.fn().mockResolvedValue([]),
      count: vi.fn(),
    };
    const emMock = {
      fork: vi.fn().mockReturnValue(forkMock),
    } as unknown as EntityManager;

    storageMock = { registerSource: vi.fn() };
    store = new MikroOrmRefreshTokenStore(emMock, storageMock as unknown as AuthenticationStorage);
  });

  it('registers itself with AuthenticationStorage on construction', () => {
    expect(storageMock.registerSource).toHaveBeenCalledWith({ refreshTokens: store });
  });

  it('maps stored entity to RefreshTokenRecord omitting null optional fields', async () => {
    const now = new Date('2026-11-24T00:00:00.000Z');
    forkMock.findOne.mockResolvedValue({
      id: 'token-hash',
      familyId: 'fam-1',
      userId: 'user-1',
      createdAt: now,
      expiresAt: now,
      familyExpiresAt: now,
      usedAt: null,
      claims: null,
    });

    const record = await store.getRefreshToken('token-hash');

    expect(record).toEqual({
      id: 'token-hash',
      familyId: 'fam-1',
      userId: 'user-1',
      createdAt: now,
      expiresAt: now,
      familyExpiresAt: now,
    });
    expect('usedAt' in (record ?? {})).toBe(false);
    expect('claims' in (record ?? {})).toBe(false);
  });

  it('performs atomic conditional update in markRefreshTokenUsed', async () => {
    const at = new Date('2026-11-24T00:00:00.000Z');
    forkMock.nativeUpdate.mockResolvedValueOnce(1).mockResolvedValueOnce(0);

    await expect(store.markRefreshTokenUsed('token-hash', at)).resolves.toBe(true);
    await expect(store.markRefreshTokenUsed('token-hash', at)).resolves.toBe(false);

    expect(forkMock.nativeUpdate).toHaveBeenCalledWith(
      RefreshToken,
      { id: 'token-hash', usedAt: null },
      { usedAt: at },
    );
  });

  it('revokes all unique families belonging to a user', async () => {
    forkMock.find.mockResolvedValue([
      { familyId: 'fam-1' },
      { familyId: 'fam-1' },
      { familyId: 'fam-2' },
    ]);

    await store.revokeUserRefreshTokens('user-1');

    expect(forkMock.upsertMany).toHaveBeenCalledWith(
      RevokedRefreshTokenFamily,
      [
        expect.objectContaining({ familyId: 'fam-1' }),
        expect.objectContaining({ familyId: 'fam-2' }),
      ],
      { onConflictFields: ['familyId'], onConflictAction: 'ignore' },
    );
  });
});
