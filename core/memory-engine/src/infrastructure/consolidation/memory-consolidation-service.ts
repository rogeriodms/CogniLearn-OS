import type { LearnerId } from '@cognilearn/shared';
import { createEventId } from '@cognilearn/shared';
import type { IMemoryRepository } from '../../application/ports/memory-repository.js';
import type {
  ConsolidationMetrics,
  ConsolidationRequest,
  ConsolidationResult,
  MemoryRecordProps,
  MemoryStatus,
} from '../../domain/types.js';
import { clamp01, daysSince } from '../../domain/utils.js';

const DEFAULT_DECAY_RATES: Record<string, number> = {
  episodic: 0.05,
  semantic: 0.01,
  procedural: 0.008,
  error: 0.03,
};

export class MemoryConsolidationService {
  constructor(private readonly memoryRepo: IMemoryRepository) {}

  async run(request: ConsolidationRequest, startedAt = Date.now()): Promise<ConsolidationResult> {
    const runId = crypto.randomUUID();
    const metrics: {
      validated: number;
      decayed: number;
      archived: number;
      merged: number;
      errors: number;
    } = {
      validated: 0,
      decayed: 0,
      archived: 0,
      merged: 0,
      errors: 0,
    };

    const scope = request.scope ?? (request.trigger === 'post_ingest' ? 'light' : 'full');
    const memories = await this.loadMemories(request.learnerId, request.memoryIds, scope);

    const validated = await this.validatePhase(memories);
    metrics.validated = validated.length;

    const deduped = this.dedupPhase(validated);
    metrics.merged = validated.length - deduped.length;

    const now = new Date();
    for (const memory of deduped) {
      try {
        const decayed = this.applyDecay(memory, now);
        if (decayed.importance !== memory.importance) {
          metrics.decayed += 1;
          await this.memoryRepo.update(memory.id, {
            importance: decayed.importance,
            updatedAt: now,
          });
        }

        if (decayed.importance < 0.1 && decayed.status === 'active') {
          metrics.archived += 1;
          await this.memoryRepo.update(memory.id, {
            status: 'archived',
            updatedAt: now,
          });
          await this.memoryRepo.appendEvent({
            id: crypto.randomUUID(),
            learnerId: request.learnerId,
            memoryId: memory.id,
            eventType: 'memory.archived',
            payload: {
              schemaVersion: 1,
              memoryId: memory.id,
              previousStatus: 'active',
              reason: 'low_importance',
            },
            at: now,
          });
        }
      } catch {
        metrics.errors += 1;
      }
    }

    await this.memoryRepo.appendEvent({
      id: crypto.randomUUID(),
      learnerId: request.learnerId,
      memoryId: null,
      eventType: 'consolidation.completed',
      payload: {
        schemaVersion: 1,
        runId,
        metrics,
        trigger: request.trigger,
      },
      at: now,
    });

    return {
      runId,
      metrics,
      success: metrics.errors === 0,
      durationMs: Date.now() - startedAt,
    };
  }

  private async loadMemories(
    learnerId: LearnerId,
    memoryIds: readonly string[] | undefined,
    scope: string,
  ): Promise<MemoryRecordProps[]> {
    const findOptions: { status: MemoryStatus; limit?: number } = { status: 'active' as MemoryStatus };
    if (scope !== 'full') {
      findOptions.limit = 100;
    }
    const all = await this.memoryRepo.findByLearner(learnerId, findOptions);

    if (!memoryIds || memoryIds.length === 0) {
      return all;
    }

    const idSet = new Set(memoryIds);
    return all.filter((m) => idSet.has(m.id));
  }

  private async validatePhase(memories: MemoryRecordProps[]): Promise<MemoryRecordProps[]> {
    const valid: MemoryRecordProps[] = [];

    for (const memory of memories) {
      const content = memory.content.trim();
      if (content.length < 10 || content.length > 2000) {
        continue;
      }

      const importance = clamp01(memory.importance);
      const confidence = clamp01(memory.confidence);
      const decayRate = memory.decayRate || DEFAULT_DECAY_RATES[memory.type] || 0.02;

      if (
        importance !== memory.importance ||
        confidence !== memory.confidence ||
        decayRate !== memory.decayRate
      ) {
        await this.memoryRepo.update(memory.id, {
          importance,
          confidence,
          updatedAt: new Date(),
        });
      }

      valid.push({ ...memory, importance, confidence, decayRate });
    }

    return valid;
  }

  private dedupPhase(memories: MemoryRecordProps[]): MemoryRecordProps[] {
    const seen = new Map<string, MemoryRecordProps>();

    for (const memory of memories) {
      const key = `${memory.type}:${memory.content.trim().toLowerCase()}`;
      if (!seen.has(key)) {
        seen.set(key, memory);
      }
    }

    return [...seen.values()];
  }

  private applyDecay(memory: MemoryRecordProps, now: Date): MemoryRecordProps {
    const days = daysSince(memory.lastAccessedAt, now);
    if (days <= 0) {
      return memory;
    }

    const decayedImportance = clamp01(
      memory.importance * Math.exp(-memory.decayRate * days),
    );

    return {
      ...memory,
      importance: decayedImportance,
    };
  }
}
