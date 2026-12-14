import { z } from 'zod';

export const uuidParamSchema = z.uuid('Invalid UUID format');

export const isoDateParamSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Date must be in YYYY-MM-DD format');
