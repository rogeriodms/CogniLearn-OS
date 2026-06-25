import type { DigitalTwin } from '@cognilearn/digital-twin';
import type { AnalyticsSummary, DailyStats, LearnerKpis } from '@cognilearn/analytics';
import type { LearnerId, SessionId, Result } from '@cognilearn/shared';
export type { AnalyticsSummary, DailyStats, LearnerKpis } from '@cognilearn/analytics';
export type { DigitalTwin } from '@cognilearn/digital-twin';
export type { PlanRequest, PlanResult, ActivityPlan } from '@cognilearn/planner';
export type {
  SdkLearningSession as LearningSession,
  SessionPhase,
  StartSessionInput,
} from '@cognilearn/learning-engine';
export type { RagContextResult, RagQueryRequest, RankedChunk } from '@cognilearn/rag-engine';

export type { CogniLearnServices } from './bootstrap.js';
export type { SqliteConnection } from './sqlite/connection.js';
export type { CogniLearnConfig, CogniLearnContextValue, BootstrapPhase, ResolvedCogniLearnConfig } from './context-types.js';

export interface DigitalTwinSnapshot {
  readonly learnerId: LearnerId;
  readonly displayName: string;
  readonly masteryGlobal: number;
  readonly streakDays: number;
  readonly strengths: readonly string[];
  readonly weaknesses: readonly string[];
  readonly learningStyle: string;
  readonly summary: string;
}

export function mapDigitalTwinToSnapshot(
  twin: DigitalTwin,
  displayName = 'Learner',
): DigitalTwinSnapshot {
  return {
    learnerId: twin.learnerId,
    displayName,
    masteryGlobal: twin.vectors.mastery.global,
    streakDays: twin.vectors.motivation.streak.current,
    strengths: twin.knowledgeMap.masteredConcepts.slice(0, 3),
    weaknesses: twin.knowledgeMap.weakConcepts.slice(0, 3),
    learningStyle: twin.vectors.learning.paceTrend,
    summary: twin.summary,
  };
}

export type { LearnerId, SessionId, Result };
