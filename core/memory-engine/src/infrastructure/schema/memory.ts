import { blob, index, integer, real, sqliteTable, text, uniqueIndex } from 'drizzle-orm/sqlite-core';
import { learners } from './core.js';
import { knowledgePacks, sessions } from './learning.js';

export const memories = sqliteTable('memories', {
  id: text('id').primaryKey(),
  learnerId: text('learner_id')
    .notNull()
    .references(() => learners.id, { onDelete: 'cascade' }),
  type: text('type').notNull(),
  content: text('content').notNull(),
  topicIds: text('topic_ids').notNull().default('[]'),
  importance: real('importance').notNull().default(0.5),
  confidence: real('confidence').notNull().default(0.8),
  embedding: blob('embedding'),
  source: text('source').notNull(),
  sourceId: text('source_id'),
  decayRate: real('decay_rate').notNull(),
  accessCount: integer('access_count').notNull().default(0),
  status: text('status').notNull().default('active'),
  metadata: text('metadata').notNull().default('{}'),
  createdAt: integer('created_at', { mode: 'timestamp_ms' }).notNull(),
  updatedAt: integer('updated_at', { mode: 'timestamp_ms' }).notNull(),
  lastAccessedAt: integer('last_accessed_at', { mode: 'timestamp_ms' }).notNull(),
});

export const memoryRelations = sqliteTable(
  'memory_relations',
  {
    id: text('id').primaryKey(),
    learnerId: text('learner_id')
      .notNull()
      .references(() => learners.id, { onDelete: 'cascade' }),
    sourceMemoryId: text('source_memory_id')
      .notNull()
      .references(() => memories.id, { onDelete: 'cascade' }),
    targetMemoryId: text('target_memory_id')
      .notNull()
      .references(() => memories.id, { onDelete: 'cascade' }),
    relationType: text('relation_type').notNull(),
    strength: real('strength').notNull().default(0.5),
    bidirectional: integer('bidirectional').notNull().default(0),
    metadata: text('metadata').notNull().default('{}'),
    createdAt: integer('created_at', { mode: 'timestamp_ms' }).notNull(),
  },
  (t) => ({
    uniqueRelation: uniqueIndex('idx_memory_relations_unique').on(
      t.learnerId,
      t.sourceMemoryId,
      t.targetMemoryId,
      t.relationType,
    ),
    sourceIdx: index('idx_memory_relations_source').on(t.learnerId, t.sourceMemoryId),
    targetIdx: index('idx_memory_relations_target').on(t.learnerId, t.targetMemoryId),
    typeIdx: index('idx_memory_relations_type').on(t.learnerId, t.relationType),
  }),
);

export const memoryEvents = sqliteTable(
  'memory_events',
  {
    id: text('id').primaryKey(),
    learnerId: text('learner_id')
      .notNull()
      .references(() => learners.id, { onDelete: 'cascade' }),
    memoryId: text('memory_id').references(() => memories.id, { onDelete: 'set null' }),
    eventType: text('event_type').notNull(),
    payload: text('payload').notNull().default('{}'),
    sequenceNum: integer('sequence_num').notNull(),
    correlationId: text('correlation_id'),
    createdAt: integer('created_at', { mode: 'timestamp_ms' }).notNull(),
  },
  (t) => ({
    learnerSeqIdx: index('idx_memory_events_learner_seq').on(t.learnerId, t.sequenceNum),
    memoryIdx: index('idx_memory_events_memory').on(t.memoryId, t.createdAt),
    correlationIdx: index('idx_memory_events_correlation').on(t.correlationId),
    typeCreatedIdx: index('idx_memory_events_type_created').on(
      t.learnerId,
      t.eventType,
      t.createdAt,
    ),
  }),
);

export const masteryScores = sqliteTable(
  'mastery_scores',
  {
    id: text('id').primaryKey(),
    learnerId: text('learner_id')
      .notNull()
      .references(() => learners.id, { onDelete: 'cascade' }),
    packId: text('pack_id')
      .notNull()
      .references(() => knowledgePacks.id, { onDelete: 'cascade' }),
    topicId: text('topic_id').notNull(),
    topicName: text('topic_name').notNull(),
    score: real('score').notNull().default(0),
    confidence: real('confidence').notNull().default(0.5),
    totalAttempts: integer('total_attempts').notNull().default(0),
    correctAttempts: integer('correct_attempts').notNull().default(0),
    lastAttemptAt: integer('last_attempt_at', { mode: 'timestamp_ms' }),
    metadata: text('metadata').notNull().default('{}'),
    createdAt: integer('created_at', { mode: 'timestamp_ms' }).notNull(),
    updatedAt: integer('updated_at', { mode: 'timestamp_ms' }).notNull(),
  },
  (t) => ({
    learnerTopicUnique: uniqueIndex('idx_mastery_learner_topic').on(
      t.learnerId,
      t.packId,
      t.topicId,
    ),
    learnerScoreIdx: index('idx_mastery_learner_score').on(t.learnerId, t.score),
  }),
);

