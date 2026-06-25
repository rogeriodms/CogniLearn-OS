import type { EventId, LearnerId } from '../domain/ids.js';
import { createEventId } from '../domain/id-factories.js';

export type AggregateType =
  | 'LearningSession'
  | 'StudyPlan'
  | 'LearnerMemory'
  | 'KnowledgePack'
  | 'Assessment'
  | 'ReflectionJournal'
  | 'IndexedCorpus'
  | 'AnalyticsStream'
  | 'DigitalTwinProjection'
  | 'LlmInference'
  | 'RetrievalQuery';

export interface EventMetadata {
  readonly sourceContext: string;
  readonly appVersion?: string;
  readonly learnerId?: LearnerId;
}

export interface DomainEventEnvelope<TPayload = unknown> {
  readonly eventId: EventId;
  readonly eventType: string;
  readonly occurredAt: string;
  readonly aggregateId: string;
  readonly aggregateType: AggregateType;
  readonly payload: TPayload;
  readonly schemaVersion: number;
  readonly correlationId?: string;
  readonly causationId?: EventId;
  readonly metadata?: EventMetadata;
}

const AGGREGATE_CONTEXT_MAP: Record<AggregateType, string> = {
  LearningSession: 'learning-engine',
  StudyPlan: 'planner',
  LearnerMemory: 'memory-engine',
  KnowledgePack: 'content-engine',
  Assessment: 'examiner',
  ReflectionJournal: 'reflection',
  IndexedCorpus: 'rag-engine',
  AnalyticsStream: 'analytics',
  DigitalTwinProjection: 'digital-twin',
  LlmInference: 'ai-runtime',
  RetrievalQuery: 'rag-engine',
};

export function inferSourceContext(aggregateType: AggregateType): string {
  return AGGREGATE_CONTEXT_MAP[aggregateType];
}

export function createEnvelope<TPayload>(params: {
  eventType: string;
  aggregateId: string;
  aggregateType: AggregateType;
  payload: TPayload;
  schemaVersion: number;
  correlationId?: string;
  causationId?: EventId;
  eventId?: EventId;
  occurredAt?: string;
  metadata?: EventMetadata;
}): DomainEventEnvelope<TPayload> {
  const base: DomainEventEnvelope<TPayload> = {
    eventId: params.eventId ?? createEventId(),
    eventType: params.eventType,
    occurredAt: params.occurredAt ?? new Date().toISOString(),
    aggregateId: params.aggregateId,
    aggregateType: params.aggregateType,
    payload: params.payload,
    schemaVersion: params.schemaVersion,
    metadata: params.metadata ?? {
      sourceContext: inferSourceContext(params.aggregateType),
    },
  };

  return {
    ...base,
    ...(params.correlationId !== undefined ? { correlationId: params.correlationId } : {}),
    ...(params.causationId !== undefined ? { causationId: params.causationId } : {}),
  };
}

export const DOMAIN_EVENT_SCHEMA_VERSION = 1 as const;
