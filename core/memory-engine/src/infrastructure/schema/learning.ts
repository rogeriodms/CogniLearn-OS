import { index, integer, real, sqliteTable, text, uniqueIndex } from 'drizzle-orm/sqlite-core';
import { learners } from './core.js';

export const knowledgePacks = sqliteTable(
  'knowledge_packs',
  {
    id: text('id').primaryKey(),
    slug: text('slug').notNull().unique(),
    title: text('title').notNull(),
    description: text('description').notNull().default(''),
    version: text('version').notNull().default('1.0.0'),
    language: text('language').notNull().default('en'),
    domain: text('domain').notNull(),
    installPath: text('install_path'),
    sizeBytes: integer('size_bytes').notNull().default(0),
    lessonCount: integer('lesson_count').notNull().default(0),
    status: text('status').notNull().default('available'),
    installedAt: integer('installed_at', { mode: 'timestamp_ms' }),
    metadata: text('metadata').notNull().default('{}'),
    createdAt: integer('created_at', { mode: 'timestamp_ms' }).notNull(),
    updatedAt: integer('updated_at', { mode: 'timestamp_ms' }).notNull(),
  },
  (t) => ({
    statusIdx: index('idx_packs_status').on(t.status),
    slugIdx: uniqueIndex('idx_packs_slug').on(t.slug),
  }),
);

export const knowledgeConcepts = sqliteTable(
  'knowledge_concepts',
  {
    id: text('id').primaryKey(),
    packId: text('pack_id')
      .notNull()
      .references(() => knowledgePacks.id, { onDelete: 'cascade' }),
    slug: text('slug').notNull(),
    label: text('label').notNull(),
    description: text('description').notNull().default(''),
    domain: text('domain').notNull().default('general'),
    difficulty: text('difficulty').notNull().default('beginner'),
    bloomLevel: text('bloom_level'),
    lessonIds: text('lesson_ids').notNull().default('[]'),
    topicIds: text('topic_ids').notNull().default('[]'),
    metadata: text('metadata').notNull().default('{}'),
    createdAt: integer('created_at', { mode: 'timestamp_ms' }).notNull(),
    updatedAt: integer('updated_at', { mode: 'timestamp_ms' }).notNull(),
  },
  (t) => ({
    packSlugIdx: uniqueIndex('idx_concepts_pack_slug').on(t.packId, t.slug),
    packDomainIdx: index('idx_concepts_pack_domain').on(t.packId, t.domain),
    difficultyIdx: index('idx_concepts_difficulty').on(t.packId, t.difficulty),
  }),
);

export const conceptEdges = sqliteTable(
  'concept_edges',
  {
    id: text('id').primaryKey(),
    packId: text('pack_id')
      .notNull()
      .references(() => knowledgePacks.id, { onDelete: 'cascade' }),
    sourceConceptId: text('source_concept_id')
      .notNull()
      .references(() => knowledgeConcepts.id, { onDelete: 'cascade' }),
    targetConceptId: text('target_concept_id')
      .notNull()
      .references(() => knowledgeConcepts.id, { onDelete: 'cascade' }),
    relationType: text('relation_type').notNull().default('prerequisite'),
    weight: real('weight').notNull().default(1.0),
    metadata: text('metadata').notNull().default('{}'),
    createdAt: integer('created_at', { mode: 'timestamp_ms' }).notNull(),
  },
  (t) => ({
    uniqueEdge: uniqueIndex('idx_concept_edges_unique').on(
      t.packId,
      t.sourceConceptId,
      t.targetConceptId,
      t.relationType,
    ),
    sourceIdx: index('idx_concept_edges_source').on(t.packId, t.sourceConceptId),
    targetIdx: index('idx_concept_edges_target').on(t.packId, t.targetConceptId),
  }),
);

export const lessons = sqliteTable(
  'lessons',
  {
    id: text('id').primaryKey(),
    packId: text('pack_id')
      .notNull()
      .references(() => knowledgePacks.id, { onDelete: 'cascade' }),
    slug: text('slug').notNull(),
    title: text('title').notNull(),
    description: text('description').notNull().default(''),
    content: text('content').notNull(),
    orderIndex: integer('order_index').notNull().default(0),
    topicId: text('topic_id').notNull(),
    topicName: text('topic_name').notNull(),
    estimatedMinutes: integer('estimated_minutes').notNull().default(15),
    difficulty: text('difficulty').notNull().default('beginner'),
    prerequisiteLessonIds: text('prerequisite_lesson_ids').notNull().default('[]'),
    metadata: text('metadata').notNull().default('{}'),
    createdAt: integer('created_at', { mode: 'timestamp_ms' }).notNull(),
    updatedAt: integer('updated_at', { mode: 'timestamp_ms' }).notNull(),
  },
  (t) => ({
    packOrderIdx: index('idx_lessons_pack_order').on(t.packId, t.orderIndex),
    packSlugIdx: uniqueIndex('idx_lessons_pack_slug').on(t.packId, t.slug),
  }),
);

