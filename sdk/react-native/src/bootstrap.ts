import { InProcessEventBus } from '@cognilearn/shared';
import { MemoryEngineService, ConsolidationOrchestrator, registerMemoryEventHandlers } from '@cognilearn/memory-engine';
import {
  DigitalTwinService,
  InMemoryProcessedEventStore,
  InMemoryTwinRepository,
  registerTwinEventHandlers,
} from '@cognilearn/digital-twin';
import { LessonPlannerService } from '@cognilearn/planner';
import { LearningSessionOrchestrator } from '@cognilearn/learning-engine';
import { LocalAnalyticsService } from '@cognilearn/analytics';
import { MockEmbeddingService, RagEngineService } from '@cognilearn/rag-engine';

import { createInMemoryMemoryRepositories } from './infrastructure/in-memory-repositories.js';
import type { SqliteConnection } from './sqlite/connection.js';

export interface CogniLearnServices {
  readonly eventBus: InProcessEventBus;
  readonly memory: MemoryEngineService;
  readonly twin: DigitalTwinService;
  readonly planner: LessonPlannerService;
  readonly sessions: LearningSessionOrchestrator;
  readonly analytics: LocalAnalyticsService;
  readonly rag: RagEngineService;
}

export function createCogniLearnServices(eventBus: InProcessEventBus = new InProcessEventBus()): CogniLearnServices {
  const repos = createInMemoryMemoryRepositories();

  const memory = new MemoryEngineService({
    memoryRepo: repos.memory,
    masteryRepo: repos.mastery,
    reviewRepo: repos.review,
    eventBus,
  });
  const orchestrator = new ConsolidationOrchestrator(repos.memory, eventBus);
  registerMemoryEventHandlers(eventBus, memory, orchestrator);

  const twin = new DigitalTwinService({
    repo: new InMemoryTwinRepository(),
    processed: new InMemoryProcessedEventStore(),
    eventBus,
  });
  registerTwinEventHandlers(eventBus, twin);

  return {
    eventBus,
    memory,
    twin,
    planner: new LessonPlannerService(),
    sessions: new LearningSessionOrchestrator(eventBus),
    analytics: new LocalAnalyticsService(),
    rag: new RagEngineService(new MockEmbeddingService()),
  };
}

export interface BootstrapResult {
  readonly services: CogniLearnServices;
  readonly db: SqliteConnection;
}

export async function bootstrapCogniLearn(
  openDatabase: () => Promise<SqliteConnection>,
): Promise<BootstrapResult> {
  const [db, services] = await Promise.all([openDatabase(), Promise.resolve(createCogniLearnServices())]);
  return { db, services };
}
