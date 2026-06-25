import Database from 'better-sqlite3';
import { drizzle } from 'drizzle-orm/better-sqlite3';
import type { LearnerId } from '@cognilearn/shared';
import type { IMemoryRepository } from '../../application/ports/memory-repository.js';
import type { IMasteryRepository } from '../../application/ports/mastery-repository.js';
import type { IReviewRepository } from '../../application/ports/review-repository.js';
import { schema } from '../schema/index.js';
import {
  DrizzleMasteryRepository,
  DrizzleMemoryRepository,
  DrizzleReviewRepository,
} from './drizzle-repositories.js';

const TEST_SCHEMA_SQL = `
PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS learners (
  id TEXT PRIMARY KEY,
  display_name TEXT NOT NULL,
  avatar_uri TEXT,
  primary_goal TEXT,
  locale TEXT NOT NULL DEFAULT 'pt-PT',
  timezone TEXT NOT NULL DEFAULT 'Europe/Lisbon',
  status TEXT NOT NULL DEFAULT 'active',
  metadata TEXT NOT NULL DEFAULT '{}',
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS knowledge_packs (
  id TEXT PRIMARY KEY,
  slug TEXT NOT NULL UNIQUE,
  title TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  version TEXT NOT NULL DEFAULT '1.0.0',
  language TEXT NOT NULL DEFAULT 'en',
  domain TEXT NOT NULL,
  install_path TEXT,
  size_bytes INTEGER NOT NULL DEFAULT 0,
  lesson_count INTEGER NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'available',
  installed_at INTEGER,
  metadata TEXT NOT NULL DEFAULT '{}',
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS memories (
  id TEXT PRIMARY KEY,
  learner_id TEXT NOT NULL REFERENCES learners(id) ON DELETE CASCADE,
  type TEXT NOT NULL,
  content TEXT NOT NULL,
  topic_ids TEXT NOT NULL DEFAULT '[]',
  importance REAL NOT NULL DEFAULT 0.5,
  confidence REAL NOT NULL DEFAULT 0.8,
  embedding BLOB,
  source TEXT NOT NULL,
  source_id TEXT,
  decay_rate REAL NOT NULL,
  access_count INTEGER NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'active',
  metadata TEXT NOT NULL DEFAULT '{}',
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,
  last_accessed_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS memory_events (
  id TEXT PRIMARY KEY,
  learner_id TEXT NOT NULL REFERENCES learners(id) ON DELETE CASCADE,
  memory_id TEXT REFERENCES memories(id) ON DELETE SET NULL,
  event_type TEXT NOT NULL,
  payload TEXT NOT NULL DEFAULT '{}',
  sequence_num INTEGER NOT NULL,
  correlation_id TEXT,
  created_at INTEGER NOT NULL
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_memory_events_learner_seq
  ON memory_events (learner_id, sequence_num);

CREATE TABLE IF NOT EXISTS mastery_scores (
  id TEXT PRIMARY KEY,
  learner_id TEXT NOT NULL REFERENCES learners(id) ON DELETE CASCADE,
  pack_id TEXT NOT NULL REFERENCES knowledge_packs(id) ON DELETE CASCADE,
  topic_id TEXT NOT NULL,
  topic_name TEXT NOT NULL,
  score REAL NOT NULL DEFAULT 0,
  confidence REAL NOT NULL DEFAULT 0.5,
  total_attempts INTEGER NOT NULL DEFAULT 0,
  correct_attempts INTEGER NOT NULL DEFAULT 0,
  last_attempt_at INTEGER,
  metadata TEXT NOT NULL DEFAULT '{}',
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_mastery_learner_topic
  ON mastery_scores (learner_id, pack_id, topic_id);

CREATE TABLE IF NOT EXISTS reviews (
  id TEXT PRIMARY KEY,
  learner_id TEXT NOT NULL REFERENCES learners(id) ON DELETE CASCADE,
  pack_id TEXT REFERENCES knowledge_packs(id) ON DELETE SET NULL,
  topic_id TEXT NOT NULL,
  topic_name TEXT NOT NULL,
  ease_factor REAL NOT NULL DEFAULT 2.5,
  interval_days INTEGER NOT NULL DEFAULT 1,
  repetitions INTEGER NOT NULL DEFAULT 0,
  quality INTEGER NOT NULL DEFAULT 0,
  due_at INTEGER NOT NULL,
  last_review_at INTEGER,
  next_review_at INTEGER NOT NULL,
  source TEXT NOT NULL,
  source_id TEXT,
  priority TEXT NOT NULL DEFAULT 'medium',
  status TEXT NOT NULL DEFAULT 'active',
  metadata TEXT NOT NULL DEFAULT '{}',
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS consolidation_runs (
  id TEXT PRIMARY KEY,
  learner_id TEXT NOT NULL REFERENCES learners(id) ON DELETE CASCADE,
  status TEXT NOT NULL DEFAULT 'running',
  trigger_source TEXT NOT NULL,
  stats TEXT NOT NULL DEFAULT '{}',
  memories_processed INTEGER NOT NULL DEFAULT 0,
  memories_merged INTEGER NOT NULL DEFAULT 0,
  memories_archived INTEGER NOT NULL DEFAULT 0,
  relations_created INTEGER NOT NULL DEFAULT 0,
  duration_ms INTEGER,
  error_message TEXT,
  started_at INTEGER NOT NULL,
  completed_at INTEGER
);
`;

export interface SqliteMemoryRepositoryBundle {
  readonly db: ReturnType<typeof drizzle<typeof schema>>;
  readonly sqlite: Database.Database;
  readonly memory: IMemoryRepository;
  readonly mastery: IMasteryRepository;
  readonly review: IReviewRepository;
}

export function createInMemorySqliteRepository(): SqliteMemoryRepositoryBundle {
  const sqlite = new Database(':memory:');
  sqlite.exec(TEST_SCHEMA_SQL);
  const db = drizzle(sqlite, { schema });
  return {
    db,
    sqlite,
    memory: new DrizzleMemoryRepository(db),
    mastery: new DrizzleMasteryRepository(db),
    review: new DrizzleReviewRepository(db),
  };
}

export function seedTestLearner(
  sqlite: Database.Database,
  learnerId: LearnerId,
  packId = 'english@1.0.0',
): void {
  const now = Date.now();
  sqlite
    .prepare(
      `INSERT INTO learners (id, display_name, locale, timezone, status, metadata, created_at, updated_at)
       VALUES (?, 'Test Learner', 'en', 'UTC', 'active', '{}', ?, ?)`,
    )
    .run(learnerId, now, now);

  sqlite
    .prepare(
      `INSERT INTO knowledge_packs (id, slug, title, domain, metadata, created_at, updated_at)
       VALUES (?, 'english', 'English', 'english', '{}', ?, ?)`,
    )
    .run(packId, now, now);
}

export class SqliteMemoryRepository {
  private readonly bundle: SqliteMemoryRepositoryBundle;

  constructor(bundle?: SqliteMemoryRepositoryBundle) {
    this.bundle = bundle ?? createInMemorySqliteRepository();
  }

  get memory(): IMemoryRepository {
    return this.bundle.memory;
  }

  get mastery(): IMasteryRepository {
    return this.bundle.mastery;
  }

  get review(): IReviewRepository {
    return this.bundle.review;
  }

  get sqlite(): Database.Database {
    return this.bundle.sqlite;
  }

  close(): void {
    this.bundle.sqlite.close();
  }
}
