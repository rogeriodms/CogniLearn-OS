import { describe, expect, it } from 'vitest';
import {
  AggregateRoot,
  ConflictError,
  NotFoundError,
  ValidationError,
  createActivityId,
  createAttemptId,
  createConceptId,
  createEnvelope,
  createEventId,
  createLearnerId,
  createPackId,
  createPlanId,
  createSessionId,
  err,
  fromPromise,
  isErr,
  isOk,
  isValidUuid,
  map,
  mapErr,
  nowTimestampMs,
  ok,
  parseConceptId,
  unwrap,
  unwrapOr,
  DOMAIN_EVENT_SCHEMA_VERSION,
  InProcessEventBus,
} from '../src/index.js';

describe('branded IDs', () => {
  const validUuid = 'a1b2c3d4-e5f6-4789-a012-3456789abcde';

  it('creates valid learner id', () => {
    expect(createLearnerId(validUuid)).toBe(validUuid);
  });

  it('rejects invalid learner id', () => {
    expect(() => createLearnerId('invalid')).toThrow(ValidationError);
  });

  it('creates session, event, activity, attempt and plan ids', () => {
    expect(createSessionId(validUuid)).toBe(validUuid);
    expect(createEventId(validUuid)).toBe(validUuid);
    expect(createActivityId(validUuid)).toBe(validUuid);
    expect(createAttemptId(validUuid)).toBe(validUuid);
    expect(createPlanId(validUuid)).toBe(validUuid);
  });

  it('generates ids when omitted', () => {
    expect(isValidUuid(createSessionId())).toBe(true);
    expect(isValidUuid(createEventId())).toBe(true);
  });

  it('creates and parses concept id', () => {
    const id = createConceptId('english', 'greetings');
    expect(parseConceptId(id)).toEqual({ packSlug: 'english', conceptSlug: 'greetings' });
  });

  it('rejects invalid concept id parse', () => {
    expect(() => parseConceptId('invalid' as never)).toThrow(ValidationError);
  });

  it('creates valid pack id', () => {
    expect(createPackId('english@1.0.0')).toBe('english@1.0.0');
  });

  it('rejects invalid pack id', () => {
    expect(() => createPackId('bad')).toThrow(ValidationError);
  });
});

describe('Result', () => {
  it('maps ok values', () => {
    const result = map(ok(2), (n) => n * 2);
    expect(result).toEqual({ ok: true, value: 4 });
  });

  it('maps err values', () => {
    const result = mapErr(err('fail'), (e) => new Error(e));
    expect(isErr(result)).toBe(true);
  });

  it('unwraps or returns fallback', () => {
    expect(unwrapOr(ok(1), 0)).toBe(1);
    expect(unwrapOr(err('x'), 0)).toBe(0);
  });

  it('unwrap throws on error', () => {
    expect(() => unwrap(err(new Error('boom')))).toThrow('boom');
  });

  it('fromPromise resolves ok and err', async () => {
    const okResult = await fromPromise(Promise.resolve(42));
    expect(isOk(okResult)).toBe(true);
    if (okResult.ok) expect(okResult.value).toBe(42);

    const errResult = await fromPromise(Promise.reject(new Error('nope')));
    expect(isErr(errResult)).toBe(true);
  });
});

describe('domain errors', () => {
  it('creates typed errors', () => {
    const validation = new ValidationError('bad');
    const notFound = new NotFoundError('Learner', 'id-1');
    const conflict = new ConflictError('duplicate');

    expect(validation.code).toBe('VALIDATION_ERROR');
    expect(notFound.code).toBe('NOT_FOUND');
    expect(conflict.code).toBe('CONFLICT');
  });
});

