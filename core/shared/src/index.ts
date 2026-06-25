export type { Brand, BrandedId } from './domain/ids.js';
export type {
  LearnerId,
  ConceptId,
  PackId,
  SessionId,
  EventId,
  ActivityId,
  AttemptId,
  PlanId,
} from './domain/ids.js';

export {
  createLearnerId,
  createSessionId,
  createEventId,
  createActivityId,
  createAttemptId,
  createPlanId,
  createConceptId,
  parseConceptId,
  createPackId,
  isValidUuid,
} from './domain/id-factories.js';

export type { Result } from './domain/result.js';
export {
  ok,
  err,
  isOk,
  isErr,
  map,
  mapErr,
  unwrap,
  unwrapOr,
  fromPromise,
} from './domain/result.js';

export type { DomainErrorCode } from './errors/domain-errors.js';
export {
  DomainError,
  ValidationError,
  NotFoundError,
  ConflictError,
} from './errors/domain-errors.js';

export type { TimestampMs } from './domain/types.js';
export type { EntityProps } from './domain/entity.js';
export { Entity, AggregateRoot, nowTimestampMs } from './domain/entity.js';

export type {
  AggregateType,
  EventMetadata,
  DomainEventEnvelope,
} from './events/domain-event-envelope.js';
export {
  createEnvelope,
  inferSourceContext,
  DOMAIN_EVENT_SCHEMA_VERSION,
} from './events/domain-event-envelope.js';

export type { EventHandler, Unsubscribe, IEventBus } from './events/in-process-event-bus.js';
export { InProcessEventBus } from './events/in-process-event-bus.js';
