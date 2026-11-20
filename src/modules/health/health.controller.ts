import { MikroORM } from '@mikro-orm/core';
import { Controller, Get, HttpStatus, ServiceUnavailableException } from '@nestjs/common';
import { ERROR_CODES } from '../../common/constants/error-codes.constant.js';

export interface LivenessResponse {
  status: 'ok';
  uptimeSeconds: number;
}

export interface ReadinessResponse {
  status: 'ready';
  checks: {
    database: 'up';
  };
}

@Controller({ path: 'health', version: '1' })
export class HealthController {
  constructor(private readonly orm: MikroORM) {}

  @Get()
  checkLiveness(): LivenessResponse {
    return {
      status: 'ok',
      uptimeSeconds: Math.floor(process.uptime()),
    };
  }

  @Get('ready')
  async checkReadiness(): Promise<ReadinessResponse> {
    const isConnected = await this.orm.isConnected();

    if (!isConnected) {
      throw new ServiceUnavailableException({
        code: ERROR_CODES.DATABASE_ERROR,
        message: 'Database connection is unavailable',
        details: {
          database: 'down',
          statusCode: HttpStatus.SERVICE_UNAVAILABLE,
        },
      });
    }

    return {
      status: 'ready',
      checks: {
        database: 'up',
      },
    };
  }
}
