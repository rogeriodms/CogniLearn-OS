import type { ConceptId, LearnerId } from '@cognilearn/shared';
import type {
  IMemoryRepository,
  IMasteryRepository,
  IReviewRepository,
  MemoryCreateInput,
  MemoryUpdatePatch,
} from '@cognilearn/memory-engine';
import {
  MasteryRecord,
  ReviewSchedule,
  type MemoryRecordProps,
  type MemoryStatus,
  type MemoryType,
} from '@cognilearn/memory-engine';

export class InMemoryMemoryRepository implements IMemoryRepository {
  private readonly records = new Map<string, MemoryRecordProps>();
  private sequences = new Map<string, number>();

  async findById(id: string): Promise<MemoryRecordProps | null> {
    return this.records.get(id) ?? null;
  }

  async findByLearner(
    learnerId: LearnerId,
    options?: { status?: MemoryStatus; type?: MemoryType; limit?: number },
  ): Promise<MemoryRecordProps[]> {
    let rows = [...this.records.values()].filter((row) => row.learnerId === learnerId);
    if (options?.status) {
      rows = rows.filter((row) => row.status === options.status);
    }
    if (options?.type) {
      rows = rows.filter((row) => row.type === options.type);
    }
    if (options?.limit) {
      rows = rows.slice(0, options.limit);
    }
    return rows;
  }

  async save(memory: MemoryCreateInput, at: Date): Promise<MemoryRecordProps> {
    const record: MemoryRecordProps = {
      id: memory.id,
      learnerId: memory.learnerId,
      type: memory.type,
      content: memory.content,
      topicIds: memory.topicIds ?? [],
      importance: memory.importance ?? 0.5,
      confidence: memory.confidence ?? 0.8,
      source: memory.source,
      sourceId: memory.sourceId ?? null,
      decayRate: memory.decayRate ?? 0.05,
      status: 'active',
      accessCount: 0,
      metadata: memory.metadata ?? {},
      createdAt: at,
      updatedAt: at,
      lastAccessedAt: at,
    };
    this.records.set(record.id, record);
    return record;
  }

  async update(id: string, patch: MemoryUpdatePatch): Promise<MemoryRecordProps> {
    const existing = this.records.get(id);
    if (!existing) {
      throw new Error(`Memory not found: ${id}`);
    }
    const updated: MemoryRecordProps = {
      ...existing,
      ...patch,
      updatedAt: patch.updatedAt ?? new Date(),
    };
    this.records.set(id, updated);
    return updated;
  }

  async appendEvent(): Promise<number> {
    return 1;
  }

  async getNextSequence(learnerId: LearnerId): Promise<number> {
    const next = (this.sequences.get(learnerId) ?? 0) + 1;
    this.sequences.set(learnerId, next);
    return next;
  }
}

export class InMemoryMasteryRepository implements IMasteryRepository {
  private readonly records = new Map<string, MasteryRecord>();

  private key(learnerId: LearnerId, conceptId: ConceptId): string {
    return `${learnerId}:${conceptId}`;
  }

  async findByLearnerAndConcept(
    learnerId: LearnerId,
    conceptId: ConceptId,
  ): Promise<MasteryRecord | null> {
    return this.records.get(this.key(learnerId, conceptId)) ?? null;
  }

  async findByLearner(learnerId: LearnerId): Promise<MasteryRecord[]> {
    return [...this.records.values()].filter((record) => record.learnerId === learnerId);
  }

  async save(record: MasteryRecord): Promise<MasteryRecord> {
    this.records.set(this.key(record.learnerId, record.conceptId), record);
    return record;
  }
}

export class InMemoryReviewRepository implements IReviewRepository {
  private readonly records = new Map<string, ReviewSchedule>();

  async findById(id: string): Promise<ReviewSchedule | null> {
    return this.records.get(id) ?? null;
  }

  async findDue(learnerId: LearnerId, before: Date): Promise<ReviewSchedule[]> {
    return [...this.records.values()].filter(
      (record) => record.learnerId === learnerId && record.dueAt <= before,
    );
  }

  async findByLearner(learnerId: LearnerId): Promise<ReviewSchedule[]> {
    return [...this.records.values()].filter((record) => record.learnerId === learnerId);
  }

  async save(schedule: ReviewSchedule): Promise<ReviewSchedule> {
    this.records.set(schedule.id, schedule);
    return schedule;
  }
}

export function createInMemoryMemoryRepositories(): {
  memory: InMemoryMemoryRepository;
  mastery: InMemoryMasteryRepository;
  review: InMemoryReviewRepository;
} {
  return {
    memory: new InMemoryMemoryRepository(),
    mastery: new InMemoryMasteryRepository(),
    review: new InMemoryReviewRepository(),
  };
}
