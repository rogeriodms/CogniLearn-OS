import { blob, index, integer, real, sqliteTable, text } from 'drizzle-orm/sqlite-core';
import { knowledgePacks } from './learning.js';

export const chunks = sqliteTable(
  'chunks',
  {
    id: text('id').primaryKey(),
    packId: text('pack_id')
      .notNull()
      .references(() => knowledgePacks.id, { onDelete: 'cascade' }),
    documentId: text('document_id').notNull(),
    documentTitle: text('document_title').notNull().default(''),
    content: text('content').notNull(),
    chunkIndex: integer('chunk_index').notNull().default(0),
    tokenCount: integer('token_count').notNull().default(0),
    topicIds: text('topic_ids').notNull().default('[]'),
    metadata: text('metadata').notNull().default('{}'),
    createdAt: integer('created_at', { mode: 'timestamp_ms' }).notNull(),
  },
  (t) => ({
    packIdx: index('idx_chunks_pack').on(t.packId, t.documentId, t.chunkIndex),
    documentIdx: index('idx_chunks_document').on(t.documentId, t.chunkIndex),
  }),
);

export const embeddings = sqliteTable(
  'embeddings',
  {
    chunkId: text('chunk_id')
      .primaryKey()
      .references(() => chunks.id, { onDelete: 'cascade' }),
    packId: text('pack_id')
      .notNull()
      .references(() => knowledgePacks.id, { onDelete: 'cascade' }),
    modelId: text('model_id').notNull().default('bge-small-en-v1.5'),
    dimensions: integer('dimensions').notNull().default(384),
    vector: blob('vector').notNull(),
    norm: real('norm'),
    createdAt: integer('created_at', { mode: 'timestamp_ms' }).notNull(),
  },
  (t) => ({
    packIdx: index('idx_embeddings_pack').on(t.packId),
  }),
);
