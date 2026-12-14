import { PasswordHasher, TokenService } from '@nestjs/authentication';
import { Test, type TestingModule } from '@nestjs/testing';
import { DomainException } from '../../common/exceptions/domain.exception.js';
import { User } from '../users/entities/user.entity.js';
import { UserRole } from '../users/enums/user-role.enum.js';
import { UsersService } from '../users/users.service.js';
import { AuthService } from './auth.service.js';

function createUserFixture(overrides: Partial<User> = {}): User {
  const user = new User();
  user.id = overrides.id ?? '11111111-1111-4111-8111-111111111111';
  user.email = overrides.email ?? 'alice@example.com';
  user.name = overrides.name ?? 'Alice';
  user.passwordHash = overrides.passwordHash ?? '$scrypt$hash';
  user.avatarUrl = overrides.avatarUrl ?? null;
  user.role = overrides.role ?? UserRole.USER;
  return user;
}

describe('AuthService', () => {
  let service: AuthService;
  let usersServiceMock: {
    create: ReturnType<typeof vi.fn>;
    findByEmail: ReturnType<typeof vi.fn>;
    updatePasswordHash: ReturnType<typeof vi.fn>;
  };
  let passwordHasherMock: {
    hash: ReturnType<typeof vi.fn>;
    verify: ReturnType<typeof vi.fn>;
    needsRehash: ReturnType<typeof vi.fn>;
  };
  let tokenServiceMock: {
    issue: ReturnType<typeof vi.fn>;
    refresh: ReturnType<typeof vi.fn>;
    revoke: ReturnType<typeof vi.fn>;
    revokeAll: ReturnType<typeof vi.fn>;
  };

  beforeEach(async () => {
    usersServiceMock = {
      create: vi.fn(),
      findByEmail: vi.fn(),
      updatePasswordHash: vi.fn().mockResolvedValue(undefined),
    };
    passwordHasherMock = {
      hash: vi.fn(),
      verify: vi.fn(),
      needsRehash: vi.fn().mockReturnValue(false),
    };
    tokenServiceMock = {
      issue: vi.fn().mockResolvedValue({
        accessToken: 'access-jwt',
        refreshToken: 'refresh-opaque',
        expiresIn: 900,
      }),
      refresh: vi.fn(),
      revoke: vi.fn().mockResolvedValue(true),
      revokeAll: vi.fn().mockResolvedValue(undefined),
    };

    const moduleRef: TestingModule = await Test.createTestingModule({
      providers: [
        AuthService,
        { provide: UsersService, useValue: usersServiceMock },
        { provide: PasswordHasher, useValue: passwordHasherMock },
        { provide: TokenService, useValue: tokenServiceMock },
      ],
    }).compile();

    service = moduleRef.get(AuthService);
  });

  describe('register', () => {
    it('hashes password, creates user, and returns OAuth-style token payload', async () => {
      const user = createUserFixture();
      passwordHasherMock.hash.mockResolvedValue('$scrypt$hash');
      usersServiceMock.create.mockResolvedValue(user);

      const result = await service.register({
        name: 'Alice',
        email: 'alice@example.com',
        password: 'strong-password-123',
      });

      expect(passwordHasherMock.hash).toHaveBeenCalledWith('strong-password-123');
      expect(usersServiceMock.create).toHaveBeenCalledWith({
        email: 'alice@example.com',
        name: 'Alice',
        passwordHash: '$scrypt$hash',
      });
      expect(tokenServiceMock.issue).toHaveBeenCalledWith(user.id, { method: 'password' });
      expect(result).toEqual({
        access_token: 'access-jwt',
        refresh_token: 'refresh-opaque',
        token_type: 'bearer',
        expires_in: 900,
      });
    });
  });

  describe('login', () => {
    it('verifies credentials and returns token payload', async () => {
      const user = createUserFixture();
      usersServiceMock.findByEmail.mockResolvedValue(user);
      passwordHasherMock.verify.mockResolvedValue(true);

      const result = await service.login({
        email: 'alice@example.com',
        password: 'strong-password-123',
      });

      expect(passwordHasherMock.verify).toHaveBeenCalledWith(
        'strong-password-123',
        user.passwordHash,
      );
      expect(result).toEqual({
        access_token: 'access-jwt',
        refresh_token: 'refresh-opaque',
        token_type: 'bearer',
        expires_in: 900,
      });
    });

    it('rehashes password transparently when needsRehash returns true', async () => {
      const user = createUserFixture();
      usersServiceMock.findByEmail.mockResolvedValue(user);
      passwordHasherMock.verify.mockResolvedValue(true);
      passwordHasherMock.needsRehash.mockReturnValue(true);
      passwordHasherMock.hash.mockResolvedValue('$scrypt$upgraded');

      await service.login({
        email: 'alice@example.com',
        password: 'strong-password-123',
      });

      expect(usersServiceMock.updatePasswordHash).toHaveBeenCalledWith(user.id, '$scrypt$upgraded');
    });

    it('still invokes passwordHasher.verify with undefined when user is missing and throws 401', async () => {
      usersServiceMock.findByEmail.mockResolvedValue(null);
      passwordHasherMock.verify.mockResolvedValue(false);

      await expect(
        service.login({
          email: 'unknown@example.com',
          password: 'any-password',
        }),
      ).rejects.toThrow(DomainException);

      expect(passwordHasherMock.verify).toHaveBeenCalledWith('any-password', undefined);
    });
  });

  describe('refresh & logout', () => {
    it('delegates refresh, logout, and logoutAll to TokenService', async () => {
      tokenServiceMock.refresh.mockResolvedValue({
        accessToken: 'new-access',
        refreshToken: 'new-refresh',
        expiresIn: 900,
      });

      await expect(service.refresh('old-refresh')).resolves.toEqual({
        access_token: 'new-access',
        refresh_token: 'new-refresh',
        token_type: 'bearer',
        expires_in: 900,
      });

      await service.logout('new-refresh');
      expect(tokenServiceMock.revoke).toHaveBeenCalledWith('new-refresh');

      await service.logoutAll('user-123');
      expect(tokenServiceMock.revokeAll).toHaveBeenCalledWith('user-123');
    });
  });
});
