import { describe, expect, it, beforeEach, afterEach } from 'vitest';
import {
  createPackId,
  createSessionId,
} from '@cognilearn/shared';
import {
  LessonPlannerService,
  FixedClock,
  setClock,
  resetClock,
  computeTargetDifficulty,
  computeExerciseDifficulty,
  DefaultObjectiveSelector,
  SpacedScheduler,
  PlannerError,
} from '../src/index.js';
import type {
  CurriculumGraph,
  Goal,
  ObjectiveSelection,
  PlanRequest,
  ReviewItem,
} from '../src/index.js';

const SESSION_ID = createSessionId('a1b2c3d4-e5f6-4789-a012-3456789abcde');
const PACK_ID = createPackId('english-a1@1.0.0');

function buildCurriculum(): CurriculumGraph {
  const concepts = new Map([
    [
      'greet-hello',
      {
        id: 'greet-hello',
        title: 'Hello',
        importance: 1,
        estimatedMinutes: 5,
        domainId: 'greetings',
        unlockThreshold: 0,
      },
    ],
    [
      'greet-goodbye',
      {
        id: 'greet-goodbye',
        title: 'Goodbye',
        importance: 0.9,
        estimatedMinutes: 5,
        domainId: 'greetings',
        unlockThreshold: 60,
      },
    ],
    [
      'intro-name',
      {
        id: 'intro-name',
        title: 'Name',
        importance: 0.8,
        estimatedMinutes: 8,
        domainId: 'greetings',
        unlockThreshold: 0,
      },
    ],
  ]);

  return {
    packId: PACK_ID,
    concepts,
    edges: [{ fromConceptId: 'greet-hello', toConceptId: 'greet-goodbye' }],
    domains: new Map([['greetings', { id: 'greetings', title: 'Greetings' }]]),
  };
}

function buildObjectiveSelection(): ObjectiveSelection {
  return {
    sessionId: SESSION_ID,
    primaryGoalId: 'g1',
    activeGoalIds: ['g1'],
    priorityConceptIds: ['greet-hello', 'greet-goodbye', 'intro-name'],
    ancestorWeight: 0.3,
    rationale: 'Test objectives',
    scores: [],
  };
}

function buildRequest(overrides: Partial<PlanRequest> = {}): PlanRequest {
  const mastery = new Map<string, number>([
    ['greet-hello', 72],
    ['greet-goodbye', 55],
    ['intro-name', 10],
  ]);

  const now = new Date('2025-06-25T10:00:00Z');
  const reviewQueue: ReviewItem[] = [
    {
      conceptId: 'greet-hello',
      priority: 'high',
      dueAt: new Date('2025-06-24T10:00:00Z'),
      intervalDays: 1,
      easeFactor: 2.5,
    },
    {
      conceptId: 'greet-goodbye',
      priority: 'medium',
      dueAt: new Date('2025-06-23T10:00:00Z'),
      intervalDays: 2,
      easeFactor: 2.5,
    },
  ];

  return {
    learnerId: 'learner-1',
    sessionId: SESSION_ID,
    packId: PACK_ID,
    goalIds: ['g1'],
    timeBudgetMin: 45,
    masterySnapshot: mastery,
    reviewQueue,
    errorConceptIds: [],
    blockedConceptIds: [],
    sessionType: 'standard',
    objectiveSelection: buildObjectiveSelection(),
    curriculum: buildCurriculum(),
    ...overrides,
  };
}

