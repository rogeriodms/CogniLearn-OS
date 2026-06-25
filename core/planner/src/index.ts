export { PLANNER_ALGORITHM_VERSION, LessonPlannerService } from './application/lesson-planner.service.js';
export type { PlannerPort } from './application/lesson-planner.service.js';

export {
  DifficultyScore,
  DIFFICULTY_CONSTANTS,
  PHASE_OFFSET,
  computeTargetDifficulty,
  computeExerciseDifficulty,
  computeSessionDifficultyFromConcepts,
  streakAdjustment,
  sessionTypeModifier,
} from './domain/difficulty-score.js';
export type { DifficultyScoreInput, AttemptStreak } from './domain/difficulty-score.js';

export {
  DefaultObjectiveSelector,
  selectObjectives,
  DEFAULT_OBJECTIVE_CONFIG,
} from './domain/objective-selection.js';
export type {
  ObjectiveSelector,
  ObjectiveSelectionContext,
  ObjectiveSelectionConfig,
} from './domain/objective-selection.js';

export {
  SpacedScheduler,
  computeUnlockedConcepts,
  getPrerequisites,
  getDependents,
  getAncestors,
} from './domain/curriculum-utils.js';
export type {
  ISpacedScheduler,
  MasteryRecordSnapshot,
  ReviewSlot,
} from './domain/curriculum-utils.js';

export { PlannerError } from './domain/planner-error.js';
export type { PlannerErrorCode } from './domain/planner-error.js';

export type {
  ActivityPlan,
  CandidateBucket,
  ConceptCandidate,
  ConceptNode,
  ConceptObjectiveScore,
  CurriculumGraph,
  Goal,
  NormalizedContext,
  ObjectiveSelection,
  PhaseBudget,
  PlanRequest,
  PlanResult,
  PlannedPhase,
  PlannerDebugInfo,
  PlannerWarning,
  PrerequisiteEdge,
  ReviewItem,
  ScoredCandidate,
  ScoreFactors,
  SessionPhaseType,
  SessionType,
  TeachingStyle,
  TwinPlanningHints,
  TwinSummary,
  ValidationResult,
} from './domain/types.js';

export { getClock, setClock, resetClock, FixedClock, SystemClock } from './utils/clock.js';
export type { Clock } from './utils/clock.js';

export const planner_VERSION = '0.1.0' as const;
