import { EntityManager } from '@mikro-orm/postgresql';
import { PasswordHasher, TokenService } from '@nestjs/authentication';
import { Test, type TestingModule } from '@nestjs/testing';
import {
  DomainException,
  EntityNotFoundException,
  ResourceConflictException,
} from '../../common/exceptions/domain.exception.js';
import { User } from './entities/user.entity.js';
import { UserRole } from './enums/user-role.enum.js';
import { UsersService } from './users.service.js';

function createUserFixture(overrides: Partial<User> = {}): User {
  const user = new User();
  user.id = overrides.id ?? '11111111-1111-4111-8111-111111111111';
  user.email = overrides.email ?? 'alice@example.com';
  user.name = overrides.name ?? 'Alice';
  user.passwordHash = overrides.passwordHash ?? 'hashed-password';
  user.avatarUrl = overrides.avatarUrl ?? null;
  user.role = overrides.role ?? UserRole.USER;
  return user;
}

describe('UsersService', () => {
  let service: UsersService;
  let emMock: {
    findOne: ReturnType<typeof vi.fn>;
    create: ReturnType<typeof vi.fn>;
    persist: ReturnType<typeof vi.fn>;
    flush: ReturnType<typeof vi.fn>;
  };
  let passwordHasherMock: {
    hash: ReturnType<typeof vi.fn>;
    verify: ReturnType<typeof vi.fn>;
  };
  let tokenServiceMock: {
    revokeAll: ReturnType<typeof vi.fn>;
  };

  beforeEach(async () => {
    const flush = vi.fn().mockResolvedValue(undefined);
    emMock = {
      findOne: vi.fn(),
      create: vi.fn(),
      persist: vi.fn().mockReturnValue({ flush }),
      flush,
    };
    passwordHasherMock = {
      hash: vi.fn(),
      verify: vi.fn(),
    };
    tokenServiceMock = {
      revokeAll: vi.fn().mockResolvedValue(undefined),
    };

    const moduleRef: TestingModule = await Test.createTestingModule({
      providers: [
        UsersService,
        { provide: EntityManager, useValue: emMock },
        { provide: PasswordHasher, useValue: passwordHasherMock },
        { provide: TokenService, useValue: tokenServiceMock },
      ],
    }).compile();

    service = moduleRef.get(UsersService);
  });

  describe('create', () => {
    it('normalizes email and persists a new user', async () => {
      const created = createUserFixture({ email: 'alice@example.com', name: 'Alice' });
      emMock.findOne.mockResolvedValue(null);
      emMock.create.mockReturnValue(created);

      const result = await service.create({
        email: '  ALICE@Example.com ',
        name: '  Alice  ',
        passwordHash: 'hashed-password',
      });

      expect(emMock.findOne).toHaveBeenCalledWith(
        User,
        { email: 'alice@example.com' },
        { filters: false },
      );
      expect(emMock.create).toHaveBeenCalledWith(User, {
        email: 'alice@example.com',
        name: 'Alice',
        passwordHash: 'hashed-password',
        role: UserRole.USER,
      });
      expect(result).toBe(created);
    });

    it('throws ResourceConflictException when email already exists', async () => {
      emMock.findOne.mockResolvedValue(createUserFixture());

      await expect(
        service.create({
          email: 'alice@example.com',
          name: 'Alice',
          passwordHash: 'hashed-password',
        }),
      ).rejects.toThrow(ResourceConflictException);
    });
  });

  describe('updateProfile', () => {
    it('updates name and avatarUrl without exposing passwordHash', async () => {
      const user = createUserFixture();
      emMock.findOne.mockResolvedValue(user);

      const profile = await service.updateProfile(user.id, {
        name: 'Alice Updated',
        avatarUrl: 'https://cdn.example.com/avatar.png',
        timezone: 'Asia/Singapore',
      });

      expect(emMock.flush).toHaveBeenCalledTimes(1);
      expect(profile).toEqual(
        expect.objectContaining({
          id: user.id,
          name: 'Alice Updated',
          avatarUrl: 'https://cdn.example.com/avatar.png',
          timezone: 'Asia/Singapore',
        }),
      );
      expect('passwordHash' in profile).toBe(false);
    });

    it('throws EntityNotFoundException when user does not exist', async () => {
      emMock.findOne.mockResolvedValue(null);

      await expect(service.updateProfile('missing-id', { name: 'New Name' })).rejects.toThrow(
        EntityNotFoundException,
      );
    });
  });

  describe('changePassword', () => {
    it('rejects wrong current password with DomainException', async () => {
      const user = createUserFixture();
      emMock.findOne.mockResolvedValue(user);
      passwordHasherMock.verify.mockResolvedValue(false);

      await expect(
        service.changePassword(user.id, {
          currentPassword: 'wrong-password',
          newPassword: 'new-strong-password',
        }),
      ).rejects.toThrow(DomainException);

      expect(emMock.flush).not.toHaveBeenCalled();
      expect(tokenServiceMock.revokeAll).not.toHaveBeenCalled();
    });

    it('hashes new password, saves user, and revokes all refresh tokens', async () => {
      const user = createUserFixture();
      emMock.findOne.mockResolvedValue(user);
      passwordHasherMock.verify.mockResolvedValue(true);
      passwordHasherMock.hash.mockResolvedValue('new-hashed-password');

      await service.changePassword(user.id, {
        currentPassword: 'old-password',
        newPassword: 'new-strong-password',
      });

      expect(user.passwordHash).toBe('new-hashed-password');
      expect(emMock.flush).toHaveBeenCalledTimes(1);
      expect(tokenServiceMock.revokeAll).toHaveBeenCalledWith(user.id);
    });
  });

  describe('deleteAccount', () => {
    it('soft-deletes user and revokes all active tokens', async () => {
      const user = createUserFixture();
      emMock.findOne.mockResolvedValue(user);

      await service.deleteAccount(user.id);

      expect(user.isDeleted()).toBe(true);
      expect(emMock.flush).toHaveBeenCalledTimes(1);
      expect(tokenServiceMock.revokeAll).toHaveBeenCalledWith(user.id);
    });
  });
});
