import type { ActivityPlan } from '@cognilearn/planner';
import type { ConceptId, LearnerId, PackId, SessionId } from '@cognilearn/shared';
import { LearningSession } from '../domain/learning-session.js';
import {
  MasteryScoreCalculator,
  createDefaultMasteryRecord,
} from '../domain/mastery-score-calculator.js';
import { SessionScoreCalculator } from '../domain/session-score-calculator.js';
import type {
  AttemptRecord,
  GeneratedExercise,
  MasteryRecord,
  OrchestratorPhaseType,
  SessionMetadata,
  SessionScore,
} from '../domain/types.js';
import type { ExerciseGenerator } from './ports/exercise-generator.port.js';
import { TemplateExerciseGenerator } from '../infrastructure/template-exercise-generator.js';
import { computeExerciseDifficulty } from '@cognilearn/planner';

export interface StartSessionCommand {
  sessionId: SessionId;
  learnerId: LearnerId;
  packId: PackId;
  plan: ActivityPlan;
}

export interface RecordAttemptCommand {
  exerciseId: string;
  conceptId: ConceptId;
  correct: boolean;
  partialCredit?: number;
  latencyMs: number;
  isReview?: boolean;
}

export interface SessionCompletionResult {
  session: LearningSession;
  sessionScore: SessionScore;
  masteryUpdates: Array<{ conceptId: ConceptId; previous: number; next: number }>;
}

export class SessionOrchestrator {
  private session: LearningSession | null = null;
  private readonly masteryRecords = new Map<string, MasteryRecord>();
  private readonly masteryCalculator = new MasteryScoreCalculator();
  private readonly sessionScoreCalculator = new SessionScoreCalculator();

  constructor(private readonly exerciseGenerator: ExerciseGenerator = new TemplateExerciseGenerator()) {}

  get currentSession(): LearningSession | null {
    return this.session;
  }

  startSession(command: StartSessionCommand): LearningSession {
    this.session = LearningSession.create({
      id: command.sessionId,
      learnerId: command.learnerId,
      packId: command.packId,
      plan: command.plan,
    });
    this.session.start();
    return this.session;
  }

  getCurrentPhase(): OrchestratorPhaseType | null {
    return this.session?.currentPhase ?? null;
  }

  advancePhase(): OrchestratorPhaseType | null {
    if (!this.session) {
      throw new Error('No active session');
    }
    return this.session.advancePhase();
  }

  generateExercisesForCurrentPhase(count = 1): GeneratedExercise[] {
    if (!this.session) {
      throw new Error('No active session');
    }

    const phase = this.session.currentPhase;
    if (!phase) {
      return [];
    }

    const plannedPhase = this.session.plan.phases.find((entry) => entry.type === phase);
    const conceptIds = plannedPhase?.conceptIds ?? [];
    if (conceptIds.length === 0 && phase !== 'reflection') {
      return [];
    }

    const requests = Array.from({ length: count }, (_, index) => {
      const conceptId = (conceptIds[index % Math.max(conceptIds.length, 1)] ??
        'default') as ConceptId;
      const masteryRecord = this.getOrCreateMastery(conceptId, this.session!.learnerId);
      const difficulty = computeExerciseDifficulty({
        mastery: masteryRecord.mastery,
        phase,
        sessionType: 'standard',
      });

      return {
        conceptId,
        phase,
        difficulty,
        index,
      };
    });

    return this.exerciseGenerator.generateBatch(requests);
  }

  recordAttempt(command: RecordAttemptCommand): void {
    if (!this.session) {
      throw new Error('No active session');
    }

    const phase = this.session.currentPhase;
    if (!phase) {
      throw new Error('Session has no active phase');
    }

    const masteryRecord = this.getOrCreateMastery(command.conceptId, this.session.learnerId);
    const difficulty = computeExerciseDifficulty({
      mastery: masteryRecord.mastery,
      phase,
    });

    const attempt: AttemptRecord = {
      exerciseId: command.exerciseId,
      conceptId: command.conceptId,
      correct: command.correct,
      difficulty,
      phase,
      weight: 1,
      latencyMs: command.latencyMs,
      occurredAt: new Date(),
      ...(command.partialCredit !== undefined ? { partialCredit: command.partialCredit } : {}),
      ...(command.isReview !== undefined ? { isReview: command.isReview } : {}),
    };

    this.session.recordAttempt(attempt);

    const concept = this.session.plan.targetConceptIds.includes(command.conceptId)
      ? { estimatedMinutes: 5 }
      : { estimatedMinutes: 5 };
    const expectedTimeMs = concept.estimatedMinutes * 60 * 1000 / 10;

    const update = this.masteryCalculator.update({
      record: masteryRecord,
      attempt,
      expectedTimeMs,
    });

    masteryRecord.mastery = update.newMastery;
    masteryRecord.components = update.components;
    masteryRecord.updatedAt = new Date();
    masteryRecord.lastPracticedAt = new Date();
    this.masteryRecords.set(command.conceptId, masteryRecord);

    this.session.recordMasteryDelta(
      command.conceptId,
      update.newMastery - update.previousMastery,
    );
  }

  completeSession(metadataOverrides: Partial<SessionMetadata> = {}): SessionCompletionResult {
    if (!this.session) {
      throw new Error('No active session');
    }

    if (this.session.status === 'active') {
      while (this.session.currentPhase !== null && this.session.status === 'active') {
        this.session.advancePhase();
      }
    }

    const session = this.session;
    const startedAt = session.startedAt ?? new Date();
    const endedAt = session.completedAt ?? new Date();
    const totalDurationMs = endedAt.getTime() - startedAt.getTime();

    const metadata: SessionMetadata = {
      phasesCompleted: session.getPhasesCompleted(),
      phasesPlanned: session.getOrchestratorPhases().length,
      activeDurationMs: metadataOverrides.activeDurationMs ?? totalDurationMs,
      totalDurationMs: metadataOverrides.totalDurationMs ?? totalDurationMs,
      abortedExercises: metadataOverrides.abortedExercises ?? 0,
      totalExercises: metadataOverrides.totalExercises ?? session.attempts.length,
      explicitAbort: metadataOverrides.explicitAbort ?? false,
      plannedDurationMin: session.plan.estimatedDurationMin,
    };

    const sessionScore = this.sessionScoreCalculator.compute({
      sessionId: session.sessionId,
      attempts: [...session.attempts],
      metadata,
      plan: session.plan,
      masteryDeltas: new Map(session.masteryDeltas),
    });

    const masteryUpdates = [...session.masteryDeltas.entries()].map(([conceptId, delta]) => {
      const record = this.masteryRecords.get(conceptId);
      return {
        conceptId: conceptId as ConceptId,
        previous: (record?.mastery ?? 0) - delta,
        next: record?.mastery ?? 0,
      };
    });

    return { session, sessionScore, masteryUpdates };
  }

  private getOrCreateMastery(conceptId: ConceptId, learnerId: LearnerId): MasteryRecord {
    const existing = this.masteryRecords.get(conceptId);
    if (existing) return existing;

    const record = createDefaultMasteryRecord(conceptId, learnerId);
    this.masteryRecords.set(conceptId, record);
    return record;
  }
}
