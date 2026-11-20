import { MikroORM } from '@mikro-orm/core';
import { ServiceUnavailableException } from '@nestjs/common';
import { Test, type TestingModule } from '@nestjs/testing';
import { HealthController } from './health.controller.js';

describe('HealthController', () => {
  let controller: HealthController;
  let ormMock: { isConnected: ReturnType<typeof vi.fn> };

  beforeEach(async () => {
    ormMock = {
      isConnected: vi.fn(),
    };

    const moduleRef: TestingModule = await Test.createTestingModule({
      controllers: [HealthController],
      providers: [
        {
          provide: MikroORM,
          useValue: ormMock,
        },
      ],
    }).compile();

    controller = moduleRef.get(HealthController);
  });

  describe('checkLiveness', () => {
    it('returns ok status and non-negative uptime', () => {
      const result = controller.checkLiveness();

      expect(result.status).toBe('ok');
      expect(result.uptimeSeconds).toBeGreaterThanOrEqual(0);
    });
  });

  describe('checkReadiness', () => {
    it('returns ready status when database is connected', async () => {
      ormMock.isConnected.mockResolvedValue(true);

      await expect(controller.checkReadiness()).resolves.toEqual({
        status: 'ready',
        checks: {
          database: 'up',
        },
      });
    });

    it('throws ServiceUnavailableException when database is disconnected', async () => {
      ormMock.isConnected.mockResolvedValue(false);

      await expect(controller.checkReadiness()).rejects.toThrow(ServiceUnavailableException);
    });
  });
});