export const reviews = sqliteTable(
  'reviews',
  {
    id: text('id').primaryKey(),
    learnerId: text('learner_id')
      .notNull()
      .references(() => learners.id, { onDelete: 'cascade' }),
    packId: text('pack_id').references(() => knowledgePacks.id, { onDelete: 'set null' }),
    topicId: text('topic_id').notNull(),
    topicName: text('topic_name').notNull(),
    easeFactor: real('ease_factor').notNull().default(2.5),
    intervalDays: integer('interval_days').notNull().default(1),
    repetitions: integer('repetitions').notNull().default(0),
    quality: integer('quality').notNull().default(0),
    dueAt: integer('due_at', { mode: 'timestamp_ms' }).notNull(),
    lastReviewAt: integer('last_review_at', { mode: 'timestamp_ms' }),
    nextReviewAt: integer('next_review_at', { mode: 'timestamp_ms' }).notNull(),
    source: text('source').notNull(),
    sourceId: text('source_id'),
    priority: text('priority').notNull().default('medium'),
    status: text('status').notNull().default('active'),
    metadata: text('metadata').notNull().default('{}'),
    createdAt: integer('created_at', { mode: 'timestamp_ms' }).notNull(),
    updatedAt: integer('updated_at', { mode: 'timestamp_ms' }).notNull(),
  },
  (t) => ({
    learnerDueIdx: index('idx_reviews_learner_due').on(t.learnerId, t.dueAt),
    learnerStatusIdx: index('idx_reviews_learner_status').on(t.learnerId, t.status),
  }),
);

export const consolidationRuns = sqliteTable(
  'consolidation_runs',
  {
    id: text('id').primaryKey(),
    learnerId: text('learner_id')
      .notNull()
      .references(() => learners.id, { onDelete: 'cascade' }),
    status: text('status').notNull().default('running'),
    triggerSource: text('trigger_source').notNull(),
    stats: text('stats').notNull().default('{}'),
    memoriesProcessed: integer('memories_processed').notNull().default(0),
    memoriesMerged: integer('memories_merged').notNull().default(0),
    memoriesArchived: integer('memories_archived').notNull().default(0),
    relationsCreated: integer('relations_created').notNull().default(0),
    durationMs: integer('duration_ms'),
    errorMessage: text('error_message'),
    startedAt: integer('started_at', { mode: 'timestamp_ms' }).notNull(),
    completedAt: integer('completed_at', { mode: 'timestamp_ms' }),
  },
  (t) => ({
    learnerStartedIdx: index('idx_consolidation_runs_learner_started').on(
      t.learnerId,
      t.startedAt,
    ),
    statusIdx: index('idx_consolidation_runs_status').on(t.learnerId, t.status),
  }),
);

export const reflectionReports = sqliteTable(
  'reflection_reports',
  {
    id: text('id').primaryKey(),
    learnerId: text('learner_id')
      .notNull()
      .references(() => learners.id, { onDelete: 'cascade' }),
    sessionId: text('session_id').references(() => sessions.id, { onDelete: 'set null' }),
    packId: text('pack_id').references(() => knowledgePacks.id, { onDelete: 'set null' }),
    status: text('status').notNull().default('draft'),
    reportType: text('report_type').notNull().default('session'),
    content: text('content').notNull(),
    insights: text('insights').notNull().default('[]'),
    actionItems: text('action_items').notNull().default('[]'),
    sentimentScore: real('sentiment_score'),
    tokenCount: integer('token_count').notNull().default(0),
    modelId: text('model_id'),
    metadata: text('metadata').notNull().default('{}'),
    createdAt: integer('created_at', { mode: 'timestamp_ms' }).notNull(),
    publishedAt: integer('published_at', { mode: 'timestamp_ms' }),
  },
  (t) => ({
    learnerCreatedIdx: index('idx_reflection_reports_learner_created').on(
      t.learnerId,
      t.createdAt,
    ),
    sessionIdx: index('idx_reflection_reports_session').on(t.sessionId),
    publishedIdx: index('idx_reflection_reports_published').on(t.learnerId, t.publishedAt),
  }),
);
