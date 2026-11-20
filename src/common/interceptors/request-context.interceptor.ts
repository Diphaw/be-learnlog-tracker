import { randomUUID } from 'node:crypto';
import {
  Injectable,
  Logger,
  type CallHandler,
  type ExecutionContext,
  type NestInterceptor,
} from '@nestjs/common';
import type { Request, Response } from 'express';
import { Observable, tap } from 'rxjs';
import { HEADER_REQUEST_ID } from '../constants/headers.constant.js';

export interface RequestWithContext extends Request {
  requestId?: string;
}

/**
 * Ensures every HTTP request carries a correlation ID (`X-Request-Id`)
 * and emits structured completion logs with duration and status code.
 */
@Injectable()
export class RequestContextInterceptor implements NestInterceptor {
  private readonly logger = new Logger('HTTP');

  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    if (context.getType() !== 'http') {
      return next.handle();
    }

    const http = context.switchToHttp();
    const request = http.getRequest<RequestWithContext>();
    const response = http.getResponse<Response>();

    const incomingRequestId = request.requestId ?? request.header(HEADER_REQUEST_ID);
    const requestId =
      incomingRequestId && incomingRequestId.trim().length > 0
        ? incomingRequestId.trim()
        : randomUUID();

    request.requestId = requestId;
    response.setHeader(HEADER_REQUEST_ID, requestId);

    const startedAt = performance.now();
    const { method, originalUrl } = request;

    return next.handle().pipe(
      tap({
        next: () => {
          const durationMs = Math.round((performance.now() - startedAt) * 100) / 100;
          this.logger.log(
            JSON.stringify({
              requestId,
              method,
              path: originalUrl,
              statusCode: response.statusCode,
              durationMs,
            }),
          );
        },
        error: () => {
          const durationMs = Math.round((performance.now() - startedAt) * 100) / 100;
          this.logger.warn(
            JSON.stringify({
              requestId,
              method,
              path: originalUrl,
              durationMs,
              outcome: 'error',
            }),
          );
        },
      }),
    );
  }
}
