import { CurrentUser } from '@nestjs/authentication';
import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { ResponseMessage } from '../../common/decorators/response-message.decorator.js';
import { BEARER_AUTH_NAME } from '../../common/openapi/setup-api-docs.js';
import { isoDateParamSchema, uuidParamSchema } from '../../common/schemas/uuid-param.schema.js';
import type { AuthUser } from '../auth/types/auth-user.type.js';
import { HabitsService } from './habits.service.js';
import {
  checkInHabitSchema,
  createHabitSchema,
  listHabitLogsQuerySchema,
  listHabitsQuerySchema,
  updateHabitSchema,
  type CheckInHabitInput,
  type CreateHabitInput,
  type HabitDetailDto,
  type HabitDto,
  type HabitLogDto,
  type HabitSummaryDto,
  type ListHabitLogsQuery,
  type ListHabitsQuery,
  type UpdateHabitInput,
} from './schemas/habit.schema.js';

@ApiTags('Habits')
@ApiBearerAuth(BEARER_AUTH_NAME)
@Controller({ path: 'habits', version: '1' })
export class HabitsController {
  constructor(private readonly habitsService: HabitsService) {}

  @Get()
  @ResponseMessage('HABITS_FETCHED', 'Habits Fetched')
  @ApiOperation({ summary: 'List user habits with today status and streak metrics' })
  async list(
    @CurrentUser() user: AuthUser,
    @Query({ schema: listHabitsQuerySchema }) query: ListHabitsQuery,
  ): Promise<HabitSummaryDto[]> {
    return this.habitsService.listByUser(user.id, user.timezone, query);
  }

  @Post()
  @ResponseMessage('HABIT_CREATED', 'Habit Created')
  @ApiOperation({ summary: 'Create a new learning habit' })
  async create(
    @CurrentUser() user: AuthUser,
    @Body({ schema: createHabitSchema }) body: CreateHabitInput,
  ): Promise<HabitDto> {
    return this.habitsService.create(user.id, body);
  }

  @Get(':id')
  @ResponseMessage('HABIT_FETCHED', 'Habit Fetched')
  @ApiOperation({ summary: 'Get habit detail, streaks, total minutes, and recent check-ins' })
  async findOne(
    @CurrentUser() user: AuthUser,
    @Param('id', { schema: uuidParamSchema }) id: string,
  ): Promise<HabitDetailDto> {
    return this.habitsService.findOneWithStats(user.id, id, user.timezone);
  }

  @Patch(':id')
  @ResponseMessage('HABIT_UPDATED', 'Habit Updated')
  @ApiOperation({ summary: 'Update a learning habit' })
  async update(
    @CurrentUser() user: AuthUser,
    @Param('id', { schema: uuidParamSchema }) id: string,
    @Body({ schema: updateHabitSchema }) body: UpdateHabitInput,
  ): Promise<HabitDto> {
    return this.habitsService.update(user.id, id, body);
  }

  @Delete(':id')
  @ResponseMessage('HABIT_DELETED', 'Habit Deleted')
  @ApiOperation({ summary: 'Soft-delete a learning habit' })
  async remove(
    @CurrentUser() user: AuthUser,
    @Param('id', { schema: uuidParamSchema }) id: string,
  ): Promise<void> {
    await this.habitsService.remove(user.id, id);
  }

  @Post(':id/check-in')
  @HttpCode(HttpStatus.OK)
  @ResponseMessage('HABIT_CHECKED_IN', 'Habit Check-In Saved')
  @ApiOperation({ summary: 'Record or update a daily check-in for a habit' })
  async checkIn(
    @CurrentUser() user: AuthUser,
    @Param('id', { schema: uuidParamSchema }) id: string,
    @Body({ schema: checkInHabitSchema }) body: CheckInHabitInput,
  ): Promise<HabitLogDto> {
    return this.habitsService.checkIn(user.id, id, user.timezone, body);
  }

  @Delete(':id/check-in/:logDate')
  @ResponseMessage('HABIT_CHECK_IN_REMOVED', 'Habit Check-In Removed')
  @ApiOperation({ summary: 'Remove a habit check-in for a specific YYYY-MM-DD date' })
  async uncheckIn(
    @CurrentUser() user: AuthUser,
    @Param('id', { schema: uuidParamSchema }) id: string,
    @Param('logDate', { schema: isoDateParamSchema }) logDate: string,
  ): Promise<void> {
    await this.habitsService.uncheckIn(user.id, id, logDate);
  }

  @Get(':id/logs')
  @ResponseMessage('HABIT_LOGS_FETCHED', 'Habit Logs Fetched')
  @ApiOperation({ summary: 'List check-in logs for a habit (optional from/to date filter)' })
  async listLogs(
    @CurrentUser() user: AuthUser,
    @Param('id', { schema: uuidParamSchema }) id: string,
    @Query({ schema: listHabitLogsQuerySchema }) query: ListHabitLogsQuery,
  ): Promise<HabitLogDto[]> {
    return this.habitsService.listLogs(user.id, id, query);
  }
}
