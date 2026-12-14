import { EntityManager } from '@mikro-orm/postgresql';
import { Test, type TestingModule } from '@nestjs/testing';
import { EntityNotFoundException } from '../../common/exceptions/domain.exception.js';
import { HabitLog } from './entities/habit-log.entity.js';
import { DEFAULT_HABIT_COLOR, Habit } from './entities/habit.entity.js';
import { HabitsService } from './habits.service.js';
import { getTodayDateInTimezone, shiftDateString } from './utils/streak.util.js';

function createHabitFixture(overrides: Partial<Habit> = {}): Habit {
  const habit = new Habit();
  habit.id = overrides.id ?? '44444444-4444-4444-8444-444444444444';
  habit.name = overrides.name ?? 'Coding 1 Jam';
  habit.description = overrides.description ?? null;
  habit.targetFrequency = overrides.targetFrequency ?? { type: 'DAILY' };
  habit.color = overrides.color ?? DEFAULT_HABIT_COLOR;
  habit.isActive = overrides.isActive ?? true;
  return habit;
}

function createLogFixture(habit: Habit, logDate: string, durationMinutes = 60): HabitLog {
  const log = new HabitLog();
  log.id = `log-${logDate}`;
  log.habit = habit;
  log.logDate = logDate;
  log.durationMinutes = durationMinutes;
  log.notes = null;
  return log;
}

describe('HabitsService', () => {
  let service: HabitsService;
  let emMock: {
    find: ReturnType<typeof vi.fn>;
    findOne: ReturnType<typeof vi.fn>;
    create: ReturnType<typeof vi.fn>;
    getReference: ReturnType<typeof vi.fn>;
    persist: ReturnType<typeof vi.fn>;
    remove: ReturnType<typeof vi.fn>;
    flush: ReturnType<typeof vi.fn>;
  };

  beforeEach(async () => {
    const flush = vi.fn().mockResolvedValue(undefined);
    emMock = {
      find: vi.fn(),
      findOne: vi.fn(),
      create: vi.fn((EntityClass, data: Record<string, unknown>) => {
        const instance = Object.assign(new EntityClass(), data);
        return instance;
      }),
      getReference: vi.fn((_entity, id: string) => ({ id })),
      persist: vi.fn().mockReturnValue({ flush }),
      remove: vi.fn().mockReturnValue({ flush }),
      flush,
    };

    const moduleRef: TestingModule = await Test.createTestingModule({
      providers: [HabitsService, { provide: EntityManager, useValue: emMock }],
    }).compile();

    service = moduleRef.get(HabitsService);
  });

  it('lists habits enriched with today status and streak metrics', async () => {
    const timezone = 'Asia/Jakarta';
    const today = getTodayDateInTimezone(timezone);
    const yesterday = shiftDateString(today, -1);
    const habit = createHabitFixture();

    emMock.find
      .mockResolvedValueOnce([habit])
      .mockResolvedValueOnce([
        createLogFixture(habit, today, 45),
        createLogFixture(habit, yesterday, 30),
      ]);

    const result = await service.listByUser('user-1', timezone);

    expect(result).toHaveLength(1);
    expect(result[0]).toEqual(
      expect.objectContaining({
        id: habit.id,
        completedToday: true,
        currentStreak: 2,
        longestStreak: 2,
        totalLogs: 2,
      }),
    );
    expect(result[0].todayLog?.durationMinutes).toBe(45);
  });

  it('creates a new check-in or updates an existing one idempotently', async () => {
    const habit = createHabitFixture();
    const existingLog = createLogFixture(habit, '2026-12-14', 30);

    emMock.findOne.mockResolvedValueOnce(habit).mockResolvedValueOnce(null);
    const created = await service.checkIn('user-1', habit.id, 'Asia/Jakarta', {
      logDate: '2026-12-14',
      durationMinutes: 60,
      notes: 'Finished NestJS module',
    });

    expect(created.logDate).toBe('2026-12-14');
    expect(created.durationMinutes).toBe(60);

    emMock.findOne.mockResolvedValueOnce(habit).mockResolvedValueOnce(existingLog);
    const updated = await service.checkIn('user-1', habit.id, 'Asia/Jakarta', {
      logDate: '2026-12-14',
      durationMinutes: 90,
    });

    expect(updated.durationMinutes).toBe(90);
    expect(emMock.flush).toHaveBeenCalled();
  });

  it('throws EntityNotFoundException when removing a missing check-in', async () => {
    const habit = createHabitFixture();
    emMock.findOne.mockResolvedValueOnce(habit).mockResolvedValueOnce(null);

    await expect(service.uncheckIn('user-1', habit.id, '2026-12-14')).rejects.toThrow(
      EntityNotFoundException,
    );
  });
});
