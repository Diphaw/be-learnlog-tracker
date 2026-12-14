import {
  CheckConstraintViolationException,
  DriverException,
  ForeignKeyConstraintViolationException,
  NotFoundError,
  NotNullConstraintViolationException,
  UniqueConstraintViolationException,
} from '@mikro-orm/core';
import { AuthenticationError } from '@nestjs/authentication';
import {
  Catch,
  HttpException,
  HttpStatus,
  Logger,
  type ArgumentsHost,
  type ExceptionFilter,
} from '@nestjs/common';
import type { Response } from 'express';
import { ERROR_CODES, type ErrorCode } from '../constants/error-codes.constant.js';
import type { RequestWithContext } from '../interceptors/request-context.interceptor.js';
import type {
  ApiErrorResponse,
  ValidationFieldError,
} from '../interfaces/api-response.interface.js';

interface NormalizedError {
  statusCode: number;
  code: string;
  message: string;
  details?: ValidationFieldError[] | Record<string, unknown>;
}

const SERVER_ERROR_MIN_STATUS = 500;

const STATUS_TO_ERROR_CODE: Partial<Record<number, ErrorCode>> = {
  [HttpStatus.BAD_REQUEST]: ERROR_CODES.BAD_REQUEST,
  [HttpStatus.UNAUTHORIZED]: ERROR_CODES.UNAUTHORIZED,
  [HttpStatus.FORBIDDEN]: ERROR_CODES.FORBIDDEN,
  [HttpStatus.NOT_FOUND]: ERROR_CODES.NOT_FOUND,
  [HttpStatus.CONFLICT]: ERROR_CODES.CONFLICT,
  [HttpStatus.UNPROCESSABLE_ENTITY]: ERROR_CODES.UNPROCESSABLE_ENTITY,
  [HttpStatus.TOO_MANY_REQUESTS]: ERROR_CODES.TOO_MANY_REQUESTS,
};

function isValidationFieldErrors(value: unknown): value is ValidationFieldError[] {
  return (
    Array.isArray(value) &&
    value.every(
      (item) =>
        typeof item === 'object' &&
        item !== null &&
        'field' in item &&
        'message' in item &&
        typeof item.field === 'string' &&
        typeof item.message === 'string',
    )
  );
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

@Catch()
export class GlobalExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger(GlobalExceptionFilter.name);

  catch(exception: unknown, host: ArgumentsHost): void {
    const http = host.switchToHttp();
    const request = http.getRequest<RequestWithContext>();
    const response = http.getResponse<Response>();

    const requestId = request.requestId ?? 'unknown';
    const normalized = this.normalizeException(exception);

    if (normalized.statusCode >= SERVER_ERROR_MIN_STATUS) {
      this.logger.error(
        JSON.stringify({
          requestId,
          method: request.method,
          path: request.originalUrl,
          statusCode: normalized.statusCode,
          code: normalized.code,
          message: exception instanceof Error ? exception.message : String(exception),
        }),
        exception instanceof Error ? exception.stack : undefined,
      );
    }

    const body: ApiErrorResponse = {
      statusCode: normalized.statusCode,
      code: normalized.code,
      message: normalized.message,
      ...(normalized.details !== undefined ? { errors: normalized.details } : {}),
    };

    response.status(normalized.statusCode).json(body);
  }

  private normalizeException(exception: unknown): NormalizedError {
    if (exception instanceof HttpException) {
      return this.normalizeHttpException(exception);
    }

    if (exception instanceof AuthenticationError) {
      const fallbackCode = STATUS_TO_ERROR_CODE[exception.status] ?? ERROR_CODES.UNAUTHORIZED;
      return {
        statusCode: exception.status,
        code: exception.code ?? fallbackCode,
        message: exception.message,
        ...(exception.details !== undefined ? { details: exception.details } : {}),
      };
    }

    if (exception instanceof NotFoundError) {
      return {
        statusCode: HttpStatus.NOT_FOUND,
        code: ERROR_CODES.NOT_FOUND,
        message: 'Requested resource was not found',
      };
    }

    if (exception instanceof UniqueConstraintViolationException) {
      return {
        statusCode: HttpStatus.CONFLICT,
        code: ERROR_CODES.CONFLICT,
        message: 'A resource with the same unique value already exists',
      };
    }

    if (exception instanceof ForeignKeyConstraintViolationException) {
      return {
        statusCode: HttpStatus.UNPROCESSABLE_ENTITY,
        code: ERROR_CODES.UNPROCESSABLE_ENTITY,
        message: 'Referenced resource does not exist or cannot be modified',
      };
    }

    if (
      exception instanceof NotNullConstraintViolationException ||
      exception instanceof CheckConstraintViolationException
    ) {
      return {
        statusCode: HttpStatus.BAD_REQUEST,
        code: ERROR_CODES.BAD_REQUEST,
        message: 'Database constraint violation',
      };
    }

    if (exception instanceof DriverException) {
      return {
        statusCode: HttpStatus.INTERNAL_SERVER_ERROR,
        code: ERROR_CODES.DATABASE_ERROR,
        message: 'A database error occurred while processing the request',
      };
    }

    return {
      statusCode: HttpStatus.INTERNAL_SERVER_ERROR,
      code: ERROR_CODES.INTERNAL_SERVER_ERROR,
      message: 'An unexpected internal error occurred',
    };
  }

  private normalizeHttpException(exception: HttpException): NormalizedError {
    const statusCode = exception.getStatus();
    const fallbackCode = STATUS_TO_ERROR_CODE[statusCode] ?? ERROR_CODES.INTERNAL_SERVER_ERROR;
    const rawResponse = exception.getResponse();

    if (typeof rawResponse === 'string') {
      return {
        statusCode,
        code: fallbackCode,
        message: rawResponse,
      };
    }

    if (isRecord(rawResponse)) {
      const code = typeof rawResponse.code === 'string' ? rawResponse.code : fallbackCode;
      const rawMessage = rawResponse.message;
      const message =
        typeof rawMessage === 'string'
          ? rawMessage
          : Array.isArray(rawMessage)
            ? rawMessage.join('; ')
            : exception.message;

      const rawDetails = rawResponse.details;
      const details = isValidationFieldErrors(rawDetails)
        ? rawDetails
        : isRecord(rawDetails)
          ? rawDetails
          : undefined;

      return {
        statusCode,
        code,
        message,
        ...(details !== undefined ? { details } : {}),
      };
    }

    return {
      statusCode,
      code: fallbackCode,
      message: exception.message,
    };
  }
}
