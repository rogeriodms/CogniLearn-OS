import { and, asc, desc, eq, lte, sql } from 'drizzle-orm';
import type { BetterSQLite3Database } from 'drizzle-orm/better-sqlite3';
import type { ConceptId, LearnerId } from '@cognilearn/shared';
import { createConceptId } from '@cognilearn/shared';
import type {
  IMemoryRepository,
  MemoryCreateInput,
  MemoryUpdatePatch,
} from '../../application/ports/memory-repository.js';
import type { IMasteryRepository } from '../../application/ports/mastery-repository.js';
import type { IReviewRepository } from '../../application/ports/review-repository.js';
import { MasteryRecord } from '../../domain/entities/mastery-record.js';
import { ReviewSchedule } from '../../domain/entities/review-schedule.js';
import type { MemoryRecordProps, MemoryStatus, MemoryType } from '../../domain/types.js';
import { clamp01 } from '../../domain/utils.js';
import {
  memories,
  memoryEvents,
  masteryScores,
  reviews,
} from '../schema/memory.js';
import type { schema } from '../schema/index.js';

type Db = BetterSQLite3Database<typeof schema>;

function rowToMemory(row: typeof memories.$inferSelect): MemoryRecordProps {
  return {
    id: row.id,
    learnerId: row.learnerId as LearnerId,
    type: row.type as MemoryType,
    content: row.content,
    topicIds: JSON.parse(row.topicIds) as string[],
    importance: row.importance,
    confidence: row.confidence,
    source: row.source,
    sourceId: row.sourceId,
    decayRate: row.decayRate,
    accessCount: row.accessCount,
    status: row.status as MemoryStatus,
    metadata: JSON.parse(row.metadata) as Record<string, unknown>,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
    lastAccessedAt: row.lastAccessedAt,
  };
}

export class DrizzleMemoryRepository implements IMemoryRepository {
  constructor(private readonly db: Db) {}

  async findById(id: string): Promise<MemoryRecordProps | null> {
    const rows = await this.db.select().from(memories).where(eq(memories.id, id)).limit(1);
    return rows[0] ? rowToMemory(rows[0]) : null;
  }

  async findByLearner(
    learnerId: LearnerId,
    options?: { status?: MemoryStatus; type?: MemoryType; limit?: number },
  ): Promise<MemoryRecordProps[]> {
    const conditions = [eq(memories.learnerId, learnerId)];
    if (options?.status) {
      conditions.push(eq(memories.status, options.status));
    }
    if (options?.type) {
      conditions.push(eq(memories.type, options.type));
    }

    let query = this.db
      .select()
      .from(memories)
      .where(and(...conditions))
      .orderBy(desc(memories.importance));

    if (options?.limit) {
      query = query.limit(options.limit) as typeof query;
    }

    const rows = await query;
    return rows.map(rowToMemory);
  }

  async save(memory: MemoryCreateInput, at: Date): Promise<MemoryRecordProps> {
    const row = {
      id: memory.id,
      learnerId: memory.learnerId,
      type: memory.type,
      content: memory.content,
      topicIds: JSON.stringify(memory.topicIds ?? []),
      importance: clamp01(memory.importance ?? 0.5),
      confidence: clamp01(memory.confidence ?? 0.8),
      source: memory.source,
      sourceId: memory.sourceId ?? null,
      decayRate: memory.decayRate ?? 0.02,
      accessCount: 0,
      status: 'active' as const,
      metadata: JSON.stringify(memory.metadata ?? {}),
      createdAt: at,
      updatedAt: at,
      lastAccessedAt: at,
    };

    await this.db.insert(memories).values(row);

    await this.appendEvent({
      id: crypto.randomUUID(),
      learnerId: memory.learnerId,
      memoryId: memory.id,
      eventType: 'memory.created',
      payload: {
        schemaVersion: 1,
        memory: rowToMemory({ ...row, embedding: null }),
      },
      at,
    });

    return rowToMemory({ ...row, embedding: null });
  }

