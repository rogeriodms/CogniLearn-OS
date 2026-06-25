import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  AgentRouter,
  createLLMProviderAuto,
  resolveDefaultModelPath,
  resolveLLMMode,
} from '@cognilearn/ai-runtime';
import { LocalAnalyticsService } from '@cognilearn/analytics';
import { PackImporter, resolveEnglishPackPath } from '@cognilearn/content-engine';
import {
  DigitalTwinService,
  InMemoryProcessedEventStore,
  InMemoryTwinRepository,
} from '@cognilearn/digital-twin';
import { LearningSessionOrchestrator } from '@cognilearn/learning-engine';
import { LessonPlannerService } from '@cognilearn/planner';
import { MockEmbeddingService, RagEngineService, SemanticChunker } from '@cognilearn/rag-engine';
import { InProcessEventBus, createLearnerId, type LearnerId } from '@cognilearn/shared';

import { DesktopLessonFacade } from './lesson-facade.js';
import type { desktopServices } from './desktop-services-types.js';

const __dirname = dirname(fileURLToPath(import.meta.url));
const MONOREPO_ROOT = join(__dirname, '..', '..', '..');
const DEFAULT_LEARNER = createLearnerId('00000000-0000-4000-8000-000000000001');

export interface DesktopServices {
  readonly lessonFacade: DesktopLessonFacade;
  readonly packTitle: string;
  readonly llmModelId: string;
}

let cached: DesktopServices | null = null;

async function indexPackDocuments(
  pack: Awaited<ReturnType<PackImporter['load']>>,
  rag: RagEngineService,
): Promise<void> {
  const chunker = new SemanticChunker();
  const embedder = new MockEmbeddingService();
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

    for (const chunk of chunker.chunk(documentModel)) {
      chunks.push({
        ...chunk,
        status: 'active' as const,
        createdAt: new Date(),
        embedding: await embedder.embedQuery(chunk.content),
      });
    }
  }

  if (chunks.length > 0) {
    await rag.indexChunks(chunks);
  }
}

export async function createDesktopServices(): Promise<DesktopServices> {
  if (cached) {
    return cached;
  }

  const mode = resolveLLMMode({});
  const llm = await createLLMProviderAuto({
    mode,
    modelPath: resolveDefaultModelPath(),
  });

  const eventBus = new InProcessEventBus();
  const twin = new DigitalTwinService({
    repo: new InMemoryTwinRepository(),
    processed: new InMemoryProcessedEventStore(),
    eventBus,
  });

  const packPath = resolveEnglishPackPath(MONOREPO_ROOT);
  const pack = await new PackImporter({ packDirectory: packPath }).load();
  const rag = new RagEngineService(new MockEmbeddingService());
  await indexPackDocuments(pack, rag);

  const services: desktopServices = {
    eventBus,
    twin,
    planner: new LessonPlannerService(),
    sessions: new LearningSessionOrchestrator(eventBus),
    analytics: new LocalAnalyticsService(),
    rag,
    llm,
    agentRouter: new AgentRouter({ llm }),
    knowledgePack: pack,
  };

  const result: DesktopServices = {
    lessonFacade: new DesktopLessonFacade(services),
    packTitle: pack.manifest.title,
    llmModelId: llm.getStats().modelId ?? 'mock',
  };

  cached = result;
  return result;
}

export function getDefaultLearnerId(): LearnerId {
  return DEFAULT_LEARNER;
}
