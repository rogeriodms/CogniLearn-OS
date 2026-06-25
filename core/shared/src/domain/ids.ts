export type Brand<T, B extends string> = T & { readonly __brand: B };

export type LearnerId = Brand<string, 'LearnerId'>;
export type ConceptId = Brand<string, 'ConceptId'>;
export type PackId = Brand<string, 'PackId'>;
export type SessionId = Brand<string, 'SessionId'>;
export type EventId = Brand<string, 'EventId'>;
export type ActivityId = Brand<string, 'ActivityId'>;
export type AttemptId = Brand<string, 'AttemptId'>;
export type PlanId = Brand<string, 'PlanId'>;

export type BrandedId =
  | LearnerId
  | ConceptId
  | PackId
  | SessionId
  | EventId
  | ActivityId
  | AttemptId
  | PlanId;
