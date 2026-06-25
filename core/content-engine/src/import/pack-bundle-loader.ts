import { readFile } from 'node:fs/promises';
import { join } from 'node:path';

import { loadConceptGraphFromJson } from '../concepts/concept-graph.js';
import type { LoadedKnowledgePack, PackDocument } from '../domain/types.js';
import { parseKnowledgePackManifest } from '../manifest/manifest-validator.js';

export interface PackBundleFile {
  readonly schemaVersion: number;
  readonly packId: string;
  readonly documents: readonly PackDocument[];
}

export interface LoadKnowledgePackFromBundleInput {
  readonly manifest: unknown;
  readonly concepts: unknown;
  readonly documents: readonly PackDocument[];
  readonly packPath?: string;
}

/** Load a knowledge pack from in-memory JSON (React Native / bundled assets). */
export function loadKnowledgePackFromBundle(
  input: LoadKnowledgePackFromBundleInput,
): LoadedKnowledgePack {
  const validation = parseKnowledgePackManifest(input.manifest);
  if (!validation.valid || !validation.manifest) {
    const messages = validation.errors.map((e) => `${e.field}: ${e.message}`).join('; ');
    throw new Error(`Invalid manifest: ${messages}`);
  }

  const graph = loadConceptGraphFromJson(input.concepts);

  if (validation.manifest.conceptCount !== graph.concepts.size) {
    throw new Error(
      `Manifest conceptCount (${validation.manifest.conceptCount}) does not match concepts (${graph.concepts.size})`,
    );
  }

  if (validation.manifest.documentCount !== input.documents.length) {
    throw new Error(
      `Manifest documentCount (${validation.manifest.documentCount}) does not match bundle (${input.documents.length})`,
    );
  }

  return {
    manifest: validation.manifest,
    graph,
    documents: [...input.documents],
    packPath: input.packPath ?? 'bundled:english',
  };
}

/** Load pack from filesystem bundle file (Node.js). */
export async function loadKnowledgePackFromBundleFile(
  packDirectory: string,
): Promise<LoadedKnowledgePack> {
  const [manifestRaw, conceptsRaw, bundleRaw] = await Promise.all([
    readFile(join(packDirectory, 'manifest.json'), 'utf-8').then((t) => JSON.parse(t) as unknown),
    readFile(join(packDirectory, 'concepts.json'), 'utf-8').then((t) => JSON.parse(t) as unknown),
    readFile(join(packDirectory, 'documents.bundle.json'), 'utf-8').then((t) => JSON.parse(t) as PackBundleFile),
  ]);

  return loadKnowledgePackFromBundle({
    manifest: manifestRaw,
    concepts: conceptsRaw,
    documents: bundleRaw.documents,
    packPath: packDirectory,
  });
}
