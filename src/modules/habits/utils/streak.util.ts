import { DEFAULT_USER_TIMEZONE } from '../../users/entities/user.entity.js';

export interface StreakSummary {
  currentStreak: number;
  longestStreak: number;
}

export interface DailyActivityBreakdown {
  habitLogsCount: number;
  notesCount: number;
}

export interface HeatmapDay {
  date: string;
  count: number;
  habitLogsCount: number;
  notesCount: number;
  level: 0 | 1 | 2 | 3 | 4;
}

const MS_PER_DAY = 86_400_000;

/**
 * Formats a `Date` into `YYYY-MM-DD` in the given IANA timezone.
 */
export function formatDateInTimezone(date: Date, timezone: string = DEFAULT_USER_TIMEZONE): string {
  try {
    return new Intl.DateTimeFormat('en-CA', {
      timeZone: timezone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(date);
  } catch {
    return new Intl.DateTimeFormat('en-CA', {
      timeZone: DEFAULT_USER_TIMEZONE,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(date);
  }
}

export function getTodayDateInTimezone(
  timezone: string = DEFAULT_USER_TIMEZONE,
  now: Date = new Date(),
): string {
  return formatDateInTimezone(now, timezone);
}

/**
 * Shifts a `YYYY-MM-DD` calendar date by `deltaDays` without local DST artifacts.
 */
export function shiftDateString(dateStr: string, deltaDays: number): string {
  const [year, month, day] = dateStr.split('-').map(Number);
  const utcMs = Date.UTC(year, month - 1, day) + deltaDays * MS_PER_DAY;
  const shifted = new Date(utcMs);

  const y = shifted.getUTCFullYear();
  const m = String(shifted.getUTCMonth() + 1).padStart(2, '0');
  const d = String(shifted.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function diffDays(earlierDateStr: string, laterDateStr: string): number {
  const [y1, m1, d1] = earlierDateStr.split('-').map(Number);
  const [y2, m2, d2] = laterDateStr.split('-').map(Number);
  return Math.round((Date.UTC(y2, m2 - 1, d2) - Date.UTC(y1, m1 - 1, d1)) / MS_PER_DAY);
}

/**
 * Calculates Current Streak (consecutive days ending on `todayDate` or `yesterday`)
 * and Longest Streak across all unique activity dates.
 */
export function calculateStreaks(dates: Iterable<string>, todayDate: string): StreakSummary {
  const uniqueAsc = [...new Set(dates)].filter((d) => d <= todayDate).toSorted();

  if (uniqueAsc.length === 0) {
    return { currentStreak: 0, longestStreak: 0 };
  }

  let longestStreak = 1;
  let running = 1;

  for (let i = 1; i < uniqueAsc.length; i += 1) {
    if (diffDays(uniqueAsc[i - 1], uniqueAsc[i]) === 1) {
      running += 1;
      if (running > longestStreak) {
        longestStreak = running;
      }
    } else {
      running = 1;
    }
  }

  const yesterdayDate = shiftDateString(todayDate, -1);
  const latestDate = uniqueAsc[uniqueAsc.length - 1];

  if (latestDate !== todayDate && latestDate !== yesterdayDate) {
    return { currentStreak: 0, longestStreak };
  }

  let currentStreak = 1;
  for (let i = uniqueAsc.length - 1; i > 0; i -= 1) {
    if (diffDays(uniqueAsc[i - 1], uniqueAsc[i]) === 1) {
      currentStreak += 1;
    } else {
      break;
    }
  }

  return { currentStreak, longestStreak };
}

export function computeHeatmapLevel(count: number): 0 | 1 | 2 | 3 | 4 {
  if (count <= 0) {
    return 0;
  }
  if (count === 1) {
    return 1;
  }
  if (count <= 3) {
    return 2;
  }
  if (count <= 5) {
    return 3;
  }
  return 4;
}

export function buildHeatmapSeries(
  activityByDate: Map<string, DailyActivityBreakdown>,
  todayDate: string,
  days: number,
): { startDate: string; endDate: string; totalActivities: number; days: HeatmapDay[] } {
  const startDate = shiftDateString(todayDate, -(days - 1));
  const series: HeatmapDay[] = [];
  let totalActivities = 0;

  for (let offset = 0; offset < days; offset += 1) {
    const date = shiftDateString(startDate, offset);
    const entry = activityByDate.get(date);
    const habitLogsCount = entry?.habitLogsCount ?? 0;
    const notesCount = entry?.notesCount ?? 0;
    const count = habitLogsCount + notesCount;
    totalActivities += count;

    series.push({
      date,
      count,
      habitLogsCount,
      notesCount,
      level: computeHeatmapLevel(count),
    });
  }

  return {
    startDate,
    endDate: todayDate,
    totalActivities,
    days: series,
  };
}