export const exercises = sqliteTable(
  'exercises',
  {
    id: text('id').primaryKey(),
    lessonId: text('lesson_id')
      .notNull()
      .references(() => lessons.id, { onDelete: 'cascade' }),
    packId: text('pack_id')
      .notNull()
      .references(() => knowledgePacks.id, { onDelete: 'cascade' }),
    type: text('type').notNull(),
    question: text('question').notNull(),
    options: text('options').notNull().default('[]'),
    correctAnswer: text('correct_answer').notNull(),
    explanation: text('explanation').notNull().default(''),
    orderIndex: integer('order_index').notNull().default(0),
    topicId: text('topic_id').notNull(),
    difficulty: text('difficulty').notNull().default('beginner'),
    points: integer('points').notNull().default(10),
    metadata: text('metadata').notNull().default('{}'),
    createdAt: integer('created_at', { mode: 'timestamp_ms' }).notNull(),
    updatedAt: integer('updated_at', { mode: 'timestamp_ms' }).notNull(),
  },
  (t) => ({
    lessonOrderIdx: index('idx_exercises_lesson_order').on(t.lessonId, t.orderIndex),
    topicIdx: index('idx_exercises_topic').on(t.packId, t.topicId),
  }),
);

export const sessions = sqliteTable(
  'sessions',
  {
    id: text('id').primaryKey(),
    learnerId: text('learner_id')
      .notNull()
      .references(() => learners.id, { onDelete: 'cascade' }),
    packId: text('pack_id')
      .notNull()
      .references(() => knowledgePacks.id, { onDelete: 'restrict' }),
    lessonId: text('lesson_id')
      .notNull()
      .references(() => lessons.id, { onDelete: 'restrict' }),
    status: text('status').notNull().default('active'),
    currentExerciseIndex: integer('current_exercise_index').notNull().default(0),
    totalExercises: integer('total_exercises').notNull().default(0),
    correctCount: integer('correct_count').notNull().default(0),
    startedAt: integer('started_at', { mode: 'timestamp_ms' }).notNull(),
    endedAt: integer('ended_at', { mode: 'timestamp_ms' }),
    pausedAt: integer('paused_at', { mode: 'timestamp_ms' }),
    durationMs: integer('duration_ms').notNull().default(0),
    metadata: text('metadata').notNull().default('{}'),
    createdAt: integer('created_at', { mode: 'timestamp_ms' }).notNull(),
    updatedAt: integer('updated_at', { mode: 'timestamp_ms' }).notNull(),
  },
  (t) => ({
    learnerStatusIdx: index('idx_sessions_learner_status').on(t.learnerId, t.status),
    learnerStartedIdx: index('idx_sessions_learner_started').on(t.learnerId, t.startedAt),
  }),
);

export const exerciseAttempts = sqliteTable(
  'exercise_attempts',
  {
    id: text('id').primaryKey(),
    sessionId: text('session_id')
      .notNull()
      .references(() => sessions.id, { onDelete: 'cascade' }),
    exerciseId: text('exercise_id')
      .notNull()
      .references(() => exercises.id, { onDelete: 'restrict' }),
    learnerId: text('learner_id')
      .notNull()
      .references(() => learners.id, { onDelete: 'cascade' }),
    answer: text('answer').notNull(),
    isCorrect: integer('is_correct').notNull().default(0),
    score: real('score').notNull().default(0),
    timeSpentMs: integer('time_spent_ms').notNull().default(0),
    hintUsed: integer('hint_used').notNull().default(0),
    attemptNumber: integer('attempt_number').notNull().default(1),
    feedback: text('feedback'),
    metadata: text('metadata').notNull().default('{}'),
    createdAt: integer('created_at', { mode: 'timestamp_ms' }).notNull(),
  },
  (t) => ({
    sessionIdx: index('idx_attempts_session').on(t.sessionId, t.createdAt),
    learnerExerciseIdx: index('idx_attempts_learner_exercise').on(t.learnerId, t.exerciseId),
    learnerCreatedIdx: index('idx_attempts_learner_created').on(t.learnerId, t.createdAt),
  }),
);
