import { EntityManager } from '@mikro-orm/postgresql';
import { Injectable } from '@nestjs/common';
import { HabitLog } from '../habits/entities/habit-log.entity.js';
import { Habit } from '../habits/entities/habit.entity.js';
import { toHabitDto, toHabitLogDto, type HabitSummaryDto } from '../habits/schemas/habit.schema.js';
import {
  buildHeatmapSeries,
  calculateStreaks,
  formatDateInTimezone,
  getTodayDateInTimezone,
  shiftDateString,
  type DailyActivityBreakdown,
} from '../habits/utils/streak.util.js';
import { Note } from '../notes/entities/note.entity.js';
import { NoteStatus } from '../notes/enums/note-status.enum.js';
import { toNoteDto } from '../notes/schemas/note.schema.js';
import type {
  DashboardHeatmapDto,
  DashboardOverviewDto,
  HeatmapQuery,
} from './schemas/dashboard.schema.js';

const OVERVIEW_NOTES_LIMIT = 5;

@Injectable()
export class DashboardService {
  constructor(private readonly em: EntityManager) {}

  async getOverview(userId: string, timezone: string): Promise<DashboardOverviewDto> {
    const todayDate = getTodayDateInTimezone(timezone);
    const weekStartDate = shiftDateString(todayDate, -6);

    const [activeHabits, allHabitLogs, allNotesMeta, pinnedNotes, recentNotes] = await Promise.all([
      this.em.find(Habit, { user: userId, isActive: true }, { orderBy: { createdAt: 'asc' } }),
      this.em.find(HabitLog, { user: userId }, { orderBy: { logDate: 'desc' } }),
      this.em.find(Note, { user: userId }, { fields: ['id', 'createdAt'] }),
      this.em.find(
        Note,
        { user: userId, isPinned: true, status: { $ne: NoteStatus.ARCHIVED } },
        { populate: ['tags'], orderBy: { updatedAt: 'desc' }, limit: OVERVIEW_NOTES_LIMIT },
      ),
      this.em.find(
        Note,
        { user: userId, status: { $ne: NoteStatus.ARCHIVED } },
        { populate: ['tags'], orderBy: { updatedAt: 'desc' }, limit: OVERVIEW_NOTES_LIMIT },
      ),
    ]);

    const logsByHabitId = new Map<string, HabitLog[]>();
    const activityDates = new Set<string>();
    let totalMinutesThisWeek = 0;

    for (const log of allHabitLogs) {
      activityDates.add(log.logDate);

      if (log.logDate >= weekStartDate && log.logDate <= todayDate) {
        totalMinutesThisWeek += log.durationMinutes ?? 0;
      }

      const habitId = log.habit.id;
      const list = logsByHabitId.get(habitId) ?? [];
      list.push(log);
      logsByHabitId.set(habitId, list);
    }

    for (const note of allNotesMeta) {
      activityDates.add(formatDateInTimezone(note.createdAt, timezone));
    }

    const { currentStreak, longestStreak } = calculateStreaks(activityDates, todayDate);

    const todayHabits: HabitSummaryDto[] = activeHabits.map((habit) => {
      const habitLogs = logsByHabitId.get(habit.id) ?? [];
      const todayLogEntity = habitLogs.find((log) => log.logDate === todayDate) ?? null;
      const habitStreaks = calculateStreaks(
        habitLogs.map((log) => log.logDate),
        todayDate,
      );

      return {
        ...toHabitDto(habit),
        completedToday: todayLogEntity !== null,
        todayLog: todayLogEntity ? toHabitLogDto(todayLogEntity, habit.id) : null,
        currentStreak: habitStreaks.currentStreak,
        longestStreak: habitStreaks.longestStreak,
        totalLogs: habitLogs.length,
      };
    });

    const completedTodayCount = todayHabits.filter((habit) => habit.completedToday).length;

    return {
      todayDate,
      timezone,
      stats: {
        currentStreak,
        longestStreak,
        totalNotes: allNotesMeta.length,
        activeHabitsCount: activeHabits.length,
        completedTodayCount,
        totalMinutesThisWeek,
      },
      todayHabits,
      pinnedNotes: pinnedNotes.map(toNoteDto),
      recentNotes: recentNotes.map(toNoteDto),
    };
  }

  async getHeatmap(
    userId: string,
    timezone: string,
    query: HeatmapQuery,
  ): Promise<DashboardHeatmapDto> {
    const todayDate = getTodayDateInTimezone(timezone);

    const [allHabitLogs, allNotesMeta] = await Promise.all([
      this.em.find(HabitLog, { user: userId }, { fields: ['id', 'logDate'] }),
      this.em.find(Note, { user: userId }, { fields: ['id', 'createdAt'] }),
    ]);

    const activityByDate = new Map<string, DailyActivityBreakdown>();

    for (const log of allHabitLogs) {
      const current = activityByDate.get(log.logDate) ?? { habitLogsCount: 0, notesCount: 0 };
      current.habitLogsCount += 1;
      activityByDate.set(log.logDate, current);
    }

    for (const note of allNotesMeta) {
      const noteDate = formatDateInTimezone(note.createdAt, timezone);
      const current = activityByDate.get(noteDate) ?? { habitLogsCount: 0, notesCount: 0 };
      current.notesCount += 1;
      activityByDate.set(noteDate, current);
    }

    const { currentStreak, longestStreak } = calculateStreaks(activityByDate.keys(), todayDate);
    const series = buildHeatmapSeries(activityByDate, todayDate, query.days);

    return {
      timezone,
      startDate: series.startDate,
      endDate: series.endDate,
      totalActivities: series.totalActivities,
      currentStreak,
      longestStreak,
      days: series.days,
    };
  }
}
