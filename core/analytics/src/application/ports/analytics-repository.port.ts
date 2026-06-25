import type { AnalyticsEvent, AnalyticsEventInput } from '../../domain/analytics-event.js';
import type { LearnerId } from '@cognilearn/shared';

export interface IAnalyticsRepository {
  append(event: AnalyticsEvent): Promise<void>;
  appendBatch(events: AnalyticsEvent[]): Promise<void>;
  findByLearner(learnerId: LearnerId, from?: Date, to?: Date): Promise<AnalyticsEvent[]>;
  hasEvent(eventId: AnalyticsEvent['id']): Promise<boolean>;
  purge(learnerId: LearnerId): Promise<void>;
}

export interface IngestResult {
  accepted: number;
  duplicates: number;
}

export type TrackEventInput = AnalyticsEventInput;
