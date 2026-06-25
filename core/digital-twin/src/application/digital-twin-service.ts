import type { LearnerId } from '@cognilearn/shared';
import {
  createEnvelope,
  DOMAIN_EVENT_SCHEMA_VERSION,
  type IEventBus,
} from '@cognilearn/shared';
import {
  createEmptyTwin,
  recomputeDerivedFields,
  type DigitalTwin,
  type TwinRefreshTrigger,
} from '../domain/digital-twin.js';
import type {
  DigitalTwinServicePort,
  ITwinRepository,
  ProcessedEventStore,
  TwinUpdateEvent,
  MasteryUpdatedPayload,
  SessionCompletedBusPayload,
  AttemptRecordedBusPayload,
  MemoryConsolidatedBusPayload,
} from './ports.js';
import { TwinProjector } from './twin-projector.js';

export class InMemoryTwinRepository implements ITwinRepository {
  private readonly store = new Map<string, DigitalTwin>();

  async get(learnerId: LearnerId): Promise<DigitalTwin | null> {
    return this.store.get(learnerId) ?? null;
  }

  async upsert(twin: DigitalTwin): Promise<DigitalTwin> {
    this.store.set(twin.learnerId, twin);
    return twin;
  }
}

export class InMemoryProcessedEventStore implements ProcessedEventStore {
  private readonly ids = new Set<string>();

  async hasProcessed(eventId: string): Promise<boolean> {
    return this.ids.has(eventId);
  }

  async markProcessed(eventId: string): Promise<void> {
    this.ids.add(eventId);
  }
}

export interface DigitalTwinServiceDeps {
  readonly repo: ITwinRepository;
  readonly processed: ProcessedEventStore;
  readonly projector?: TwinProjector;
  readonly eventBus?: IEventBus;
}

export class DigitalTwinService implements DigitalTwinServicePort {
  private readonly projector: TwinProjector;

  constructor(private readonly deps: DigitalTwinServiceDeps) {
    this.projector = deps.projector ?? new TwinProjector();
  }

  async getTwin(learnerId: LearnerId): Promise<DigitalTwin> {
    const existing = await this.deps.repo.get(learnerId);
    return existing ?? createEmptyTwin(learnerId);
  }

  async applyEvent(event: TwinUpdateEvent): Promise<DigitalTwin> {
    if (await this.deps.processed.hasProcessed(event.eventId)) {
      return this.getTwin(event.learnerId);
    }

    const current = await this.getTwin(event.learnerId);
    const now = new Date(event.occurredAt);
    let next = this.projector.applyTemporalDecay(current, now);

    switch (event.type) {
      case 'exercise.attempted':
        next = this.projector.projectAttempt(next, event.payload);
        break;
      case 'session.completed':
        next = this.projector.projectSessionCompleted(next, event.payload, now);
        break;
      case 'memory.consolidated':
        next = recomputeDerivedFields({
          ...next,
          meta: {
            ...next.meta,
            lastConsolidationAt: event.occurredAt,
          },
        });
        break;
      default:
        break;
    }

    const saved = await this.deps.repo.upsert({
      ...next,
      version: current.version + 1,
      updatedAt: now.toISOString(),
    });

    await this.deps.processed.markProcessed(event.eventId);
    await this.publishTwinUpdated(saved, event.type);
    return saved;
  }

  async applyMasteryUpdated(
    eventId: string,
    payload: MasteryUpdatedPayload,
    occurredAt: string,
  ): Promise<DigitalTwin> {
    if (await this.deps.processed.hasProcessed(eventId)) {
      return this.getTwin(payload.learnerId);
    }

    const current = await this.getTwin(payload.learnerId);
    const now = new Date(occurredAt);
    const decayed = this.projector.applyTemporalDecay(current, now);
    const next = this.projector.projectMasteryUpdated(decayed, payload);

    const saved = await this.deps.repo.upsert({
      ...next,
      version: current.version + 1,
      updatedAt: occurredAt,
    });

    await this.deps.processed.markProcessed(eventId);
    await this.publishTwinUpdated(saved, 'MasteryUpdated');
    return saved;
  }

  async refresh(learnerId: LearnerId, trigger: TwinRefreshTrigger): Promise<DigitalTwin> {
    const current = await this.getTwin(learnerId);
    const now = new Date();
    const decayed = this.projector.applyTemporalDecay(current, now);
    const next = recomputeDerivedFields({
      ...decayed,
      version: current.version + 1,
      updatedAt: now.toISOString(),
      meta: {
        ...decayed.meta,
        lastConsolidationAt:
          trigger === 'consolidation.complete' ? now.toISOString() : decayed.meta.lastConsolidationAt,
        dataQualityScore: Math.min(1, decayed.meta.dataQualityScore + 0.05),
      },
    });

    return this.deps.repo.upsert(next);
  }

  private async publishTwinUpdated(twin: DigitalTwin, triggeringEventType: string): Promise<void> {
    if (!this.deps.eventBus) {
      return;
    }

    await this.deps.eventBus.publish(
      createEnvelope({
        eventType: 'TwinProfileProjected',
        aggregateId: twin.learnerId,
        aggregateType: 'DigitalTwinProjection',
        schemaVersion: DOMAIN_EVENT_SCHEMA_VERSION,
        payload: {
          learnerId: twin.learnerId,
          version: twin.version,
          triggeringEventType,
          projectedAt: twin.updatedAt,
        },
      }),
    );
  }
}

export function registerTwinEventHandlers(bus: IEventBus, service: DigitalTwinService): void {
  bus.subscribe<MasteryUpdatedPayload>('MasteryUpdated', async (envelope) => {
    await service.applyMasteryUpdated(
      envelope.eventId,
      envelope.payload,
      envelope.occurredAt,
    );
  });

  bus.subscribe<SessionCompletedBusPayload>('SessionCompleted', async (envelope) => {
    const payload = envelope.payload;
    await service.applyEvent({
      eventId: envelope.eventId,
      type: 'session.completed',
      learnerId: payload.learnerId,
      occurredAt: envelope.occurredAt,
      payload: {
        sessionId: payload.sessionId,
        durationMin: payload.totalDurationMs / 60000,
        engagementScore: payload.sessionScore,
        topics: [],
        attempts: [],
      },
    });
  });

  bus.subscribe<MemoryConsolidatedBusPayload>('MemoryConsolidated', async (envelope) => {
    await service.applyEvent({
      eventId: envelope.eventId,
      type: 'memory.consolidated',
      learnerId: envelope.payload.learnerId,
      occurredAt: envelope.occurredAt,
      payload: envelope.payload,
    });
  });

  bus.subscribe<AttemptRecordedBusPayload>('AttemptRecorded', async (envelope) => {
    const payload = envelope.payload;

    await service.applyEvent({
      eventId: envelope.eventId,
      type: 'exercise.attempted',
      learnerId: payload.learnerId,
      occurredAt: envelope.occurredAt,
      payload: {
        conceptId: payload.conceptId,
        correct: payload.outcome === 'correct' || payload.score >= 0.6,
        difficulty: 0.5,
        score: payload.score,
      },
    });
  });
}
