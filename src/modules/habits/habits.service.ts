import type { FilterQuery } from '@mikro-orm/core';
import { EntityManager } from '@mikro-orm/postgresql';
import { Injectable } from '@nestjs/common';
import { EntityNotFoundException } from '../../common/exceptions/domain.exception.js';
import { User } from '../users/entities/user.entity.js';
import { HabitLog } from './entities/habit-log.entity.js';
import { Habit } from './entities/habit.entity.js';
import {
  toHabitDto,
  toHabitLogDto,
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
import { calculateStreaks, getTodayDateInTimezone, shiftDateString } from './utils/streak.util.js';

@Injectable()
export class HabitsService {
  constructor(private readonly em: EntityManager) {}

  async listByUser(
    userId: string,
    timezone: string,
    query: ListHabitsQuery = {},
  ): Promise<HabitSummaryDto[]> {
    const where: FilterQuery<Habit> = { user: userId };
    if (query.isActive !== undefined) {
      where.isActive = query.isActive;
    }

    const habits = await this.em.find(Habit, where, {
      orderBy: [{ isActive: 'desc' }, { createdAt: 'asc' }],
    });

    if (habits.length === 0) {
      return [];
    }

    const todayDate = getTodayDateInTimezone(timezone);
    const habitIds = habits.map((habit) => habit.id);
    const logs = await this.em.find(
      HabitLog,
      { user: userId, habit: { $in: habitIds } },
      { orderBy: { logDate: 'desc' } },
    );

    const logsByHabitId = new Map<string, HabitLog[]>();
    for (const log of logs) {
      const id = log.habit.id;
      const list = logsByHabitId.get(id) ?? [];
      list.push(log);
      logsByHabitId.set(id, list);
    }

    return habits.map((habit) => {
      const habitLogs = logsByHabitId.get(habit.id) ?? [];
      const todayLogEntity = habitLogs.find((log) => log.logDate === todayDate) ?? null;
      const { currentStreak, longestStreak } = calculateStreaks(
        habitLogs.map((log) => log.logDate),
        todayDate,
      );

      return {
        ...toHabitDto(habit),
        completedToday: todayLogEntity !== null,
        todayLog: todayLogEntity ? toHabitLogDto(todayLogEntity, habit.id) : null,
        currentStreak,
        longestStreak,
        totalLogs: habitLogs.length,
      };
    });
  }

  async findOneWithStats(
    userId: string,
    habitId: string,
    timezone: string,
  ): Promise<HabitDetailDto> {
    const habit = await this.findOwnedHabitOrFail(userId, habitId);
    const todayDate = getTodayDateInTimezone(timezone);

    const logs = await this.em.find(
      HabitLog,
      { user: userId, habit: habit.id },
      { orderBy: { logDate: 'desc' } },
    );

    const todayLogEntity = logs.find((log) => log.logDate === todayDate) ?? null;
    const { currentStreak, longestStreak } = calculateStreaks(
      logs.map((log) => log.logDate),
      todayDate,
    );

    const totalMinutes = logs.reduce((sum, log) => sum + (log.durationMinutes ?? 0), 0);
    const recentCutoff = shiftDateString(todayDate, -89);
    const recentLogs = logs
      .filter((log) => log.logDate >= recentCutoff)
      .map((log) => toHabitLogDto(log, habit.id));

    return {
      ...toHabitDto(habit),
      completedToday: todayLogEntity !== null,
      todayLog: todayLogEntity ? toHabitLogDto(todayLogEntity, habit.id) : null,
      currentStreak,
      longestStreak,
      totalLogs: logs.length,
      totalMinutes,
      recentLogs,
    };
  }

  async create(userId: string, input: CreateHabitInput): Promise<HabitDto> {
    const habit = this.em.create(Habit, {
      user: this.em.getReference(User, userId),
      name: input.name,
      description: input.description ?? null,
      targetFrequency: input.targetFrequency,
      color: input.color,
      isActive: input.isActive,
    });

    await this.em.persist(habit).flush();
    return toHabitDto(habit);
  }

  async update(userId: string, habitId: string, input: UpdateHabitInput): Promise<HabitDto> {
    const habit = await this.findOwnedHabitOrFail(userId, habitId);

    if (input.name !== undefined) {
      habit.name = input.name;
    }
    if (input.description !== undefined) {
      habit.description = input.description;
    }
    if (input.targetFrequency !== undefined) {
      habit.targetFrequency = input.targetFrequency;
    }
    if (input.color !== undefined) {
      habit.color = input.color;
    }
    if (input.isActive !== undefined) {
      habit.isActive = input.isActive;
    }

    await this.em.flush();
    return toHabitDto(habit);
  }

  async remove(userId: string, habitId: string): Promise<void> {
    const habit = await this.findOwnedHabitOrFail(userId, habitId);
    habit.softDelete();
    await this.em.flush();
  }

  async checkIn(
    userId: string,
    habitId: string,
    timezone: string,
    input: CheckInHabitInput,
  ): Promise<HabitLogDto> {
    const habit = await this.findOwnedHabitOrFail(userId, habitId);
    const logDate = input.logDate ?? getTodayDateInTimezone(timezone);

    const existing = await this.em.findOne(HabitLog, {
      habit: habit.id,
      user: userId,
      logDate,
    });

    if (existing) {
      if (input.durationMinutes !== undefined) {
        existing.durationMinutes = input.durationMinutes;
      }
      if (input.notes !== undefined) {
        existing.notes = input.notes;
      }
      await this.em.flush();
      return toHabitLogDto(existing, habit.id);
    }

    const log = this.em.create(HabitLog, {
      habit,
      user: this.em.getReference(User, userId),
      logDate,
      durationMinutes: input.durationMinutes ?? null,
      notes: input.notes ?? null,
    });

    await this.em.persist(log).flush();
    return toHabitLogDto(log, habit.id);
  }

  async uncheckIn(userId: string, habitId: string, logDate: string): Promise<void> {
    await this.findOwnedHabitOrFail(userId, habitId);

    const existing = await this.em.findOne(HabitLog, {
      habit: habitId,
      user: userId,
      logDate,
    });

    if (!existing) {
      throw new EntityNotFoundException('HabitLog', `${habitId}@${logDate}`);
    }

    await this.em.remove(existing).flush();
  }

  async listLogs(
    userId: string,
    habitId: string,
    query: ListHabitLogsQuery = {},
  ): Promise<HabitLogDto[]> {
    await this.findOwnedHabitOrFail(userId, habitId);

    const dateFilter: { $gte?: string; $lte?: string } = {};
    if (query.from) {
      dateFilter.$gte = query.from;
    }
    if (query.to) {
      dateFilter.$lte = query.to;
    }

    const where: FilterQuery<HabitLog> = {
      user: userId,
      habit: habitId,
      ...(Object.keys(dateFilter).length > 0 ? { logDate: dateFilter } : {}),
    };

    const logs = await this.em.find(HabitLog, where, { orderBy: { logDate: 'desc' } });
    return logs.map((log) => toHabitLogDto(log, habitId));
  }

  private async findOwnedHabitOrFail(userId: string, habitId: string): Promise<Habit> {
    const habit = await this.em.findOne(Habit, { id: habitId, user: userId });
    if (!habit) {
      throw new EntityNotFoundException('Habit', habitId);
    }

    return habit;
  }
}
