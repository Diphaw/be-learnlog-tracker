import { EntityManager } from '@mikro-orm/postgresql';
import { PasswordHasher, TokenService } from '@nestjs/authentication';
import { HttpStatus, Injectable } from '@nestjs/common';
import { ERROR_CODES } from '../../common/constants/error-codes.constant.js';
import {
  DomainException,
  EntityNotFoundException,
  ResourceConflictException,
} from '../../common/exceptions/domain.exception.js';
import { User } from './entities/user.entity.js';
import { UserRole } from './enums/user-role.enum.js';
import {
  toUserProfile,
  type ChangePasswordInput,
  type UpdateProfileInput,
  type UserProfile,
} from './schemas/user.schema.js';

export interface CreateUserInput {
  email: string;
  name: string;
  passwordHash: string;
  role?: UserRole;
}

@Injectable()
export class UsersService {
  constructor(
    private readonly em: EntityManager,
    private readonly passwordHasher: PasswordHasher,
    private readonly tokenService: TokenService,
  ) {}

  normalizeEmail(email: string): string {
    return email.trim().toLowerCase();
  }

  async findById(id: string): Promise<User | null> {
    return this.em.findOne(User, { id });
  }

  async findByEmail(email: string): Promise<User | null> {
    return this.em.findOne(User, { email: this.normalizeEmail(email) });
  }

  async create(input: CreateUserInput): Promise<User> {
    const email = this.normalizeEmail(input.email);

    const existing = await this.em.findOne(User, { email }, { filters: false });
    if (existing) {
      throw new ResourceConflictException('Email is already registered');
    }

    const user = this.em.create(User, {
      email,
      name: input.name.trim(),
      passwordHash: input.passwordHash,
      role: input.role ?? UserRole.USER,
    });

    await this.em.persist(user).flush();
    return user;
  }

  async updatePasswordHash(userId: string, passwordHash: string): Promise<void> {
    const user = await this.findById(userId);
    if (!user) {
      return;
    }

    user.passwordHash = passwordHash;
    await this.em.flush();
  }

  async getProfile(userId: string): Promise<UserProfile> {
    const user = await this.findActiveUserOrFail(userId);
    return toUserProfile(user);
  }

  async updateProfile(userId: string, input: UpdateProfileInput): Promise<UserProfile> {
    const user = await this.findActiveUserOrFail(userId);

    if (input.name !== undefined) {
      user.name = input.name;
    }

    if (input.avatarUrl !== undefined) {
      user.avatarUrl = input.avatarUrl;
    }

    if (input.timezone !== undefined) {
      user.timezone = input.timezone;
    }

    await this.em.flush();
    return toUserProfile(user);
  }

  async changePassword(userId: string, input: ChangePasswordInput): Promise<void> {
    const user = await this.findActiveUserOrFail(userId);

    const isCurrentPasswordValid = await this.passwordHasher.verify(
      input.currentPassword,
      user.passwordHash,
    );

    if (!isCurrentPasswordValid) {
      throw new DomainException({
        code: ERROR_CODES.BAD_REQUEST,
        message: 'Current password is incorrect',
        statusCode: HttpStatus.BAD_REQUEST,
      });
    }

    user.passwordHash = await this.passwordHasher.hash(input.newPassword);
    await this.em.flush();
    await this.tokenService.revokeAll(user.id);
  }

  async deleteAccount(userId: string): Promise<void> {
    const user = await this.findActiveUserOrFail(userId);

    user.softDelete();
    await this.em.flush();
    await this.tokenService.revokeAll(user.id);
  }

  private async findActiveUserOrFail(userId: string): Promise<User> {
    const user = await this.findById(userId);
    if (!user) {
      throw new EntityNotFoundException('User', userId);
    }

    return user;
  }
}
