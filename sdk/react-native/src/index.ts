export type {
  AnalyticsSummary,
  BootstrapPhase,
  CogniLearnConfig,
  CogniLearnContextValue,
  CogniLearnServices,
  DailyStats,
  DigitalTwin,
  DigitalTwinSnapshot,
  LearnerId,
  LearnerKpis,
  LearningSession,
  ActivityPlan,
  PlanRequest,
  PlanResult,
  RagContextResult,
  RagQueryRequest,
  RankedChunk,
  Result,
  SessionId,
  SessionPhase,
  SqliteConnection,
  StartSessionInput,
} from './types.js';

export type { CogniLearnProviderProps } from './provider.js';
export {
  CogniLearnProvider,
  useCogniLearnConfig,
  useCogniLearnLocale,
  useCogniLearnReady,
} from './provider.js';

export { useDigitalTwin } from './hooks/useDigitalTwin.js';
export type { UseDigitalTwinResult } from './hooks/useDigitalTwin.js';

export { useStartSession } from './hooks/useStartSession.js';
export type { UseStartSessionResult } from './hooks/useStartSession.js';

export { useAnalytics } from './hooks/useAnalytics.js';
export type { UseAnalyticsResult } from './hooks/useAnalytics.js';

export { bootstrapCogniLearn, createCogniLearnServices, resolveEnglishPackPath } from './bootstrap.js';
export { openCogniLearnDatabase } from './sqlite/connection.js';
export { mapDigitalTwinToSnapshot } from './types.js';
