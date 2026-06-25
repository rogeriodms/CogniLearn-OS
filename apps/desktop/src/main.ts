import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  createLLMProvider,
  createLLMProviderAuto,
  resolveDefaultModelPath,
  resolveLLMMode,
} from '@cognilearn/ai-runtime';
import { PackImporter, resolveEnglishPackPath } from '@cognilearn/content-engine';
import { createPackId, createSessionId } from '@cognilearn/shared';
import { LessonPlannerService } from '@cognilearn/planner';

const __dirname = dirname(fileURLToPath(import.meta.url));
const MONOREPO_ROOT = join(__dirname, '..', '..', '..');

function toPlannerCurriculum(pack: Awaited<ReturnType<PackImporter['load']>>) {
  const concepts = new Map<
    string,
    {
      id: string;
      title: string;
      importance: number;
      estimatedMinutes: number;
      domainId: string;
      unlockThreshold: number;
    }
  >();
  const edges: Array<{ fromConceptId: string; toConceptId: string }> = [];
  const domains = new Map<string, { id: string; title: string }>();

  for (const [id, node] of pack.graph.concepts) {
    const domainId = node.domain ?? 'general';
    if (!domains.has(domainId)) {
      domains.set(domainId, { id: domainId, title: domainId });
    }
    concepts.set(id, {
      id,
      title: node.label,
      importance: 1,
      estimatedMinutes: 5,
      domainId,
      unlockThreshold: (node.prerequisites?.length ?? 0) > 0 ? 50 : 0,
    });
    for (const prereq of node.prerequisites ?? []) {
      edges.push({ fromConceptId: prereq, toConceptId: id });
    }
  }

  return {
    packId: createPackId(`${pack.manifest.id}@${pack.manifest.version}`),
    concepts,
    edges,
    domains,
  };
}

async function main(): Promise<void> {
  const mode = resolveLLMMode({});
  const llm =
    mode === 'auto' || mode === 'llama-cpp'
      ? await createLLMProviderAuto({ mode, modelPath: resolveDefaultModelPath() })
      : createLLMProvider({ mode: 'mock' });

  const packPath = resolveEnglishPackPath(MONOREPO_ROOT);
  const pack = await new PackImporter({ packDirectory: packPath }).load();
  const curriculum = toPlannerCurriculum(pack);
  const sessionId = createSessionId();

  const planner = new LessonPlannerService();
  const roots = pack.graph.getRoots().map((node) => node.id);

  const { plan } = await planner.createPlan({
    learnerId: '00000000-0000-4000-8000-000000000001',
    sessionId,
    packId: curriculum.packId,
    goalIds: [],
    timeBudgetMin: 30,
    masterySnapshot: new Map(),
    reviewQueue: [],
    errorConceptIds: [],
    blockedConceptIds: [],
    sessionType: 'standard',
    objectiveSelection: {
      sessionId,
      primaryGoalId: 'desktop-poc',
      activeGoalIds: ['desktop-poc'],
      priorityConceptIds: roots,
      ancestorWeight: 0.3,
      rationale: 'Desktop POC plan',
      scores: [],
    },
    curriculum,
  });

  console.log('CogniLearn Desktop POC');
  console.log(`LLM: ${llm.getStats().modelId} (ready=${llm.isReady()})`);
  console.log(`Pack: ${pack.manifest.title} — ${pack.graph.concepts.size} concepts, ${pack.documents.length} docs`);
  console.log(`Plan: ${plan.phases.length} phases, ~${plan.estimatedDurationMin} min`);
  console.log(`First lesson concepts: ${plan.phases.find((p) => p.type === 'lesson')?.conceptIds.join(', ')}`);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
