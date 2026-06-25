import type { ConceptGraph, ConceptNode, ConceptsFile } from '../domain/types.js';

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function parseConceptsFile(raw: unknown): ConceptsFile {
  if (!isRecord(raw)) {
    throw new Error('concepts.json must be a JSON object');
  }
  if (typeof raw.schemaVersion !== 'number') {
    throw new Error('concepts.json: schemaVersion is required');
  }
  if (typeof raw.packId !== 'string') {
    throw new Error('concepts.json: packId is required');
  }
  if (!Array.isArray(raw.concepts)) {
    throw new Error('concepts.json: concepts must be an array');
  }

  const concepts = raw.concepts.map((item, index) => {
    if (!isRecord(item)) {
      throw new Error(`concepts[${index}] must be an object`);
    }
    const required = ['id', 'slug', 'label', 'description', 'difficulty', 'bloomLevel'] as const;
    for (const key of required) {
      if (typeof item[key] !== 'string') {
        throw new Error(`concepts[${index}].${key} is required`);
      }
    }
    return item as unknown as ConceptNode;
  });

  return {
    schemaVersion: raw.schemaVersion,
    packId: raw.packId,
    concepts,
  };
}

export function buildConceptGraph(file: ConceptsFile): ConceptGraph {
  const concepts = new Map<string, ConceptNode>();
  for (const concept of file.concepts) {
    concepts.set(concept.id, concept);
  }

  return {
    packId: file.packId,
    concepts,
    getConcept(id: string) {
      return concepts.get(id);
    },
    getRoots() {
      return [...concepts.values()].filter(
        (c) => !c.prerequisites?.length || c.prerequisites.every((p) => !concepts.has(p)),
      );
    },
    getDependents(conceptId: string) {
      return [...concepts.values()].filter((c) => c.prerequisites?.includes(conceptId));
    },
  };
}

export function loadConceptGraphFromJson(raw: unknown): ConceptGraph {
  return buildConceptGraph(parseConceptsFile(raw));
}
