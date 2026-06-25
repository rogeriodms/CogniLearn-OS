export * from './core.js';
export * from './learning.js';
export * from './memory.js';
export * from './rag.js';
export * from './analytics.js';
export * from './meta.js';

import * as core from './core.js';
import * as learning from './learning.js';
import * as memory from './memory.js';
import * as rag from './rag.js';
import * as analytics from './analytics.js';
import * as meta from './meta.js';

export const schema = {
  ...core,
  ...learning,
  ...memory,
  ...rag,
  ...analytics,
  ...meta,
};

export const TABLE_NAMES = [
  'learners',
  'settings',
  'learner_auth',
  'digital_twins',
  'twin_snapshots',
  'goals',
  'knowledge_packs',
  'knowledge_concepts',
  'concept_edges',
  'lessons',
  'exercises',
  'sessions',
  'exercise_attempts',
  'memories',
  'memory_relations',
  'memory_events',
  'mastery_scores',
  'reviews',
  'consolidation_runs',
  'reflection_reports',
  'chunks',
  'embeddings',
  'analytics_events',
  'schema_migrations',
] as const;

export const TABLE_COUNT = TABLE_NAMES.length;
