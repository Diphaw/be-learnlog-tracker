import {
  Injectable,
  type CallHandler,
  type ExecutionContext,
  type NestInterceptor,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { Response } from 'express';
import { Observable, map } from 'rxjs';
import {
  RESPONSE_META_KEY,
  type ResponseMetaConfig,
} from '../decorators/response-message.decorator.js';
import { SKIP_RESPONSE_TRANSFORM_KEY } from '../decorators/skip-response-transform.decorator.js';
import type { ApiSuccessResponse, PaginatedResult } from '../interfaces/api-response.interface.js';

function isPaginatedResult(value: unknown): value is PaginatedResult<unknown> {
  if (typeof value !== 'object' || value === null) {
    return false;
  }

  if (!('items' in value) || !('pagination' in value)) {
    return false;
  }

  return (
    Array.isArray(value.items) &&
    typeof value.pagination === 'object' &&
    value.pagination !== null &&
    'totalItems' in value.pagination
  );
}

/**
 * Wraps successful HTTP responses into `{ statusCode, code, message, data }`.
 * Paginated results include `meta` with pagination info.
 */
@Injectable()
export class TransformResponseInterceptor implements NestInterceptor {
  constructor(private readonly reflector: Reflector) {}

  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    if (context.getType() !== 'http') {
      return next.handle();
    }

    const skipTransform = this.reflector.getAllAndOverride<boolean>(SKIP_RESPONSE_TRANSFORM_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);

    if (skipTransform) {
      return next.handle();
    }

    const response = context.switchToHttp().getResponse<Response>();
    const metaConfig = this.reflector.getAllAndOverride<ResponseMetaConfig>(RESPONSE_META_KEY, [
      context.getHandler(),
      context.getClass(),
    ]) ?? {
      code: 'SUCCESS',
      message: 'Success',
    };

    return next.handle().pipe(
      map((payload: unknown): ApiSuccessResponse<unknown> => {
        const statusCode = response.statusCode;

        if (isPaginatedResult(payload)) {
          return {
            statusCode,
            code: metaConfig.code,
            message: metaConfig.message,
            data: payload.items,
            meta: payload.pagination,
          };
        }

        return {
          statusCode,
          code: metaConfig.code,
          message: metaConfig.message,
          ...(payload !== undefined ? { data: payload } : {}),
        };
      }),
    );
  }
}
