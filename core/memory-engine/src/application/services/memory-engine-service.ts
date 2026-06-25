import type { LearnerId } from '@cognilearn/shared';
import {
  createEnvelope,
  DOMAIN_EVENT_SCHEMA_VERSION,
  type IEventBus,
} from '@cognilearn/shared';
import type { IMemoryRepository } from '../ports/memory-repository.js';
import type { IMasteryRepository } from '../ports/mastery-repository.js';
import type { IReviewRepository } from '../ports/review-repository.js';
import { MemoryConsolidationService } from '../../infrastructure/consolidation/memory-consolidation-service.js';
import type {
  AttemptMasteryInput,
  ConsolidationRequest,
  ConsolidationResult,
  EpisodicMemoryInput,
} from '../../domain/types.js';
import { MasteryRecord } from '../../domain/entities/mastery-record.js';
import { EpisodicMemory } from '../../domain/entities/episodic-memory.js';
import { ErrorMemory } from '../../domain/entities/error-memory.js';
import type { MemoryCreateInput } from '../ports/memory-repository.js';

export interface MemoryEngineServiceDeps {
  readonly memoryRepo: IMemoryRepository;
  readonly masteryRepo: IMasteryRepository;
  readonly reviewRepo: IReviewRepository;
  readonly eventBus?: IEventBus;
}

export interface AttemptRecordedPayload {
  readonly attemptId: string;
  readonly sessionId: string;
  readonly learnerId: LearnerId;
  readonly conceptId: string;
  readonly packId: string;
  readonly score: number;
  readonly outcome: 'correct' | 'incorrect' | 'partial';
}

export class MemoryEngineService {
  constructor(private readonly deps: MemoryEngineServiceDeps) {}

  async ingestMemory(input: MemoryCreateInput): Promise<void> {
    const at = new Date();
    await this.deps.memoryRepo.save(input, at);
  }

  async recordEpisodic(input: EpisodicMemoryInput): Promise<EpisodicMemory> {
    const episode = EpisodicMemory.create({
      id: crypto.randomUUID(),
      learnerId: input.learnerId,
      sessionId: input.sessionId,
      narrative: input.narrative,
      conceptIds: input.conceptIds,
      emotionalValence: input.emotionalValence,
      importance: input.importance,
      occurredAt: input.occurredAt,
    });

    await this.deps.memoryRepo.save(
      {
        id: episode.id,
        learnerId: input.learnerId,
        type: 'episodic',
        content: input.narrative,
        topicIds: [...input.conceptIds],
        importance: episode.importance,
        source: 'session',
        sourceId: input.sessionId,
        decayRate: 0.05,
      },
      input.occurredAt,
    );

    return episode;
  }

  async updateMastery(input: AttemptMasteryInput): Promise<MasteryRecord> {
    const existing = await this.deps.masteryRepo.findByLearnerAndConcept(
      input.learnerId,
      input.conceptId,
    );

    const record =
      existing ??
      MasteryRecord.create({
        id: crypto.randomUUID(),
        learnerId: input.learnerId,
        conceptId: input.conceptId,
        packId: input.packId,
        topicName: input.topicName,
        at: input.at,
      });

    const updated = record.applyAttempt(input.correct, input.score, input.at);
    if (!updated.ok) {
      throw updated.error;
    }

    const saved = await this.deps.masteryRepo.save(updated.value);
    await this.publishMasteryUpdated(saved, record.level, input);
    return saved;
  }

  async recordError(params: {
    learnerId: LearnerId;
    conceptId: AttemptMasteryInput['conceptId'];
    misconception: string;
    at?: Date;
  }): Promise<ErrorMemory> {
    const at = params.at ?? new Date();
    const error = ErrorMemory.create({
      id: crypto.randomUUID(),
      learnerId: params.learnerId,
      conceptId: params.conceptId,
      misconception: params.misconception,
      at,
    });

    await this.deps.memoryRepo.save(
      {
        id: error.id,
        learnerId: params.learnerId,
        type: 'error',
        content: params.misconception,
        topicIds: [params.conceptId],
        importance: error.importance,
        source: 'attempt',
        decayRate: 0.03,
      },
      at,
    );

    return error;
  }

  async handleAttemptRecorded(payload: AttemptRecordedPayload): Promise<MasteryRecord> {
    const correct = payload.outcome === 'correct' || payload.score >= 0.6;
    return this.updateMastery({
      learnerId: payload.learnerId,
      conceptId: payload.conceptId as AttemptMasteryInput['conceptId'],
      packId: payload.packId as AttemptMasteryInput['packId'],
      topicName: payload.conceptId,
      score: payload.score,
      correct,
      at: new Date(),
    });
  }

  private async publishMasteryUpdated(
    record: MasteryRecord,
    previousScore: number,
    input: AttemptMasteryInput,
  ): Promise<void> {
    if (!this.deps.eventBus) {
      return;
    }

    const envelope = createEnvelope({
      eventType: 'MasteryUpdated',
      aggregateId: record.id,
      aggregateType: 'LearnerMemory',
      schemaVersion: DOMAIN_EVENT_SCHEMA_VERSION,
      payload: {
        learnerId: input.learnerId,
        conceptId: input.conceptId,
        packId: input.packId,
        previousScore,
        newScore: record.level,
        delta: record.level - previousScore,
        trigger: 'attempt',
        attemptId: null,
        updatedAt: input.at.toISOString(),
      },
    });

    await this.deps.eventBus.publish(envelope);
  }
}

export class ConsolidationOrchestrator {
  private readonly consolidation: MemoryConsolidationService;

  constructor(
    memoryRepo: IMemoryRepository,
    private readonly eventBus?: IEventBus,
  ) {
    this.consolidation = new MemoryConsolidationService(memoryRepo);
  }

  async consolidate(request: ConsolidationRequest): Promise<ConsolidationResult> {
    const result = await this.consolidation.run(request);

    if (this.eventBus) {
      const envelope = createEnvelope({
        eventType: 'MemoryConsolidated',
        aggregateId: result.runId,
        aggregateType: 'LearnerMemory',
        schemaVersion: DOMAIN_EVENT_SCHEMA_VERSION,
        payload: {
          learnerId: request.learnerId,
          episodeCount: result.metrics.validated,
          semanticFactsCreated: 0,
          consolidatedAt: new Date().toISOString(),
        },
      });
      await this.eventBus.publish(envelope);
    }

    return result;
  }
}

export function registerMemoryEventHandlers(
  bus: IEventBus,
  service: MemoryEngineService,
  orchestrator: ConsolidationOrchestrator,
): void {
  bus.subscribe<AttemptRecordedPayload>('AttemptRecorded', async (envelope) => {
    await service.handleAttemptRecorded(envelope.payload);
  });

  bus.subscribe<{ learnerId: LearnerId; sessionId: string }>('SessionCompleted', async (envelope) => {
    await orchestrator.consolidate({
      learnerId: envelope.payload.learnerId,
      trigger: 'post_ingest',
      scope: 'light',
    });
  });
}

export type { ConsolidationRequest, ConsolidationResult };