  async update(id: string, patch: MemoryUpdatePatch): Promise<MemoryRecordProps> {
    const existing = await this.findById(id);
    if (!existing) {
      throw new Error(`Memory not found: ${id}`);
    }

    const updatedAt = patch.updatedAt ?? new Date();
    await this.db
      .update(memories)
      .set({
        importance: patch.importance,
        confidence: patch.confidence,
        status: patch.status,
        accessCount: patch.accessCount,
        content: patch.content,
        lastAccessedAt: patch.lastAccessedAt,
        updatedAt,
      })
      .where(eq(memories.id, id));

    await this.appendEvent({
      id: crypto.randomUUID(),
      learnerId: existing.learnerId,
      memoryId: id,
      eventType: 'memory.updated',
      payload: {
        schemaVersion: 1,
        memoryId: id,
        patch,
        previousValues: existing,
        reason: 'consolidation_decay',
      },
      at: updatedAt,
    });

    const refreshed = await this.findById(id);
    if (!refreshed) {
      throw new Error(`Memory not found after update: ${id}`);
    }
    return refreshed;
  }

  async appendEvent(params: {
    id: string;
    learnerId: LearnerId;
    memoryId: string | null;
    eventType: string;
    payload: Record<string, unknown>;
    correlationId?: string | null;
    at: Date;
  }): Promise<number> {
    const sequence = await this.getNextSequence(params.learnerId);
    await this.db.insert(memoryEvents).values({
      id: params.id,
      learnerId: params.learnerId,
      memoryId: params.memoryId,
      eventType: params.eventType,
      payload: JSON.stringify(params.payload),
      sequenceNum: sequence,
      correlationId: params.correlationId ?? null,
      createdAt: params.at,
    });
    return sequence;
  }

  async getNextSequence(learnerId: LearnerId): Promise<number> {
    const rows = await this.db
      .select({ maxSeq: sql<number>`coalesce(max(${memoryEvents.sequenceNum}), 0)` })
      .from(memoryEvents)
      .where(eq(memoryEvents.learnerId, learnerId));
    return (rows[0]?.maxSeq ?? 0) + 1;
  }
}

function rowToMastery(row: typeof masteryScores.$inferSelect): MasteryRecord {
  const metadata = JSON.parse(row.metadata) as {
    history?: Array<{ at: string; level: number; trigger: string }>;
    correctStreak?: number;
    incorrectStreak?: number;
    reviewCount?: number;
    nextReviewAt?: string;
    lastReviewedAt?: string;
  };

  return MasteryRecord.fromProps({
    id: row.id,
    learnerId: row.learnerId as LearnerId,
    conceptId: createConceptId('pack', row.topicId) as ConceptId,
    packId: row.packId,
    topicName: row.topicName,
    level: row.score,
    confidence: row.confidence,
    lastReviewedAt: metadata.lastReviewedAt
      ? new Date(metadata.lastReviewedAt)
      : (row.lastAttemptAt ?? row.updatedAt),
    nextReviewAt: metadata.nextReviewAt
      ? new Date(metadata.nextReviewAt)
      : row.updatedAt,
    reviewCount: metadata.reviewCount ?? 0,
    correctStreak: metadata.correctStreak ?? 0,
    incorrectStreak: metadata.incorrectStreak ?? 0,
    totalAttempts: row.totalAttempts,
    correctAttempts: row.correctAttempts,
    history: (metadata.history ?? []).map((h) => ({
      at: new Date(h.at),
      level: h.level,
      trigger: h.trigger as 'attempt' | 'consolidation' | 'decay' | 'manual',
    })),
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  });
}

export class DrizzleMasteryRepository implements IMasteryRepository {
  constructor(private readonly db: Db) {}

  async findByLearnerAndConcept(
    learnerId: LearnerId,
    conceptId: ConceptId,
  ): Promise<MasteryRecord | null> {
    const { conceptSlug } = parseConceptForStorage(conceptId);
    const rows = await this.db
      .select()
      .from(masteryScores)
      .where(and(eq(masteryScores.learnerId, learnerId), eq(masteryScores.topicId, conceptSlug)))
      .limit(1);
    return rows[0] ? rowToMastery(rows[0]) : null;
  }

  async findByLearner(learnerId: LearnerId): Promise<MasteryRecord[]> {
    const rows = await this.db
      .select()
      .from(masteryScores)
      .where(eq(masteryScores.learnerId, learnerId));
    return rows.map(rowToMastery);
  }

