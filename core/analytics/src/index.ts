export type {
  AnalyticsEvent,
  AnalyticsEventInput,
  AnalyticsEventType,
  LearnerKpis,
  MasteryGrowthKpi,
  StreakKpi,
  StudyTimeKpi,
} from './domain/analytics-event.js';

export { toDateKey, addDays, daysBetweenDates } from './domain/analytics-event.js';

export type {
  IAnalyticsRepository,
  IngestResult,
  TrackEventInput,
} from './application/ports/analytics-repository.port.js';

export {
  LocalAnalyticsService,
  createLocalAnalyticsService,
} from './application/local-analytics.service.js';
export type {
  LocalAnalyticsServiceOptions,
  AnalyticsSummary,
  DailyStats,
} from './application/local-analytics.service.js';

export { InMemoryAnalyticsRepository } from './infrastructure/in-memory-analytics-repository.js';

export const analytics_VERSION = '0.1.0' as const;
