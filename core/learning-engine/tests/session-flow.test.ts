import { describe, expect, it } from 'vitest';
import {
  createLearnerId,
  createPackId,
  createPlanId,
  createSessionId,
  ConflictError,
} from '@cognilearn/shared';
import {
  LearningSession,
  SessionOrchestrator,
  SessionStateMachine,
  MasteryScoreCalculator,
  SessionScoreCalculator,
  SESSION_SCORE_WEIGHTS,
  sessionScoreWeightsSum,
  createDefaultMasteryRecord,
  MASTERY_WEIGHTS,
  composeMastery,
} from '../src/index.js';
import type { ActivityPlan, AttemptRecord } from '../src/index.js';

const SESSION_ID = createSessionId('a1b2c3d4-e5f6-4789-a012-3456789abcde');
const LEARNER_ID = createLearnerId('b2c3d4e5-f6a7-4890-a123-456789abcdef');
const PACK_ID = createPackId('english-a1@1.0.0');

function buildPlan(): ActivityPlan {
  return {
    planId: createPlanId('d4e5f6a7-b8c9-4012-a345-678901abcdef'),
    sessionId: SESSION_ID,
    packId: PACK_ID,
    estimatedDurationMin: 30,
    difficultyLevel: 0.5,
    targetConceptIds: ['concept-a', 'concept-b'],
    phases: [
      { type: 'warmup', durationMin: 5, conceptIds: ['concept-a'], exerciseCount: 2, priority: 1 },
      { type: 'lesson', durationMin: 8, conceptIds: ['concept-b'], priority: 2 },
      { type: 'practice', durationMin: 10, conceptIds: ['concept-a', 'concept-b'], exerciseCount: 4, priority: 3 },
      { type: 'evaluation', durationMin: 5, conceptIds: ['concept-a'], exerciseCount: 3, priority: 4 },
      { type: 'reflection', durationMin: 2, conceptIds: [], priority: 5 },
      { type: 'memory_update', durationMin: 1, conceptIds: [], priority: 6 },
    ],
    rationale: 'Test plan',
    metadata: {
      reviewCount: 0,
      newConceptCount: 1,
      reinforcementCount: 1,
      algorithmVersion: 'planner_v2.0.0',
      plannerMode: 'deterministic',
    },
  };
}

describe('SessionStateMachine', () => {
  it('transitions idle -> active -> completed', () => {
    const machine = new SessionStateMachine('idle');
    expect(machine.transition('active')).toBe('active');
    expect(machine.transition('completed')).toBe('completed');
  });

  it('rejects invalid transitions', () => {
    const machine = new SessionStateMachine('idle');
    expect(() => machine.transition('completed')).toThrow(ConflictError);
  });
});

describe('LearningSession', () => {
  it('starts in idle and moves to active', () => {
    const session = LearningSession.create({
      id: SESSION_ID,
      learnerId: LEARNER_ID,
      packId: PACK_ID,
      plan: buildPlan(),
    });
    expect(session.status).toBe('idle');
    session.start();
    expect(session.status).toBe('active');
    expect(session.currentPhase).toBe('warmup');
  });

  it('advances through orchestrator phases', () => {
    const session = LearningSession.create({
      id: SESSION_ID,
      learnerId: LEARNER_ID,
      packId: PACK_ID,
      plan: buildPlan(),
    });
    session.start();

    const phases: string[] = [];
    phases.push(session.currentPhase!);
    while (session.status === 'active') {
      const next = session.advancePhase();
      if (next) phases.push(next);
    }

    expect(phases).toEqual(['warmup', 'lesson', 'practice', 'evaluation', 'reflection']);
    expect(session.status).toBe('completed');
  });
});

describe('MasteryScoreCalculator', () => {
  it('uses weights 0.40/0.20/0.25/0.15', () => {
    expect(MASTERY_WEIGHTS.accuracy).toBe(0.4);
    expect(MASTERY_WEIGHTS.responseTime).toBe(0.2);
    expect(MASTERY_WEIGHTS.retention).toBe(0.25);
    expect(MASTERY_WEIGHTS.confidence).toBe(0.15);
  });

  it('increases mastery after correct evaluation attempts', () => {
    const calculator = new MasteryScoreCalculator();
    let record = createDefaultMasteryRecord('concept-a' as never, LEARNER_ID);

    for (let i = 0; i < 5; i++) {
      const update = calculator.update({
        record,
        attempt: {
          exerciseId: `ex-${i}`,
          conceptId: 'concept-a' as never,
          correct: true,
          difficulty: 0.8,
          phase: 'evaluation',
          weight: 1,
          latencyMs: 2_000,
          occurredAt: new Date(),
        },
        expectedTimeMs: 30_000,
      });
      record = { ...record, mastery: update.newMastery, components: update.components };
    }

    expect(record.mastery).toBeGreaterThan(70);
  });

  it('always returns mastery in [0, 100]', () => {
    const mastery = composeMastery({
      accuracyNorm: 1.2,
      timeNorm: -0.1,
      retentionNorm: 2,
      confidenceNorm: 0.5,
    });
    expect(mastery).toBeGreaterThanOrEqual(0);
    expect(mastery).toBeLessThanOrEqual(100);
  });
});

describe('SessionScoreCalculator', () => {
  it('weights sum to 1.0', () => {
    expect(sessionScoreWeightsSum()).toBeCloseTo(1.0, 5);
    expect(SESSION_SCORE_WEIGHTS.performance).toBe(0.45);
  });

  it('scores perfect evaluation session above 85', () => {
    const calculator = new SessionScoreCalculator();
    const attempts: AttemptRecord[] = Array.from({ length: 5 }, (_, index) => ({
      exerciseId: `ex-${index}`,
      conceptId: 'concept-a' as never,
      correct: true,
      difficulty: 0.8,
      phase: 'evaluation',
      weight: 1,
      latencyMs: 3_000,
      occurredAt: new Date(),
    }));

    const score = calculator.compute({
      sessionId: SESSION_ID,
      attempts,
      metadata: {
        phasesCompleted: 5,
        phasesPlanned: 5,
        activeDurationMs: 1_800_000,
        totalDurationMs: 1_800_000,
        abortedExercises: 0,
        totalExercises: 5,
        explicitAbort: false,
        plannedDurationMin: 30,
      },
      plan: buildPlan(),
      masteryDeltas: new Map([['concept-a', 5]]),
    });

    expect(score.score).toBeGreaterThan(85);
    expect(score.score).toBeLessThanOrEqual(100);
  });
});

describe('SessionOrchestrator', () => {
  it('runs a full session flow', () => {
    const orchestrator = new SessionOrchestrator();
    const session = orchestrator.startSession({
      sessionId: SESSION_ID,
      learnerId: LEARNER_ID,
      packId: PACK_ID,
      plan: buildPlan(),
    });

    expect(session.status).toBe('active');
    expect(orchestrator.getCurrentPhase()).toBe('warmup');

    const exercises = orchestrator.generateExercisesForCurrentPhase(2);
    expect(exercises.length).toBe(2);
    expect(exercises[0]!.templateId).toContain('template_');

    orchestrator.recordAttempt({
      exerciseId: exercises[0]!.exerciseId,
      conceptId: exercises[0]!.conceptId,
      correct: true,
      latencyMs: 2_000,
    });

    orchestrator.advancePhase();
    expect(orchestrator.getCurrentPhase()).toBe('lesson');

    const result = orchestrator.completeSession();
    expect(result.session.status).toBe('completed');
    expect(result.sessionScore.score).toBeGreaterThanOrEqual(0);
    expect(result.masteryUpdates.length).toBeGreaterThan(0);
  });
});
