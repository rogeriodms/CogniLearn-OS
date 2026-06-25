import { describe, expect, it } from 'vitest';
import {
  createConceptId,
  createLearnerId,
  InProcessEventBus,
} from '@cognilearn/shared';
import {
  DigitalTwinService,
  InMemoryProcessedEventStore,
  InMemoryTwinRepository,
  registerTwinEventHandlers,
} from '../src/application/digital-twin-service.js';

describe('DigitalTwinService', () => {
  const learnerId = createLearnerId('00000000-0000-4000-8000-000000000011');
  const conceptId = createConceptId('english', 'articles');

  function createService() {
    return new DigitalTwinService({
      repo: new InMemoryTwinRepository(),
      processed: new InMemoryProcessedEventStore(),
    });
  }

  it('creates empty twin for new learner', async () => {
    const service = createService();
    const twin = await service.getTwin(learnerId);
    expect(twin.version).toBe(1);
    expect(twin.vectors.mastery.global).toBe(0);
  });

  it('applyEvent increments version once', async () => {
    const service = createService();
    const before = await service.getTwin(learnerId);

    const after = await service.applyEvent({
      eventId: 'evt-1',
      type: 'exercise.attempted',
      learnerId,
      occurredAt: new Date().toISOString(),
      payload: {
        conceptId,
        correct: true,
        difficulty: 0.4,
        score: 0.85,
      },
    });

    expect(after.version).toBe(before.version + 1);
    expect(after.vectors.mastery.byConcept[conceptId]).toBeDefined();
  });

  it('is idempotent for duplicate eventId', async () => {
    const service = createService();
    const event = {
      eventId: 'evt-dup',
      type: 'exercise.attempted' as const,
      learnerId,
      occurredAt: new Date().toISOString(),
      payload: {
        conceptId,
        correct: false,
        difficulty: 0.6,
        score: 0.2,
      },
    };

    const first = await service.applyEvent(event);
    const second = await service.applyEvent(event);
    expect(second.version).toBe(first.version);
  });

  it('refresh recomputes derived fields', async () => {
    const service = createService();
    await service.applyEvent({
      eventId: 'evt-2',
      type: 'exercise.attempted',
      learnerId,
      occurredAt: new Date().toISOString(),
      payload: {
        conceptId,
        correct: true,
        difficulty: 0.5,
        score: 0.9,
      },
    });

    const refreshed = await service.refresh(learnerId, 'manual');
    expect(refreshed.summary).toContain('mastery=');
    expect(refreshed.meta.dataQualityScore).toBeGreaterThan(0.1);
  });
});

describe('registerTwinEventHandlers', () => {
  it('updates twin when MasteryUpdated is published', async () => {
    const bus = new InProcessEventBus();
    const service = new DigitalTwinService({
      repo: new InMemoryTwinRepository(),
      processed: new InMemoryProcessedEventStore(),
      eventBus: bus,
    });
    registerTwinEventHandlers(bus, service);

    const learnerId = createLearnerId('00000000-0000-4000-8000-000000000012');
    const conceptId = createConceptId('english', 'nouns');

    await bus.publish({
      eventId: 'evt-mastery' as never,
      eventType: 'MasteryUpdated',
      occurredAt: new Date().toISOString(),
      aggregateId: 'mastery-1',
      aggregateType: 'LearnerMemory',
      schemaVersion: 1,
      payload: {
        learnerId,
        conceptId,
        packId: 'english@1.0.0',
        previousScore: 0.1,
        newScore: 0.45,
        delta: 0.35,
        trigger: 'attempt',
        attemptId: null,
        updatedAt: new Date().toISOString(),
      },
    });

    const twin = await service.getTwin(learnerId);
    expect(twin.vectors.mastery.byConcept[conceptId]?.level).toBe(0.45);
    expect(twin.version).toBe(2);
  });
});
