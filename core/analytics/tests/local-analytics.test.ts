import { describe, expect, it, beforeEach } from 'vitest';
import { createEventId, createLearnerId } from '@cognilearn/shared';
import {
  LocalAnalyticsService,
  InMemoryAnalyticsRepository,
  type AnalyticsEventInput,
} from '../src/index.js';

const LEARNER_ID = createLearnerId('a1b2c3d4-e5f6-4789-a012-3456789abcde');

function sessionCompleted(
  date: string,
  minutes: number,
  overrides: Partial<AnalyticsEventInput> = {},
): AnalyticsEventInput {
  return {
    type: 'session_completed',
    learnerId: LEARNER_ID,
    timestamp: new Date(`${date}T12:00:00Z`),
    aggregateId: `session-${date}`,
    aggregateType: 'LearningSession',
    properties: {
      activeDurationMin: minutes,
      totalDurationMin: minutes,
      score: 0.85,
    },
    schemaVersion: 1,
    ...overrides,
  };
}

describe('LocalAnalyticsService', () => {
  let service: LocalAnalyticsService;
  const now = new Date('2025-06-25T18:00:00Z');

  beforeEach(() => {
    service = new LocalAnalyticsService(new InMemoryAnalyticsRepository(), () => now);
  });

  it('ingests events and stores them', async () => {
    const result = await service.ingest(sessionCompleted('2025-06-20', 20));
    expect(result.accepted).toBe(1);

    const exported = await service.exportEvents(LEARNER_ID);
    expect(exported).toHaveLength(1);
    expect(exported[0]!.type).toBe('session_completed');
  });

  it('computes study time from completed sessions', async () => {
    await service.ingestBatch([
      sessionCompleted('2025-06-23', 15),
      sessionCompleted('2025-06-24', 25),
      sessionCompleted('2025-06-25', 10),
    ]);

    const studyTime = await service.getStudyTime(LEARNER_ID, 7);
    expect(studyTime.totalMinutes).toBe(50);
    expect(studyTime.dailyBreakdown).toHaveLength(3);
  });

  it('computes streak for consecutive qualified days', async () => {
    await service.ingestBatch([
      sessionCompleted('2025-06-23', 20),
      sessionCompleted('2025-06-24', 15),
      sessionCompleted('2025-06-25', 30),
    ]);

    const streak = await service.getStreak(LEARNER_ID);
    expect(streak.current).toBe(3);
    expect(streak.longest).toBeGreaterThanOrEqual(3);
    expect(streak.isActiveToday).toBe(true);
  });

  it('does not count sessions under 5 minutes for streak', async () => {
    await service.ingest(sessionCompleted('2025-06-25', 3));
    const streak = await service.getStreak(LEARNER_ID);
    expect(streak.current).toBe(0);
  });

  it('computes mastery growth from mastery_updated events', async () => {
    await service.ingestBatch([
      {
        type: 'mastery_updated',
        learnerId: LEARNER_ID,
        timestamp: new Date('2025-06-20T10:00:00Z'),
        aggregateId: 'concept-a',
        aggregateType: 'MasteryRecord',
        properties: { globalMastery: 0.4, newScore: 40 },
        schemaVersion: 1,
      },
      {
        type: 'mastery_updated',
        learnerId: LEARNER_ID,
        timestamp: new Date('2025-06-25T10:00:00Z'),
        aggregateId: 'concept-a',
        aggregateType: 'MasteryRecord',
        properties: { globalMastery: 0.55, newScore: 55 },
        schemaVersion: 1,
      },
    ]);

    const growth = await service.getMasteryGrowth(LEARNER_ID, 30);
    expect(growth.startScore).toBe(0.4);
    expect(growth.endScore).toBe(0.55);
    expect(growth.absoluteDelta).toBeCloseTo(0.15, 5);
    expect(growth.trend).toBe('up');
  });

  it('returns combined KPI snapshot', async () => {
    await service.ingest(sessionCompleted('2025-06-25', 20));
    await service.ingest({
      type: 'mastery_updated',
      learnerId: LEARNER_ID,
      timestamp: new Date('2025-06-25T11:00:00Z'),
      aggregateId: 'concept-b',
      aggregateType: 'MasteryRecord',
      properties: { globalMastery: 0.6 },
      schemaVersion: 1,
    });

    const kpis = await service.getKpis(LEARNER_ID);
    expect(kpis.studyTime.totalMinutes).toBe(20);
    expect(kpis.streak.current).toBe(1);
    expect(kpis.masteryGrowth.points.length).toBe(1);
  });
});

describe('InMemoryAnalyticsRepository', () => {
  it('deduplicates by event id on append', async () => {
    const repo = new InMemoryAnalyticsRepository();
    const eventId = createEventId('c3d4e5f6-a7b8-4901-a234-567890abcdef');
    const event = {
      id: eventId,
      type: 'session_completed' as const,
      learnerId: LEARNER_ID,
      timestamp: new Date(),
      aggregateId: 'session-1',
      aggregateType: 'LearningSession',
      properties: { activeDurationMin: 10 },
      schemaVersion: 1,
    };

    await repo.append(event);
    await repo.append(event);

    const events = await repo.findByLearner(LEARNER_ID);
    expect(events).toHaveLength(1);
  });
});
