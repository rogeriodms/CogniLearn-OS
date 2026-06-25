import {
  AgentRouter,
  createLLMProvider,
  type ILLMProvider,
  type LLMProviderConfig,
} from '@cognilearn/ai-runtime';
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
import { MockEmbeddingService, RagEngineService, SemanticChunker } from '@cognilearn/rag-engine';
import {
  PackImporter,
  resolveEnglishPackPath,
  type LoadedKnowledgePack,
} from '@cognilearn/content-engine';

import { createInMemoryMemoryRepositories } from './infrastructure/in-memory-repositories.js';
import { LessonSessionFacade } from './application/lesson-session-facade.js';
import { ReactNativeLlamaProvider, isReactNativeRuntime } from './llm/react-native-llm-provider.js';
import type { SqliteConnection } from './sqlite/connection.js';
import type { CogniLearnConfig } from './context-types.js';

export interface CogniLearnServices {
  readonly eventBus: InProcessEventBus;
  readonly memory: MemoryEngineService;
  readonly twin: DigitalTwinService;
  readonly planner: LessonPlannerService;
  readonly sessions: LearningSessionOrchestrator;
  readonly analytics: LocalAnalyticsService;
  readonly rag: RagEngineService;
  readonly llm: ILLMProvider;
  readonly agentRouter: AgentRouter;
  readonly lessonFacade: LessonSessionFacade;
  readonly knowledgePack?: LoadedKnowledgePack;
}

export interface CreateServicesOptions {
  readonly eventBus?: InProcessEventBus;
  readonly llm?: LLMProviderConfig;
  readonly englishPackPath?: string;
  readonly useBundledEnglishPack?: boolean;
  readonly indexPackIntoRag?: boolean;
}

function createPlatformLLM(config?: LLMProviderConfig): ILLMProvider {
  if (isReactNativeRuntime()) {
    return new ReactNativeLlamaProvider();
  }
  return createLLMProvider(config);
}

async function indexPackDocuments(
  pack: LoadedKnowledgePack,
  rag: RagEngineService,
  embedder: MockEmbeddingService,
): Promise<void> {
  const chunker = new SemanticChunker();
  const embedderService = embedder;
  const chunks = [];

  for (const doc of pack.documents) {
    const sections = doc.content
      .split(/\n(?=##\s)/)
      .filter(Boolean)
      .map((block, index) => {
        const headingMatch = block.match(/^##\s+(.+)/);
        const heading = headingMatch?.[1]?.trim() ?? `Section ${index + 1}`;
        const content = block.replace(/^##\s+.+\n?/, '').trim();
        return { heading, level: 2 as const, content };
      })
      .filter((s) => s.content.length > 0);

    const documentModel = {
      documentId: doc.documentId,
      packId: pack.manifest.id,
      title: doc.title,
      language: 'en',
      fullText: doc.content,
      conceptIds: [] as string[],
      sections: sections.length
        ? sections
        : [{ heading: doc.title, level: 1 as const, content: doc.content }],
    };

    const docChunks = chunker.chunk(documentModel);
    for (const chunk of docChunks) {
      const embedding = await embedderService.embedQuery(chunk.content);
      chunks.push({
        ...chunk,
        status: 'active' as const,
        createdAt: new Date(),
        embedding,
      });
    }
  }

  if (chunks.length > 0) {
    await rag.indexChunks(chunks);
  }
}

export async function createCogniLearnServices(
  options: CreateServicesOptions = {},
): Promise<CogniLearnServices> {
  const eventBus = options.eventBus ?? new InProcessEventBus();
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

  const llm = createPlatformLLM(options.llm);
  const loadConfig = {
    modelPath: options.llm?.modelPath ?? 'mock',
    ...(options.llm?.contextSize !== undefined ? { contextSize: options.llm.contextSize } : {}),
    ...(options.llm?.nGpuLayers !== undefined ? { nGpuLayers: options.llm.nGpuLayers } : {}),
  };
  await llm.load(loadConfig);

  const embedder = new MockEmbeddingService();
  const rag = new RagEngineService(embedder);

  let knowledgePack: LoadedKnowledgePack | undefined;
  if (options.englishPackPath) {
    knowledgePack = await new PackImporter({ packDirectory: options.englishPackPath }).load();
  } else if (options.useBundledEnglishPack || isReactNativeRuntime()) {
    const { getBundledEnglishPack } = await import('./packs/english-bundled.js');
    knowledgePack = getBundledEnglishPack();
  }

  if (knowledgePack && options.indexPackIntoRag !== false) {
    await indexPackDocuments(knowledgePack, rag, embedder);
  }

  const base: Omit<CogniLearnServices, 'knowledgePack' | 'lessonFacade'> & {
    knowledgePack?: LoadedKnowledgePack;
  } = {
    eventBus,
    memory,
    twin,
    planner: new LessonPlannerService(),
    sessions: new LearningSessionOrchestrator(eventBus),
    analytics: new LocalAnalyticsService(),
    rag,
    llm,
    agentRouter: new AgentRouter({ llm }),
  };

  const lessonFacade = new LessonSessionFacade(
    knowledgePack ? { ...base, knowledgePack } : base,
  );

  if (knowledgePack) {
    return { ...base, knowledgePack, lessonFacade };
  }

  return { ...base, lessonFacade };
}

export interface BootstrapResult {
  readonly services: CogniLearnServices;
  readonly db: SqliteConnection;
}

export async function bootstrapCogniLearn(
  openDatabase: () => Promise<SqliteConnection>,
  config: CogniLearnConfig = {},
): Promise<BootstrapResult> {
  const packPath =
    config.englishPackPath ??
  (typeof process !== 'undefined' && process.env?.COGNILEARN_ENGLISH_PACK
      ? process.env.COGNILEARN_ENGLISH_PACK
      : undefined);

  const llmConfig: LLMProviderConfig = {
    mode: config.llmMode ?? 'mock',
    ...(config.modelPath !== undefined ? { modelPath: config.modelPath } : {}),
    ...(config.contextSize !== undefined ? { contextSize: config.contextSize } : {}),
    ...(config.nGpuLayers !== undefined ? { nGpuLayers: config.nGpuLayers } : {}),
  };

  const serviceOptions: CreateServicesOptions = {
    llm: llmConfig,
    indexPackIntoRag: true,
    ...(config.useBundledEnglishPack !== undefined
      ? { useBundledEnglishPack: config.useBundledEnglishPack }
      : {}),
    ...(packPath !== undefined ? { englishPackPath: packPath } : {}),
  };

  const [db, services] = await Promise.all([
    openDatabase(),
    createCogniLearnServices(serviceOptions),
  ]);

  return { db, services };
}

export { resolveEnglishPackPath };
