import { EntityManager } from '@mikro-orm/postgresql';
import { Test, type TestingModule } from '@nestjs/testing';
import { HabitLog } from '../habits/entities/habit-log.entity.js';
import { Habit } from '../habits/entities/habit.entity.js';
import { getTodayDateInTimezone, shiftDateString } from '../habits/utils/streak.util.js';
import { Note } from '../notes/entities/note.entity.js';
import { DashboardService } from './dashboard.service.js';

describe('DashboardService', () => {
  let service: DashboardService;
  let emMock: { find: ReturnType<typeof vi.fn> };

  beforeEach(async () => {
    emMock = { find: vi.fn() };

    const moduleRef: TestingModule = await Test.createTestingModule({
      providers: [DashboardService, { provide: EntityManager, useValue: emMock }],
    }).compile();

    service = moduleRef.get(DashboardService);
  });

  it('aggregates overview stats, today habits, and streaks across habit logs and notes', async () => {
    const timezone = 'Asia/Jakarta';
    const today = getTodayDateInTimezone(timezone);
    const yesterday = shiftDateString(today, -1);

    const habit = new Habit();
    habit.id = 'habit-1';
    habit.name = 'Read Docs';

    const logToday = new HabitLog();
    logToday.id = 'log-1';
    logToday.habit = habit;
    logToday.logDate = today;
    logToday.durationMinutes = 45;

    const noteYesterday = new Note();
    noteYesterday.id = 'note-1';
    noteYesterday.title = 'Postgres Indexing';
    noteYesterday.content = 'B-Tree vs GIN';
    noteYesterday.isPinned = true;
    noteYesterday.createdAt = new Date(`${yesterday}T05:00:00.000Z`);
    noteYesterday.tags = {
      isInitialized: () => true,
      getItems: () => [],
    } as unknown as Note['tags'];

    emMock.find
      .mockResolvedValueOnce([habit])
      .mockResolvedValueOnce([logToday])
      .mockResolvedValueOnce([{ id: noteYesterday.id, createdAt: noteYesterday.createdAt }])
      .mockResolvedValueOnce([noteYesterday])
      .mockResolvedValueOnce([noteYesterday]);

    const overview = await service.getOverview('user-1', timezone);

    expect(overview.todayDate).toBe(today);
    expect(overview.stats).toEqual({
      currentStreak: 2,
      longestStreak: 2,
      totalNotes: 1,
      activeHabitsCount: 1,
      completedTodayCount: 1,
      totalMinutesThisWeek: 45,
    });
    expect(overview.todayHabits[0].completedToday).toBe(true);
    expect(overview.pinnedNotes).toHaveLength(1);
    expect(overview.recentNotes).toHaveLength(1);
  });

  it('builds 30-day contribution heatmap combining habit logs and created notes', async () => {
    const timezone = 'Asia/Jakarta';
    const today = getTodayDateInTimezone(timezone);

    emMock.find
      .mockResolvedValueOnce([
        { id: 'l1', logDate: today },
        { id: 'l2', logDate: today },
      ])
      .mockResolvedValueOnce([{ id: 'n1', createdAt: new Date() }]);

    const heatmap = await service.getHeatmap('user-1', timezone, { days: 30 });

    expect(heatmap.days).toHaveLength(30);
    expect(heatmap.totalActivities).toBe(3);
    expect(heatmap.currentStreak).toBe(1);
    const todayCell = heatmap.days[heatmap.days.length - 1];
    expect(todayCell).toEqual({
      date: today,
      count: 3,
      habitLogsCount: 2,
      notesCount: 1,
      level: 2,
    });
  });
});
