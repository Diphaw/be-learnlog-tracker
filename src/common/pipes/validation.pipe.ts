import { BadRequestException, StandardSchemaValidationPipe } from '@nestjs/common';
import type { StandardSchemaV1 } from '@standard-schema/spec';
import { ERROR_CODES } from '../constants/error-codes.constant.js';
import type { ValidationFieldError } from '../interfaces/api-response.interface.js';

function formatIssuePath(
  path: readonly (PropertyKey | StandardSchemaV1.PathSegment)[] | undefined,
): string {
  if (!path || path.length === 0) {
    return 'root';
  }

  return path
    .map((segment) =>
      typeof segment === 'object' && segment !== null && 'key' in segment
        ? String(segment.key)
        : String(segment),
    )
    .join('.');
}

export function createValidationPipe(): StandardSchemaValidationPipe {
  return new StandardSchemaValidationPipe({
    transform: true,
    exceptionFactory: (issues) => {
      const details: ValidationFieldError[] = issues.map((issue) => ({
        field: formatIssuePath(issue.path),
        message: issue.message,
      }));

      return new BadRequestException({
        code: ERROR_CODES.VALIDATION_ERROR,
        message: 'Request validation failed',
        details,
      });
    },
  });
}
