import type { PackId, PlanId, SessionId } from '@cognilearn/shared';

export type SessionType = 'standard' | 'review_only' | 'exam_prep';

export type SessionPhaseType =
  | 'warmup'
  | 'lesson'
  | 'practice'
  | 'evaluation'
  | 'reflection'
  | 'memory_update';

export type TeachingStyle = 'direct' | 'interactive' | 'socratic';

export type CandidateBucket = 'review' | 'reinforcement' | 'new';

export type PlannerWarning =
  | 'REVIEW_FORCED'
  | 'BUDGET_COMPRESSED'
  | 'NO_NEW_CONCEPTS'
  | 'FALLBACK_STYLE';

export interface ReviewItem {
  conceptId: string;
  priority: 'high' | 'medium' | 'low';
  dueAt: Date;
  intervalDays: number;
  easeFactor: number;
}

export interface TwinPlanningHints {
  preferredStyle: TeachingStyle;
  frustrationTolerance: number;
  avgSessionDurationMin: number;
  recentAbortRate: number;
}

export interface ConceptNode {
  id: string;
  title: string;
  importance: number;
  estimatedMinutes: number;
  domainId: string;
  unlockThreshold: number;
}

export interface PrerequisiteEdge {
  fromConceptId: string;
  toConceptId: string;
}

export interface DomainMeta {
  id: string;
  title: string;
}

export interface CurriculumGraph {
  packId: PackId;
  concepts: Map<string, ConceptNode>;
  edges: PrerequisiteEdge[];
  domains: Map<string, DomainMeta>;
}

export interface Goal {
  id: string;
  title: string;
  targetConceptIds: string[];
  priority: number;
  deadline?: Date;
  progress: number;
  status: 'active' | 'paused' | 'completed';
}

export interface TwinSummary {
  weakConceptIds?: string[];
}

export interface ConceptObjectiveScore {
  conceptId: string;
  score: number;
  sources: string[];
}

export interface ObjectiveSelection {
  sessionId: SessionId;
  primaryGoalId: string | null;
  activeGoalIds: string[];
  priorityConceptIds: string[];
  ancestorWeight: number;
  rationale: string;
  scores: ConceptObjectiveScore[];
}

export interface PlanRequest {
  learnerId: string;
  sessionId: SessionId;
  packId: PackId;
  goalIds: string[];
  timeBudgetMin: number;
  masterySnapshot: ReadonlyMap<string, number>;
  reviewQueue: readonly ReviewItem[];
  errorConceptIds: readonly string[];
  blockedConceptIds: readonly string[];
  twinHints?: TwinPlanningHints;
  difficultyBias?: number;
  sessionType: SessionType;
  objectiveSelection: ObjectiveSelection;
  curriculum: CurriculumGraph;
  lastPracticedAt?: ReadonlyMap<string, Date>;
}

export interface PlannedPhase {
  type: SessionPhaseType;
  durationMin: number;
  conceptIds: string[];
  exerciseCount?: number;
  style?: TeachingStyle;
  format?: 'mixed' | 'quiz';
  priority: number;
}

export interface ActivityPlan {
  planId: PlanId;
  sessionId: SessionId;
  packId: PackId;
  estimatedDurationMin: number;
  difficultyLevel: number;
  targetConceptIds: string[];
  phases: PlannedPhase[];
  rationale: string;
  metadata: {
    reviewCount: number;
    newConceptCount: number;
    reinforcementCount: number;
    algorithmVersion: string;
    plannerMode: 'deterministic' | 'llm_refined';
  };
}

export interface PlannerDebugInfo {
  candidateCount: number;
  bucketCounts: { review: number; reinforcement: number; new: number };
  topScored: Array<{ conceptId: string; score: number; bucket: string }>;
  budgetAllocation: Record<SessionPhaseType, number>;
  warnings: PlannerWarning[];
}

export interface PlanResult {
  plan: ActivityPlan;
  debug: PlannerDebugInfo;
}

export interface ValidationResult {
  valid: boolean;
  errors: string[];
  corrections?: Partial<ActivityPlan>;
}

export interface ConceptCandidate {
  conceptId: string;
  bucket: CandidateBucket;
  baseWeight: number;
  reviewItem?: ReviewItem;
}

export interface ScoreFactors {
  goalRelevance: number;
  reviewUrgency: number;
  errorSeverity: number;
  prerequisiteGap: number;
  noveltyBonus: number;
  recentExposure: number;
}

export interface ScoredCandidate extends ConceptCandidate {
  score: number;
  factors: ScoreFactors;
}

export interface PhaseBudget {
  warmup: number;
  lesson: number;
  practice: number;
  evaluation: number;
  reflection: number;
  memory_update: number;
}

export interface NormalizedContext {
  unlockedConceptIds: string[];
  relevantConceptIds: string[];
  globalMastery: number;
  reviewQueueActive: ReviewItem[];
  errorSet: Set<string>;
  goalConceptIds: Set<string>;
  difficultyBias: number;
  sessionType: SessionType;
  twinHints: TwinPlanningHints;
  mastery: ReadonlyMap<string, number>;
  curriculum: CurriculumGraph;
  objectiveSelection: ObjectiveSelection;
  lastPracticedAt: ReadonlyMap<string, Date>;
}