  async save(record: MasteryRecord): Promise<MasteryRecord> {
    const props = record.toProps();
    const topicId = parseConceptForStorage(props.conceptId).conceptSlug;
    const metadata = {
      history: props.history.map((h) => ({
        at: h.at.toISOString(),
        level: h.level,
        trigger: h.trigger,
      })),
      correctStreak: props.correctStreak,
      incorrectStreak: props.incorrectStreak,
      reviewCount: props.reviewCount,
      nextReviewAt: props.nextReviewAt.toISOString(),
      lastReviewedAt: props.lastReviewedAt.toISOString(),
    };

    await this.db
      .insert(masteryScores)
      .values({
        id: props.id,
        learnerId: props.learnerId,
        packId: props.packId,
        topicId,
        topicName: props.topicName,
        score: props.level,
        confidence: props.confidence,
        totalAttempts: props.totalAttempts,
        correctAttempts: props.correctAttempts,
        lastAttemptAt: props.updatedAt,
        metadata: JSON.stringify(metadata),
        createdAt: props.createdAt,
        updatedAt: props.updatedAt,
      })
      .onConflictDoUpdate({
        target: [masteryScores.learnerId, masteryScores.packId, masteryScores.topicId],
        set: {
          score: props.level,
          confidence: props.confidence,
          totalAttempts: props.totalAttempts,
          correctAttempts: props.correctAttempts,
          lastAttemptAt: props.updatedAt,
          metadata: JSON.stringify(metadata),
          updatedAt: props.updatedAt,
        },
      });

    return record;
  }
}

function rowToReview(row: typeof reviews.$inferSelect): ReviewSchedule {
  return ReviewSchedule.fromProps({
    id: row.id,
    learnerId: row.learnerId as LearnerId,
    packId: row.packId,
    topicId: row.topicId,
    topicName: row.topicName,
    easeFactor: row.easeFactor,
    intervalDays: row.intervalDays,
    repetitions: row.repetitions,
    quality: row.quality,
    dueAt: row.dueAt,
    lastReviewAt: row.lastReviewAt,
    nextReviewAt: row.nextReviewAt,
    source: row.source as ReviewSchedule['source'],
    sourceId: row.sourceId,
    priority: row.priority as ReviewSchedule['priority'],
    status: row.status as ReviewSchedule['status'],
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  });
}

export class DrizzleReviewRepository implements IReviewRepository {
  constructor(private readonly db: Db) {}

  async findById(id: string): Promise<ReviewSchedule | null> {
    const rows = await this.db.select().from(reviews).where(eq(reviews.id, id)).limit(1);
    return rows[0] ? rowToReview(rows[0]) : null;
  }

  async findDue(learnerId: LearnerId, before: Date): Promise<ReviewSchedule[]> {
    const rows = await this.db
      .select()
      .from(reviews)
      .where(
        and(
          eq(reviews.learnerId, learnerId),
          eq(reviews.status, 'active'),
          lte(reviews.dueAt, before),
        ),
      )
      .orderBy(asc(reviews.dueAt));
    return rows.map(rowToReview);
  }

  async findByLearner(learnerId: LearnerId): Promise<ReviewSchedule[]> {
    const rows = await this.db
      .select()
      .from(reviews)
      .where(eq(reviews.learnerId, learnerId));
    return rows.map(rowToReview);
  }

  async save(schedule: ReviewSchedule): Promise<ReviewSchedule> {
    const props = schedule.toProps();
    await this.db
      .insert(reviews)
      .values({
        id: props.id,
        learnerId: props.learnerId,
        packId: props.packId,
        topicId: props.topicId,
        topicName: props.topicName,
        easeFactor: props.easeFactor,
        intervalDays: props.intervalDays,
        repetitions: props.repetitions,
        quality: props.quality,
        dueAt: props.dueAt,
        lastReviewAt: props.lastReviewAt,
        nextReviewAt: props.nextReviewAt,
        source: props.source,
        sourceId: props.sourceId,
        priority: props.priority,
        status: props.status,
        metadata: '{}',
        createdAt: props.createdAt,
        updatedAt: props.updatedAt,
      })
      .onConflictDoUpdate({
        target: reviews.id,
        set: {
          easeFactor: props.easeFactor,
          intervalDays: props.intervalDays,
          repetitions: props.repetitions,
          quality: props.quality,
          dueAt: props.dueAt,
          lastReviewAt: props.lastReviewAt,
          nextReviewAt: props.nextReviewAt,
          status: props.status,
          updatedAt: props.updatedAt,
        },
      });
    return schedule;
  }
}

function parseConceptForStorage(conceptId: ConceptId): { conceptSlug: string } {
  const idx = conceptId.indexOf(':');
  return { conceptSlug: idx >= 0 ? conceptId.slice(idx + 1) : conceptId };
}
