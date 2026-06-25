export type { IMemoryRepository, MemoryCreateInput, MemoryUpdatePatch } from './ports/memory-repository.js';
export type { IMasteryRepository } from './ports/mastery-repository.js';
export type { IReviewRepository } from './ports/review-repository.js';
export {
  MemoryEngineService,
  ConsolidationOrchestrator,
  registerMemoryEventHandlers,
} from './services/memory-engine-service.js';
export type {
  MemoryEngineServiceDeps,
  AttemptRecordedPayload,
  ConsolidationRequest,
  ConsolidationResult,
} from './services/memory-engine-service.js';