describe('entity base', () => {
  class TestAggregate extends AggregateRoot<{ id: string; createdAt: number; updatedAt: number }> {
    constructor(id = '1') {
      super({ id, createdAt: 1, updatedAt: 1 });
    }

    bump(): void {
      this.incrementVersion();
    }
  }

  it('tracks version on aggregate root', () => {
    const aggregate = new TestAggregate();
    expect(aggregate.version).toBe(0);
    aggregate.bump();
    expect(aggregate.version).toBe(1);
  });

  it('compares entities by id', () => {
    const a = new TestAggregate('same');
    const b = new TestAggregate('same');
    const c = new TestAggregate('other');
    expect(a.equals(b)).toBe(true);
    expect(a.equals(c)).toBe(false);
    expect(a.id).toBe('same');
    expect(nowTimestampMs()).toBeGreaterThan(0);
  });
});

describe('DomainEventEnvelope', () => {
  it('creates v1 envelope with metadata', () => {
    const envelope = createEnvelope({
      eventType: 'SessionStarted',
      aggregateId: 'session-1',
      aggregateType: 'LearningSession',
      payload: { started: true },
      schemaVersion: DOMAIN_EVENT_SCHEMA_VERSION,
      correlationId: 'corr-1',
      causationId: createEventId('b2c3d4e5-f6a7-4890-b123-456789abcdef'),
    });

    expect(envelope.schemaVersion).toBe(1);
    expect(envelope.metadata?.sourceContext).toBe('learning-engine');
    expect(envelope.correlationId).toBe('corr-1');
    expect(envelope.occurredAt).toMatch(/^\d{4}-\d{2}-\d{2}T/);
  });
});

describe('InProcessEventBus', () => {
  it('dispatches to typed and global handlers', async () => {
    const bus = new InProcessEventBus();
    const typed: string[] = [];
    const global: string[] = [];

    bus.subscribe('SessionStarted', () => {
      typed.push('typed');
    });
    bus.subscribeAll(() => {
      global.push('global');
    });

    const envelope = createEnvelope({
      eventType: 'SessionStarted',
      aggregateId: 's1',
      aggregateType: 'LearningSession',
      payload: {},
      schemaVersion: 1,
    });

    await bus.publish(envelope);

    expect(typed).toEqual(['typed']);
    expect(global).toEqual(['global']);
  });

  it('deduplicates by event id', async () => {
    const bus = new InProcessEventBus();
    let count = 0;
    bus.subscribe('SessionStarted', () => {
      count += 1;
    });

    const envelope = createEnvelope({
      eventType: 'SessionStarted',
      aggregateId: 's1',
      aggregateType: 'LearningSession',
      payload: {},
      schemaVersion: 1,
      eventId: createEventId('b2c3d4e5-f6a7-4890-b123-456789abcdef'),
    });

    await bus.publish(envelope);
    await bus.publish(envelope);

    expect(count).toBe(1);
  });

  it('isolates handler errors', async () => {
    const bus = new InProcessEventBus();
    const received: string[] = [];

    bus.subscribe('SessionStarted', () => {
      throw new Error('handler failed');
    });
    bus.subscribe('SessionStarted', () => {
      received.push('ok');
    });

    const envelope = createEnvelope({
      eventType: 'SessionStarted',
      aggregateId: 's1',
      aggregateType: 'LearningSession',
      payload: {},
      schemaVersion: 1,
    });

    await bus.publish(envelope);
    expect(received).toEqual(['ok']);
  });

  it('publishAll, unsubscribe and clearProcessedIds work', async () => {
    const bus = new InProcessEventBus();
    const events: string[] = [];

    const unsubscribe = bus.subscribe('A', (e) => {
      events.push(e.eventType);
    });

    const envelopeA = createEnvelope({
      eventType: 'A',
      aggregateId: '1',
      aggregateType: 'AnalyticsStream',
      payload: {},
      schemaVersion: 1,
    });
    const envelopeB = createEnvelope({
      eventType: 'B',
      aggregateId: '2',
      aggregateType: 'AnalyticsStream',
      payload: {},
      schemaVersion: 1,
    });

    await bus.publishAll([envelopeA, envelopeB]);
    expect(events).toEqual(['A']);

    unsubscribe();
    bus.clearProcessedIds();
    await bus.publish(envelopeA);
    expect(events).toEqual(['A']);
  });
});
