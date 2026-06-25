import type { ActivityPlan } from '@cognilearn/planner';
import type { AttemptId, ConceptId, LearnerId, PackId, SessionId } from '@cognilearn/shared';

export type OrchestratorPhaseType = 'warmup' | 'lesson' | 'practice' | 'evaluation' | 'reflection';

export type SessionStatus = 'idle' | 'active' | 'completed';

export type SessionGrade = 'A' | 'B' | 'C' | 'D' | 'F';

export interface AttemptRecord {
  exerciseId: string;
  conceptId: ConceptId;
  correct: boolean;
  partialCredit?: number;
  difficulty: number;
  phase: OrchestratorPhaseType;
  weight: number;
  latencyMs: number;
  isReview?: boolean;
  occurredAt: Date;
}

export interface SessionMetadata {
  phasesCompleted: number;
  phasesPlanned: number;
  activeDurationMs: number;
  totalDurationMs: number;
  abortedExercises: number;
  totalExercises: number;
  explicitAbort: boolean;
  plannedDurationMin: number;
}

export interface MasteryComponents {
  accuracyNorm: number;
  timeNorm: number;
  retentionNorm: number;
  confidenceNorm: number;
}

export interface MasteryRecord {
  conceptId: ConceptId;
  learnerId: LearnerId;
  mastery: number;
  components: MasteryComponents;
  lastPracticedAt: Date;
  updatedAt: Date;
}

export interface MasteryUpdate {
  conceptId: ConceptId;
  previousMastery: number;
  newMastery: number;
  components: MasteryComponents;
}

export interface SessionScoreComponents {
  performance: number;
  engagement: number;
  progress: number;
  consistency: number;
}

export interface SessionScore {
  sessionId: SessionId;
  score: number;
  components: SessionScoreComponents;
  grade: SessionGrade;
  computedAt: Date;
}

export interface SessionScoreInput {
  sessionId: SessionId;
  attempts: AttemptRecord[];
  metadata: SessionMetadata;
  plan: ActivityPlan;
  masteryDeltas: Map<string, number>;
}

export interface GeneratedExercise {
  exerciseId: string;
  conceptId: ConceptId;
  phase: OrchestratorPhaseType;
  prompt: string;
  options?: string[];
  correctAnswer: string;
  difficulty: number;
  templateId: string;
}

export interface ExerciseGenerationRequest {
  conceptId: ConceptId;
  phase: OrchestratorPhaseType;
  difficulty: number;
  index: number;
}

export type { ActivityPlan };

export interface LearningSessionProps {
  id: SessionId;
  learnerId: LearnerId;
  packId: PackId;
  plan: ActivityPlan;
  status: SessionStatus;
  currentPhaseIndex: number;
  attempts: AttemptRecord[];
  masteryDeltas: Map<string, number>;
  startedAt: Date | null;
  completedAt: Date | null;
  createdAt: number;
  updatedAt: number;
}

export const ORCHESTRATOR_PHASES: OrchestratorPhaseType[] = [
  'warmup',
  'lesson',
  'practice',
  'evaluation',
  'reflection',
];

export function isOrchestratorPhase(type: string): type is OrchestratorPhaseType {
  return ORCHESTRATOR_PHASES.includes(type as OrchestratorPhaseType);
}

export function scoreToGrade(score: number): SessionGrade {
  if (score >= 90) return 'A';
  if (score >= 80) return 'B';
  if (score >= 70) return 'C';
  if (score >= 60) return 'D';
  return 'F';
}
