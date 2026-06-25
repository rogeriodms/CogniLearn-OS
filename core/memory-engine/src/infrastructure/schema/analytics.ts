import { index, integer, sqliteTable, text } from 'drizzle-orm/sqlite-core';
import { learners } from './core.js';
import { sessions } from './learning.js';

export const analyticsEvents = sqliteTable(
  'analytics_events',
  {
    id: text('id').primaryKey(),
    learnerId: text('learner_id')
      .notNull()
      .references(() => learners.id, { onDelete: 'cascade' }),
    eventType: text('event_type').notNull(),
    eventCategory: text('event_category').notNull().default('learning'),
    payload: text('payload').notNull().default('{}'),
    sessionId: text('session_id').references(() => sessions.id, { onDelete: 'set null' }),
    packId: text('pack_id'),
    lessonId: text('lesson_id'),
    exerciseId: text('exercise_id'),
    occurredAt: integer('occurred_at', { mode: 'timestamp_ms' }).notNull(),
    createdAt: integer('created_at', { mode: 'timestamp_ms' }).notNull(),
  },
  (t) => ({
    learnerOccurredIdx: index('idx_analytics_learner_occurred').on(t.learnerId, t.occurredAt),
    typeIdx: index('idx_analytics_type').on(t.eventType),
    sessionIdx: index('idx_analytics_session').on(t.sessionId),
  }),
);
