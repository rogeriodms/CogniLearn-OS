import { ValidationError } from '../errors/domain-errors.js';
import type {
  ActivityId,
  AttemptId,
  ConceptId,
  EventId,
  LearnerId,
  PackId,
  PlanId,
  SessionId,
} from './ids.js';

const UUID_V4_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

const SLUG_REGEX = /^[a-z0-9][a-z0-9_-]{0,63}$/;

const PACK_ID_REGEX = /^[a-z0-9][a-z0-9_-]{0,63}@\d+\.\d+\.\d+$/;

function assertUuid(value: string, label: string): void {
  if (!UUID_V4_REGEX.test(value)) {
    throw new ValidationError(`Invalid ${label}: ${value}`, { value, label });
  }
}

export function createLearnerId(raw: string): LearnerId {
  assertUuid(raw, 'LearnerId');
  return raw as LearnerId;
}

export function createSessionId(raw?: string): SessionId {
  const id = raw ?? crypto.randomUUID();
  assertUuid(id, 'SessionId');
  return id as SessionId;
}

export function createEventId(raw?: string): EventId {
  const id = raw ?? crypto.randomUUID();
  assertUuid(id, 'EventId');
  return id as EventId;
}

export function createActivityId(raw?: string): ActivityId {
  const id = raw ?? crypto.randomUUID();
  assertUuid(id, 'ActivityId');
  return id as ActivityId;
}

export function createAttemptId(raw?: string): AttemptId {
  const id = raw ?? crypto.randomUUID();
  assertUuid(id, 'AttemptId');
  return id as AttemptId;
}

export function createPlanId(raw?: string): PlanId {
  const id = raw ?? crypto.randomUUID();
  assertUuid(id, 'PlanId');
  return id as PlanId;
}

export function createConceptId(packSlug: string, conceptSlug: string): ConceptId {
  if (!SLUG_REGEX.test(packSlug) || !SLUG_REGEX.test(conceptSlug)) {
    throw new ValidationError(`Invalid concept slug: ${packSlug}:${conceptSlug}`, {
      packSlug,
      conceptSlug,
    });
  }
  return `${packSlug}:${conceptSlug}` as ConceptId;
}

export function parseConceptId(id: ConceptId): { packSlug: string; conceptSlug: string } {
  const idx = id.indexOf(':');
  if (idx <= 0) {
    throw new ValidationError(`ConceptId must be pack:concept, got ${id}`, { id });
  }
  return {
    packSlug: id.slice(0, idx),
    conceptSlug: id.slice(idx + 1),
  };
}

export function createPackId(raw: string): PackId {
  if (!PACK_ID_REGEX.test(raw)) {
    throw new ValidationError(`Invalid PackId: ${raw}`, { value: raw });
  }
  return raw as PackId;
}

export function isValidUuid(value: string): boolean {
  return UUID_V4_REGEX.test(value);
}
