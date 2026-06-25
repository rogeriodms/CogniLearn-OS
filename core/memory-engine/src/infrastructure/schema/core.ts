import { index, integer, real, sqliteTable, text, uniqueIndex } from 'drizzle-orm/sqlite-core';

export const learners = sqliteTable(
  'learners',
  {
    id: text('id').primaryKey(),
    displayName: text('display_name').notNull(),
    avatarUri: text('avatar_uri'),
    primaryGoal: text('primary_goal'),
    locale: text('locale').notNull().default('pt-PT'),
    timezone: text('timezone').notNull().default('Europe/Lisbon'),
    status: text('status').notNull().default('active'),
    metadata: text('metadata').notNull().default('{}'),
    createdAt: integer('created_at', { mode: 'timestamp_ms' }).notNull(),
    updatedAt: integer('updated_at', { mode: 'timestamp_ms' }).notNull(),
  },
  (t) => ({
    statusIdx: index('idx_learners_status').on(t.status),
  }),
);

export const settings = sqliteTable(
  'settings',
  {
    key: text('key').primaryKey(),
    value: text('value').notNull(),
    category: text('category').notNull().default('general'),
    updatedAt: integer('updated_at', { mode: 'timestamp_ms' }).notNull(),
  },
  (t) => ({
    categoryIdx: index('idx_settings_category').on(t.category),
  }),
);

export const learnerAuth = sqliteTable(
  'learner_auth',
  {
    learnerId: text('learner_id')
      .primaryKey()
      .references(() => learners.id, { onDelete: 'cascade' }),
    pinHash: text('pin_hash'),
    pinSalt: text('pin_salt'),
    pinAlgorithm: text('pin_algorithm').notNull().default('argon2id'),
    biometricEnabled: integer('biometric_enabled').notNull().default(0),
    failedAttempts: integer('failed_attempts').notNull().default(0),
    lockedUntil: integer('locked_until', { mode: 'timestamp_ms' }),
    lastAuthAt: integer('last_auth_at', { mode: 'timestamp_ms' }),
    createdAt: integer('created_at', { mode: 'timestamp_ms' }).notNull(),
    updatedAt: integer('updated_at', { mode: 'timestamp_ms' }).notNull(),
  },
  (t) => ({
    lockedIdx: index('idx_learner_auth_locked').on(t.lockedUntil),
  }),
);

export const digitalTwins = sqliteTable(
  'digital_twins',
  {
    learnerId: text('learner_id')
      .primaryKey()
      .references(() => learners.id, { onDelete: 'cascade' }),
    version: integer('version').notNull().default(1),
    data: text('data').notNull(),
    summary: text('summary').notNull(),
    strengths: text('strengths').notNull().default('[]'),
    weaknesses: text('weaknesses').notNull().default('[]'),
    learningStyle: text('learning_style'),
    updatedAt: integer('updated_at', { mode: 'timestamp_ms' }).notNull(),
  },
  (t) => ({
    updatedIdx: index('idx_digital_twins_updated').on(t.updatedAt),
  }),
);

export const twinSnapshots = sqliteTable(
  'twin_snapshots',
  {
    id: text('id').primaryKey(),
    learnerId: text('learner_id')
      .notNull()
      .references(() => learners.id, { onDelete: 'cascade' }),
    version: integer('version').notNull(),
    data: text('data').notNull(),
    summary: text('summary').notNull(),
    triggerEvent: text('trigger_event').notNull(),
    triggerId: text('trigger_id'),
    dataHash: text('data_hash').notNull(),
    createdAt: integer('created_at', { mode: 'timestamp_ms' }).notNull(),
  },
  (t) => ({
    learnerVersionIdx: index('idx_twin_snapshots_learner_version').on(t.learnerId, t.version),
    learnerCreatedIdx: index('idx_twin_snapshots_learner_created').on(t.learnerId, t.createdAt),
    learnerVersionUnique: uniqueIndex('twin_snapshots_learner_version_unique').on(
      t.learnerId,
      t.version,
    ),
  }),
);

export const goals = sqliteTable(
  'goals',
  {
    id: text('id').primaryKey(),
    learnerId: text('learner_id')
      .notNull()
      .references(() => learners.id, { onDelete: 'cascade' }),
    type: text('type').notNull(),
    title: text('title').notNull(),
    targetValue: real('target_value').notNull(),
    currentValue: real('current_value').notNull().default(0),
    unit: text('unit').notNull().default('minutes'),
    packId: text('pack_id'),
    topicId: text('topic_id'),
    status: text('status').notNull().default('active'),
    dueAt: integer('due_at', { mode: 'timestamp_ms' }),
    metadata: text('metadata').notNull().default('{}'),
    createdAt: integer('created_at', { mode: 'timestamp_ms' }).notNull(),
    updatedAt: integer('updated_at', { mode: 'timestamp_ms' }).notNull(),
  },
  (t) => ({
    learnerStatusIdx: index('idx_goals_learner_status').on(t.learnerId, t.status),
    dueIdx: index('idx_goals_due').on(t.learnerId, t.dueAt),
  }),
);
