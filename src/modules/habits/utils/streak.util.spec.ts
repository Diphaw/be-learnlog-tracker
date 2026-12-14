import {
  buildHeatmapSeries,
  calculateStreaks,
  formatDateInTimezone,
  shiftDateString,
} from './streak.util.js';

describe('streak.util', () => {
  it('formats dates accurately in the user timezone', () => {
    const utcLateNight = new Date('2026-12-14T18:30:00.000Z');
    expect(formatDateInTimezone(utcLateNight, 'UTC')).toBe('2026-12-14');
    // Asia/Jakarta is UTC+7 -> next calendar day
    expect(formatDateInTimezone(utcLateNight, 'Asia/Jakarta')).toBe('2026-12-15');
  });

  it('shifts calendar dates across month and leap-year boundaries', () => {
    expect(shiftDateString('2026-03-01', -1)).toBe('2026-02-28');
    expect(shiftDateString('2024-03-01', -1)).toBe('2024-02-29');
    expect(shiftDateString('2026-12-31', 1)).toBe('2027-01-01');
  });

  it('computes current and longest streaks when checked in today', () => {
    const result = calculateStreaks(
      ['2026-12-01', '2026-12-02', '2026-12-03', '2026-12-04', '2026-12-13', '2026-12-14'],
      '2026-12-14',
    );

    expect(result).toEqual({
      currentStreak: 2,
      longestStreak: 4,
    });
  });

  it('keeps current streak alive if latest activity was yesterday', () => {
    const result = calculateStreaks(['2026-12-11', '2026-12-12', '2026-12-13'], '2026-12-14');

    expect(result).toEqual({
      currentStreak: 3,
      longestStreak: 3,
    });
  });

  it('resets current streak to 0 when gap exceeds 1 day', () => {
    const result = calculateStreaks(['2026-12-10', '2026-12-11', '2026-12-12'], '2026-12-14');

    expect(result).toEqual({
      currentStreak: 0,
      longestStreak: 3,
    });
  });

  it('builds contiguous heatmap series with accurate levels and totals', () => {
    const map = new Map([
      ['2026-12-12', { habitLogsCount: 1, notesCount: 0 }],
      ['2026-12-14', { habitLogsCount: 2, notesCount: 2 }],
    ]);

    const heatmap = buildHeatmapSeries(map, '2026-12-14', 3);

    expect(heatmap.startDate).toBe('2026-12-12');
    expect(heatmap.endDate).toBe('2026-12-14');
    expect(heatmap.totalActivities).toBe(5);
    expect(heatmap.days).toEqual([
      { date: '2026-12-12', count: 1, habitLogsCount: 1, notesCount: 0, level: 1 },
      { date: '2026-12-13', count: 0, habitLogsCount: 0, notesCount: 0, level: 0 },
      { date: '2026-12-14', count: 4, habitLogsCount: 2, notesCount: 2, level: 3 },
    ]);
  });
});
