import {
  Injectable,
  type CallHandler,
  type ExecutionContext,
  type NestInterceptor,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Observable, map } from 'rxjs';
import { SKIP_RESPONSE_TRANSFORM_KEY } from '../decorators/skip-response-transform.decorator.js';
import type { ApiSuccessResponse, PaginatedResult } from '../interfaces/api-response.interface.js';
import type { RequestWithContext } from './request-context.interceptor.js';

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
 * Wraps successful HTTP responses into a consistent `{ success, data, meta }` envelope.
 * Automatically lifts `PaginatedResult<T>` metadata into `meta.pagination`.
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

    const request = context.switchToHttp().getRequest<RequestWithContext>();
    const requestId = request.requestId ?? 'unknown';

    return next.handle().pipe(
      map((payload: unknown): ApiSuccessResponse<unknown> => {
        const timestamp = new Date().toISOString();

        if (isPaginatedResult(payload)) {
          return {
            success: true,
            data: payload.items,
            meta: {
              requestId,
              timestamp,
              pagination: payload.pagination,
            },
          };
        }

        return {
          success: true,
          data: payload ?? null,
          meta: {
            requestId,
            timestamp,
          },
        };
      }),
    );
  }
}
