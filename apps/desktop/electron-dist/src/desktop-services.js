import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { AgentRouter, createLLMProviderAuto, resolveDefaultModelPath, resolveLLMMode, } from '@cognilearn/ai-runtime';
import { LocalAnalyticsService } from '@cognilearn/analytics';
import { PackImporter, resolveEnglishPackPath } from '@cognilearn/content-engine';
import { DigitalTwinService, InMemoryProcessedEventStore, InMemoryTwinRepository, } from '@cognilearn/digital-twin';
import { LearningSessionOrchestrator } from '@cognilearn/learning-engine';
import { LessonPlannerService } from '@cognilearn/planner';
import { MockEmbeddingService, RagEngineService, SemanticChunker } from '@cognilearn/rag-engine';
import { InProcessEventBus, createLearnerId } from '@cognilearn/shared';
import { DesktopLessonFacade } from './lesson-facade.js';
const __dirname = dirname(fileURLToPath(import.meta.url));
const MONOREPO_ROOT = join(__dirname, '..', '..', '..');
const DEFAULT_LEARNER = createLearnerId('00000000-0000-4000-8000-000000000001');
let cached = null;
async function indexPackDocuments(pack, rag) {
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
            return { heading, level: 2, content };
        })
            .filter((s) => s.content.length > 0);
        const documentModel = {
            documentId: doc.documentId,
            packId: pack.manifest.id,
            title: doc.title,
            language: 'en',
            fullText: doc.content,
            conceptIds: [],
            sections: sections.length
                ? sections
                : [{ heading: doc.title, level: 1, content: doc.content }],
        };
        for (const chunk of chunker.chunk(documentModel)) {
            chunks.push({
                ...chunk,
                status: 'active',
                createdAt: new Date(),
                embedding: await embedder.embedQuery(chunk.content),
            });
        }
    }
    if (chunks.length > 0) {
        await rag.indexChunks(chunks);
    }
}
export async function createDesktopServices() {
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
    const services = {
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
    const result = {
        lessonFacade: new DesktopLessonFacade(services),
        packTitle: pack.manifest.title,
        llmModelId: llm.getStats().modelId ?? 'mock',
    };
    cached = result;
    return result;
}
export function getDefaultLearnerId() {
    return DEFAULT_LEARNER;
}
//# sourceMappingURL=desktop-services.js.map