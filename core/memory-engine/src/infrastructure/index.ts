export { SM2ReviewScheduler } from './scheduler/sm2-review-scheduler.js';
export type { Sm2UpdateResult } from './scheduler/sm2-review-scheduler.js';
export { MemoryConsolidationService } from './consolidation/memory-consolidation-service.js';
export {
  DrizzleMemoryRepository,
  DrizzleMasteryRepository,
  DrizzleReviewRepository,
} from './repositories/drizzle-repositories.js';
export {
  SqliteMemoryRepository,
  createInMemorySqliteRepository,
  seedTestLearner,
} from './repositories/sqlite-memory-repository.js';
export type { SqliteMemoryRepositoryBundle } from './repositories/sqlite-memory-repository.js';
export { TABLE_COUNT, TABLE_NAMES, schema } from './schema/index.js';
