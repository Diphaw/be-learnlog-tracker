import { CurrentUser } from '@nestjs/authentication';
import { Controller, Get, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { ResponseMessage } from '../../common/decorators/response-message.decorator.js';
import { BEARER_AUTH_NAME } from '../../common/openapi/setup-api-docs.js';
import type { AuthUser } from '../auth/types/auth-user.type.js';
import { DashboardService } from './dashboard.service.js';
import {
  heatmapQuerySchema,
  type DashboardHeatmapDto,
  type DashboardOverviewDto,
  type HeatmapQuery,
} from './schemas/dashboard.schema.js';

@ApiTags('Dashboard')
@ApiBearerAuth(BEARER_AUTH_NAME)
@Controller({ path: 'dashboard', version: '1' })
export class DashboardController {
  constructor(private readonly dashboardService: DashboardService) {}

  @Get('overview')
  @ResponseMessage('DASHBOARD_OVERVIEW_FETCHED', 'Dashboard Overview Fetched')
  @ApiOperation({
    summary: 'Get dashboard overview (streaks, today habits, pinned & recent notes)',
  })
  async getOverview(@CurrentUser() user: AuthUser): Promise<DashboardOverviewDto> {
    return this.dashboardService.getOverview(user.id, user.timezone);
  }

  @Get('heatmap')
  @ResponseMessage('DASHBOARD_HEATMAP_FETCHED', 'Contribution Heatmap Fetched')
  @ApiOperation({
    summary: 'Get daily learning activity heatmap (habit check-ins + notes created)',
  })
  async getHeatmap(
    @CurrentUser() user: AuthUser,
    @Query({ schema: heatmapQuerySchema }) query: HeatmapQuery,
  ): Promise<DashboardHeatmapDto> {
    return this.dashboardService.getHeatmap(user.id, user.timezone, query);
  }
}
