import type { LearnerId } from '@cognilearn/shared';
import type { MemoryRecordProps, MemoryStatus, MemoryType } from '../../domain/types.js';

export interface MemoryCreateInput {
  readonly id: string;
  readonly learnerId: LearnerId;
  readonly type: MemoryType;
  readonly content: string;
  readonly topicIds?: readonly string[];
  readonly importance?: number;
  readonly confidence?: number;
  readonly source: string;
  readonly sourceId?: string | null;
  readonly decayRate?: number;
  readonly metadata?: Record<string, unknown>;
}

export interface MemoryUpdatePatch {
  readonly importance?: number;
  readonly confidence?: number;
  readonly status?: MemoryStatus;
  readonly accessCount?: number;
  readonly content?: string;
  readonly lastAccessedAt?: Date;
  readonly updatedAt?: Date;
}

export interface IMemoryRepository {
  findById(id: string): Promise<MemoryRecordProps | null>;
  findByLearner(
    learnerId: LearnerId,
    options?: { status?: MemoryStatus; type?: MemoryType; limit?: number },
  ): Promise<MemoryRecordProps[]>;
  save(memory: MemoryCreateInput, at: Date): Promise<MemoryRecordProps>;
  update(id: string, patch: MemoryUpdatePatch): Promise<MemoryRecordProps>;
  appendEvent(params: {
    id: string;
    learnerId: LearnerId;
    memoryId: string | null;
    eventType: string;
    payload: Record<string, unknown>;
    correlationId?: string | null;
    at: Date;
  }): Promise<number>;
  getNextSequence(learnerId: LearnerId): Promise<number>;
}
