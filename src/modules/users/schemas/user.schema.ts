import { z } from 'zod';
import type { User } from '../entities/user.entity.js';
import type { UserRole } from '../enums/user-role.enum.js';

export function isValidIanaTimezone(value: string): boolean {
  try {
    Intl.DateTimeFormat(undefined, { timeZone: value });
    return true;
  } catch {
    return false;
  }
}

export const updateProfileSchema = z
  .object({
    name: z.string().trim().min(2).max(120).optional(),
    avatarUrl: z.url().max(500).nullable().optional(),
    timezone: z
      .string()
      .trim()
      .min(1)
      .max(64)
      .refine(isValidIanaTimezone, 'Must be a valid IANA timezone (e.g. Asia/Jakarta)')
      .optional(),
  })
  .refine(
    (data) =>
      data.name !== undefined || data.avatarUrl !== undefined || data.timezone !== undefined,
    {
      message: 'At least one field (name, avatarUrl, or timezone) must be provided',
    },
  );

export type UpdateProfileInput = z.infer<typeof updateProfileSchema>;

export const changePasswordSchema = z
  .object({
    currentPassword: z.string().min(1, 'Current password is required').max(128),
    newPassword: z
      .string()
      .min(8, 'New password must be at least 8 characters')
      .max(128, 'New password must be at most 128 characters'),
  })
  .refine((data) => data.newPassword !== data.currentPassword, {
    path: ['newPassword'],
    message: 'New password must be different from the current password',
  });

export type ChangePasswordInput = z.infer<typeof changePasswordSchema>;

export interface UserProfile {
  id: string;
  email: string;
  name: string;
  avatarUrl: string | null;
  timezone: string;
  role: UserRole;
  createdAt: Date;
  updatedAt: Date;
}

export function toUserProfile(user: User): UserProfile {
  return {
    id: user.id,
    email: user.email,
    name: user.name,
    avatarUrl: user.avatarUrl,
    timezone: user.timezone,
    role: user.role,
    createdAt: user.createdAt,
    updatedAt: user.updatedAt,
  };
}
