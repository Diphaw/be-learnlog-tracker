import { MikroORM } from '@mikro-orm/core';
import { Public } from '@nestjs/authentication';
import { Controller, Get, HttpStatus, ServiceUnavailableException } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { ERROR_CODES } from '../../common/constants/error-codes.constant.js';
import { ResponseMessage } from '../../common/decorators/response-message.decorator.js';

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

@ApiTags('Health')
@Public()
@Controller({ path: 'health', version: '1' })
export class HealthController {
  constructor(private readonly orm: MikroORM) {}

  @Get()
  @ResponseMessage('HEALTH_OK', 'Service Healthy')
  @ApiOperation({ summary: 'Check service liveness' })
  checkLiveness(): LivenessResponse {
    return {
      status: 'ok',
      uptimeSeconds: Math.floor(process.uptime()),
    };
  }

  @Get('ready')
  @ResponseMessage('HEALTH_READY', 'Service Ready')
  @ApiOperation({ summary: 'Check service and database readiness' })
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
