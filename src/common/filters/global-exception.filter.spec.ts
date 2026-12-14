import {
  ForeignKeyConstraintViolationException,
  NotFoundError,
  UniqueConstraintViolationException,
} from '@mikro-orm/core';
import { RefreshTokenError } from '@nestjs/authentication';
import { BadRequestException, HttpStatus, type ArgumentsHost } from '@nestjs/common';
import { ERROR_CODES } from '../constants/error-codes.constant.js';
import { EntityNotFoundException } from '../exceptions/domain.exception.js';
import { GlobalExceptionFilter } from './global-exception.filter.js';

function createMockHost(requestId = 'req-test-123', originalUrl = '/api/v1/items') {
  const json = vi.fn();
  const status = vi.fn().mockReturnValue({ json });

  const host = {
    switchToHttp: () => ({
      getRequest: () => ({
        requestId,
        method: 'POST',
        originalUrl,
      }),
      getResponse: () => ({ status }),
    }),
  } as unknown as ArgumentsHost;

  return { host, status, json };
}

describe('GlobalExceptionFilter', () => {
  const filter = new GlobalExceptionFilter();

  it('formats DomainException with explicit code and status', () => {
    const { host, status, json } = createMockHost();

    filter.catch(new EntityNotFoundException('LearnLog', 'abc-123'), host);

    expect(status).toHaveBeenCalledWith(HttpStatus.NOT_FOUND);
    expect(json).toHaveBeenCalledWith({
      statusCode: HttpStatus.NOT_FOUND,
      code: ERROR_CODES.NOT_FOUND,
      message: 'LearnLog with identifier "abc-123" was not found',
    });
  });

  it('preserves structured field validation errors', () => {
    const { host, status, json } = createMockHost();

    filter.catch(
      new BadRequestException({
        code: ERROR_CODES.VALIDATION_ERROR,
        message: 'Request validation failed',
        details: [{ field: 'title', message: 'Required' }],
      }),
      host,
    );

    expect(status).toHaveBeenCalledWith(HttpStatus.BAD_REQUEST);
    expect(json).toHaveBeenCalledWith({
      statusCode: HttpStatus.BAD_REQUEST,
      code: ERROR_CODES.VALIDATION_ERROR,
      message: 'Request validation failed',
      errors: [{ field: 'title', message: 'Required' }],
    });
  });

  it('maps MikroORM UniqueConstraintViolationException to 409 CONFLICT', () => {
    const { host, status, json } = createMockHost();

    filter.catch(new UniqueConstraintViolationException(new Error('duplicate key')), host);

    expect(status).toHaveBeenCalledWith(HttpStatus.CONFLICT);
    expect(json).toHaveBeenCalledWith(
      expect.objectContaining({
        statusCode: HttpStatus.CONFLICT,
        code: ERROR_CODES.CONFLICT,
      }),
    );
  });

  it('maps MikroORM ForeignKeyConstraintViolationException to 422 UNPROCESSABLE_ENTITY', () => {
    const { host, status, json } = createMockHost();

    filter.catch(new ForeignKeyConstraintViolationException(new Error('fk violation')), host);

    expect(status).toHaveBeenCalledWith(HttpStatus.UNPROCESSABLE_ENTITY);
    expect(json).toHaveBeenCalledWith(
      expect.objectContaining({
        statusCode: HttpStatus.UNPROCESSABLE_ENTITY,
        code: ERROR_CODES.UNPROCESSABLE_ENTITY,
      }),
    );
  });

  it('maps MikroORM NotFoundError to 404 NOT_FOUND', () => {
    const { host, status, json } = createMockHost();

    filter.catch(new NotFoundError('Entity not found'), host);

    expect(status).toHaveBeenCalledWith(HttpStatus.NOT_FOUND);
    expect(json).toHaveBeenCalledWith(
      expect.objectContaining({
        statusCode: HttpStatus.NOT_FOUND,
        code: ERROR_CODES.NOT_FOUND,
      }),
    );
  });

  it('maps @nestjs/authentication RefreshTokenError to 401 UNAUTHORIZED', () => {
    const { host, status, json } = createMockHost();

    filter.catch(new RefreshTokenError('reused'), host);

    expect(status).toHaveBeenCalledWith(HttpStatus.UNAUTHORIZED);
    expect(json).toHaveBeenCalledWith(
      expect.objectContaining({
        statusCode: HttpStatus.UNAUTHORIZED,
        code: expect.any(String),
      }),
    );
  });

  it('masks unexpected errors as 500 INTERNAL_SERVER_ERROR without leaking details', () => {
    const { host, status, json } = createMockHost();

    filter.catch(new Error('sensitive internal stack message'), host);

    expect(status).toHaveBeenCalledWith(HttpStatus.INTERNAL_SERVER_ERROR);
    expect(json).toHaveBeenCalledWith({
      statusCode: HttpStatus.INTERNAL_SERVER_ERROR,
      code: ERROR_CODES.INTERNAL_SERVER_ERROR,
      message: 'An unexpected internal error occurred',
    });
  });
});
