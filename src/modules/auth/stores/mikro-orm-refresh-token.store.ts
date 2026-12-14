import { EntityManager } from '@mikro-orm/postgresql';
import {
  AuthenticationStorage,
  type RefreshTokenRecord,
  type RefreshTokenStore,
} from '@nestjs/authentication';
import { Injectable } from '@nestjs/common';
import { RefreshToken } from '../entities/refresh-token.entity.js';
import { RevokedRefreshTokenFamily } from '../entities/revoked-refresh-token-family.entity.js';

@Injectable()
export class MikroOrmRefreshTokenStore implements RefreshTokenStore {
  constructor(
    private readonly em: EntityManager,
    storage: AuthenticationStorage,
  ) {
    storage.registerSource({ refreshTokens: this });
  }

  async getRefreshToken(id: string): Promise<RefreshTokenRecord | undefined> {
    const fork = this.em.fork();
    const token = await fork.findOne(RefreshToken, { id });

    if (!token) {
      return undefined;
    }

    return {
      id: token.id,
      familyId: token.familyId,
      userId: token.userId,
      createdAt: token.createdAt,
      expiresAt: token.expiresAt,
      familyExpiresAt: token.familyExpiresAt,
      ...(token.usedAt !== null ? { usedAt: token.usedAt } : {}),
      ...(token.claims !== null ? { claims: token.claims } : {}),
    };
  }

  async saveRefreshToken(record: RefreshTokenRecord): Promise<void> {
    const fork = this.em.fork();
    const entity = fork.create(RefreshToken, {
      id: record.id,
      familyId: record.familyId,
      userId: record.userId,
      createdAt: record.createdAt,
      expiresAt: record.expiresAt,
      familyExpiresAt: record.familyExpiresAt,
      usedAt: record.usedAt ?? null,
      claims: record.claims ?? null,
    });

    await fork.persist(entity).flush();
    await fork.nativeDelete(RefreshToken, {
      familyExpiresAt: { $lte: record.createdAt },
    });
  }

  async markRefreshTokenUsed(id: string, at: Date): Promise<boolean> {
    const fork = this.em.fork();
    const affected = await fork.nativeUpdate(RefreshToken, { id, usedAt: null }, { usedAt: at });
    return affected > 0;
  }

  async revokeRefreshTokenFamily(familyId: string): Promise<void> {
    const fork = this.em.fork();
    await fork.upsert(
      RevokedRefreshTokenFamily,
      { familyId, revokedAt: new Date() },
      { onConflictFields: ['familyId'], onConflictAction: 'ignore' },
    );
  }

  async isRefreshTokenFamilyRevoked(familyId: string): Promise<boolean> {
    const fork = this.em.fork();
    const count = await fork.count(RevokedRefreshTokenFamily, { familyId });
    return count > 0;
  }

  async revokeUserRefreshTokens(userId: string): Promise<void> {
    const fork = this.em.fork();
    const tokens = await fork.find(RefreshToken, { userId }, { fields: ['familyId'] });
    const uniqueFamilyIds = [...new Set(tokens.map((token) => token.familyId))];

    if (uniqueFamilyIds.length === 0) {
      return;
    }

    const revokedAt = new Date();
    await fork.upsertMany(
      RevokedRefreshTokenFamily,
      uniqueFamilyIds.map((familyId) => ({ familyId, revokedAt })),
      { onConflictFields: ['familyId'], onConflictAction: 'ignore' },
    );
  }
}
