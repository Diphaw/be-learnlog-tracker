import { randomUUID } from 'node:crypto';
import { Injectable, type NestMiddleware } from '@nestjs/common';
import type { NextFunction, Response } from 'express';
import { HEADER_REQUEST_ID } from '../constants/headers.constant.js';
import type { RequestWithContext } from '../interceptors/request-context.interceptor.js';

/**
 * Attaches a correlation ID (`X-Request-Id`) at the earliest middleware layer
 * so even unrouted 404s and guard rejections carry a consistent request ID.
 */
@Injectable()
export class RequestIdMiddleware implements NestMiddleware {
  use(request: RequestWithContext, response: Response, next: NextFunction): void {
    const incoming = request.header(HEADER_REQUEST_ID);
    const requestId = incoming && incoming.trim().length > 0 ? incoming.trim() : randomUUID();

    request.requestId = requestId;
    response.setHeader(HEADER_REQUEST_ID, requestId);

    next();
  }
}
