export { LearningSession, ORCHESTRATOR_PHASES } from './domain/learning-session.js';
export { SessionOrchestrator } from './application/session-orchestrator.js';
export {
  LearningSessionOrchestrator,
} from './application/learning-session-orchestrator.js';
export type {
  LearningSession as SdkLearningSession,
  SessionPhase,
  StartSessionInput,
} from './application/learning-session-orchestrator.js';
export type {
  StartSessionCommand,
  RecordAttemptCommand,
  SessionCompletionResult,
} from './application/session-orchestrator.js';

export {
  MasteryScoreCalculator,
  MASTERY_WEIGHTS,
  composeMastery,
  applyDecay,
  createDefaultMasteryRecord,
} from './domain/mastery-score-calculator.js';

export {
  SessionScoreCalculator,
  SESSION_SCORE_WEIGHTS,
  sessionScoreWeightsSum,
} from './domain/session-score-calculator.js';

export {
  SessionStateMachine,
  assertValidTransition,
  canTransition,
} from './domain/session-state.js';

export type { ExerciseGenerator } from './application/ports/exercise-generator.port.js';
export { TemplateExerciseGenerator } from './infrastructure/template-exercise-generator.js';

export type {
  AttemptRecord,
  GeneratedExercise,
  ExerciseGenerationRequest,
  LearningSessionProps,
  MasteryComponents,
  MasteryRecord,
  MasteryUpdate,
  OrchestratorPhaseType,
  SessionGrade,
  SessionMetadata,
  SessionScore,
  SessionScoreComponents,
  SessionScoreInput,
  SessionStatus,
} from './domain/types.js';

export { scoreToGrade, isOrchestratorPhase } from './domain/types.js';

export const learning_engine_VERSION = '0.1.0' as const;
