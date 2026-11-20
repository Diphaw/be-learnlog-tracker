import { HttpException, HttpStatus } from '@nestjs/common';
import { ERROR_CODES, type ErrorCode } from '../constants/error-codes.constant.js';

export interface DomainExceptionOptions {
  code: ErrorCode;
  message: string;
  statusCode: HttpStatus;
  details?: Record<string, unknown>;
}

/**
 * Base exception for explicit domain/business-rule failures.
 * Produces a consistent error code and payload via `GlobalExceptionFilter`.
 */
export class DomainException extends HttpException {
  public readonly code: ErrorCode;
  public readonly details?: Record<string, unknown>;

  constructor(options: DomainExceptionOptions) {
    super(
      {
        code: options.code,
        message: options.message,
        details: options.details,
      },
      options.statusCode,
    );
    this.code = options.code;
    this.details = options.details;
  }
}

export class EntityNotFoundException extends DomainException {
  constructor(entityName: string, identifier?: string | number) {
    const suffix = identifier !== undefined ? ` with identifier "${identifier}"` : '';
    super({
      code: ERROR_CODES.NOT_FOUND,
      message: `${entityName}${suffix} was not found`,
      statusCode: HttpStatus.NOT_FOUND,
    });
  }
}

export class ResourceConflictException extends DomainException {
  constructor(message: string, details?: Record<string, unknown>) {
    super({
      code: ERROR_CODES.CONFLICT,
      message,
      statusCode: HttpStatus.CONFLICT,
      details,
    });
  }
}
