import { z } from 'zod';
import type { HabitSummaryDto } from '../../habits/schemas/habit.schema.js';
import type { HeatmapDay } from '../../habits/utils/streak.util.js';
import type { NoteDto } from '../../notes/schemas/note.schema.js';

export const heatmapQuerySchema = z.object({
  days: z.coerce.number().int().min(7).max(365).default(365),
});

export type HeatmapQuery = z.infer<typeof heatmapQuerySchema>;

export interface DashboardStatsDto {
  currentStreak: number;
  longestStreak: number;
  totalNotes: number;
  activeHabitsCount: number;
  completedTodayCount: number;
  totalMinutesThisWeek: number;
}

export interface DashboardOverviewDto {
  todayDate: string;
  timezone: string;
  stats: DashboardStatsDto;
  todayHabits: HabitSummaryDto[];
  pinnedNotes: NoteDto[];
  recentNotes: NoteDto[];
}

export interface DashboardHeatmapDto {
  timezone: string;
  startDate: string;
  endDate: string;
  totalActivities: number;
  currentStreak: number;
  longestStreak: number;
  days: HeatmapDay[];
}
