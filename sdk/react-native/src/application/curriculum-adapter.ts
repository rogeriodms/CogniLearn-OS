import { createPackId } from '@cognilearn/shared';
import type { CurriculumGraph, PrerequisiteEdge } from '@cognilearn/planner';
import type { ConceptGraph, LoadedKnowledgePack } from '@cognilearn/content-engine';

function difficultyToUnlockThreshold(difficulty: string, hasPrereqs: boolean): number {
  if (!hasPrereqs) return 0;
  if (difficulty === 'beginner') return 50;
  if (difficulty === 'intermediate') return 60;
  return 70;
}

function importanceForConcept(bloomLevel: string): number {
  if (bloomLevel === 'remember') return 0.9;
  if (bloomLevel === 'understand') return 1;
  if (bloomLevel === 'apply') return 1.1;
  return 0.85;
}

export function toPlannerCurriculum(
  graph: ConceptGraph,
  packId: string,
  version: string,
): CurriculumGraph {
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
  const edges: PrerequisiteEdge[] = [];
  const domains = new Map<string, { id: string; title: string }>();

  for (const [id, node] of graph.concepts) {
    const domainId = node.domain ?? 'general';
    if (!domains.has(domainId)) {
      domains.set(domainId, { id: domainId, title: domainId.replace(/-/g, ' ') });
    }

    concepts.set(id, {
      id,
      title: node.label,
      importance: importanceForConcept(node.bloomLevel),
      estimatedMinutes: node.difficulty === 'advanced' ? 12 : node.difficulty === 'intermediate' ? 8 : 5,
      domainId,
      unlockThreshold: difficultyToUnlockThreshold(
        node.difficulty,
        (node.prerequisites?.length ?? 0) > 0,
      ),
    });

    for (const prereq of node.prerequisites ?? []) {
      edges.push({ fromConceptId: prereq, toConceptId: id });
    }
  }

  return {
    packId: createPackId(`${packId}@${version}`),
    concepts,
    edges,
    domains,
  };
}

export function packToPlannerCurriculum(pack: LoadedKnowledgePack): CurriculumGraph {
  return toPlannerCurriculum(pack.graph, pack.manifest.id, pack.manifest.version);
}
