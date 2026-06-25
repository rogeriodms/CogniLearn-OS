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

export { useLessonFlow } from './hooks/useLessonFlow.js';
export type { UseLessonFlowResult } from './hooks/useLessonFlow.js';

export { useStartSession } from './hooks/useStartSession.js';
export type { UseStartSessionResult } from './hooks/useStartSession.js';

export { useAnalytics } from './hooks/useAnalytics.js';
export type { UseAnalyticsResult } from './hooks/useAnalytics.js';

export { bootstrapCogniLearn, createCogniLearnServices, resolveEnglishPackPath } from './bootstrap.js';
export { openCogniLearnDatabase } from './sqlite/connection.js';
export type { OpenDatabaseOptions } from './sqlite/connection.js';
export {
  getSqlCipherAdapter,
  setSqlCipherAdapter,
  PlainSqliteAdapter,
} from './sqlite/sqlcipher-adapter.js';
export type { ISqlCipherAdapter, SqlCipherConfig } from './sqlite/sqlcipher-adapter.js';
export {
  registerExpoSqlCipherAdapter,
  ExpoSqlCipherAdapter,
} from './sqlite/expo-sqlcipher-adapter.js';
export { applySqlCipherIfConfigured } from './sqlite/secure-connection.js';
export { ReactNativeLlamaProvider, isReactNativeRuntime } from './llm/react-native-llm-provider.js';
export { mapDigitalTwinToSnapshot } from './types.js';