describe('LessonPlannerService', () => {
  const planner = new LessonPlannerService();

  beforeEach(() => {
    setClock(new FixedClock(new Date('2025-06-25T10:00:00Z')));
  });

  afterEach(() => {
    resetClock();
  });

  it('creates a plan with six phases', async () => {
    const result = await planner.createPlan(buildRequest());
    expect(result.plan.phases).toHaveLength(6);
    expect(result.plan.metadata.algorithmVersion).toBe('planner_v2.0.0');
  });

  it('forces due review into practice or evaluation', async () => {
    const result = await planner.createPlan(buildRequest());
    const practiceOrEval = result.plan.phases.filter(
      (phase) => phase.type === 'practice' || phase.type === 'evaluation',
    );
    const conceptIds = practiceOrEval.flatMap((phase) => phase.conceptIds);
    expect(conceptIds).toContain('greet-hello');
    expect(result.debug.warnings).toContain('REVIEW_FORCED');
  });

  it('throws when all concepts are blocked', async () => {
    await expect(
      planner.createPlan(
        buildRequest({
          blockedConceptIds: ['greet-hello', 'greet-goodbye', 'intro-name'],
        }),
      ),
    ).rejects.toThrow(PlannerError);
  });

  it('respects minimum phase budgets for 15 minute sessions', async () => {
    const result = await planner.createPlan(buildRequest({ timeBudgetMin: 15 }));
    const practice = result.plan.phases.find((phase) => phase.type === 'practice');
    expect(practice?.durationMin).toBeGreaterThanOrEqual(8);
  });

  it('excludes new bucket for review_only sessions', async () => {
    const result = await planner.createPlan(buildRequest({ sessionType: 'review_only' }));
    expect(result.debug.bucketCounts.new).toBe(0);
  });

  it('sets exam_prep difficulty floor to at least 0.6', async () => {
    const result = await planner.createPlan(buildRequest({ sessionType: 'exam_prep' }));
    expect(result.plan.difficultyLevel).toBeGreaterThanOrEqual(0.6);
  });

  it('completes deterministically under 200ms', async () => {
    const start = performance.now();
    await planner.createPlan(buildRequest());
    expect(performance.now() - start).toBeLessThan(200);
  });
});

describe('DifficultyScore', () => {
  it('matches reference table for mastery 50', () => {
    expect(computeTargetDifficulty({ mastery: 50 })).toBeCloseTo(0.55, 2);
  });

  it('applies error memory offset', () => {
    const withoutError = computeTargetDifficulty({ mastery: 50 });
    const withError = computeTargetDifficulty({ mastery: 50, hasActiveErrorMemory: true });
    expect(withError - withoutError).toBeCloseTo(-0.15, 2);
  });

  it('applies exam_prep evaluation floor', () => {
    const difficulty = computeExerciseDifficulty({
      mastery: 20,
      phase: 'evaluation',
      sessionType: 'exam_prep',
    });
    expect(difficulty).toBeGreaterThanOrEqual(0.55);
  });
});

describe('DefaultObjectiveSelector', () => {
  it('falls back to pack default when no active goals', () => {
    const selector = new DefaultObjectiveSelector();
    const result = selector.select({
      learnerId: 'learner-1',
      packId: PACK_ID,
      sessionId: SESSION_ID,
      activeGoals: [],
      masterySnapshot: new Map([['intro-name', 10]]),
      twin: {},
      curriculum: buildCurriculum(),
    });
    expect(result.primaryGoalId).toBeNull();
    expect(result.priorityConceptIds.length).toBeGreaterThan(0);
  });

  it('selects at most 3 active goals', () => {
    const goals: Goal[] = [1, 2, 3, 4].map((n) => ({
      id: `g${n}`,
      title: `Goal ${n}`,
      targetConceptIds: ['intro-name'],
      priority: n,
      progress: 0.2,
      status: 'active' as const,
    }));
    const selector = new DefaultObjectiveSelector();
    const result = selector.select({
      learnerId: 'learner-1',
      packId: PACK_ID,
      sessionId: SESSION_ID,
      activeGoals: goals,
      masterySnapshot: new Map(),
      twin: {},
      curriculum: buildCurriculum(),
    });
    expect(result.activeGoalIds.length).toBeLessThanOrEqual(3);
  });
});

describe('SpacedScheduler', () => {
  it('builds review slots within budget', () => {
    const scheduler = new SpacedScheduler();
    const now = new Date('2025-06-25T10:00:00Z');
    const slots = scheduler.buildReviewSlots(
      [
        {
          conceptId: 'greet-hello' as never,
          mastery: 60,
          reviewCount: 1,
          lastReviewedAt: new Date('2025-06-20T10:00:00Z'),
          nextReviewAt: new Date('2025-06-24T10:00:00Z'),
        },
      ],
      10,
    );
    expect(slots.length).toBeGreaterThan(0);
    expect(slots[0]!.conceptId).toBe('greet-hello');
    expect(slots.reduce((total, slot) => total + slot.estimatedMin, 0)).toBeLessThanOrEqual(10);
    expect(now).toBeInstanceOf(Date);
  });
});
