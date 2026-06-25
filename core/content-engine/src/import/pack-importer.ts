import { readFile } from 'node:fs/promises';
import { join } from 'node:path';

import { loadConceptGraphFromJson } from '../concepts/concept-graph.js';
import { loadPackDocuments } from '../import/pack-document-loader.js';
import type { LoadedKnowledgePack, PackDocument } from '../domain/types.js';
import { parseKnowledgePackManifest } from '../manifest/manifest-validator.js';

export interface PackImporterOptions {
  packDirectory: string;
}

export class PackImporter {
  constructor(private readonly options: PackImporterOptions) {}

  async load(): Promise<LoadedKnowledgePack> {
    const manifestPath = join(this.options.packDirectory, 'manifest.json');
    const conceptsPath = join(this.options.packDirectory, 'concepts.json');

    const [manifestRaw, conceptsRaw] = await Promise.all([
      readFile(manifestPath, 'utf-8').then((t) => JSON.parse(t) as unknown),
      readFile(conceptsPath, 'utf-8').then((t) => JSON.parse(t) as unknown),
    ]);

    const validation = parseKnowledgePackManifest(manifestRaw);
    if (!validation.valid || !validation.manifest) {
      const messages = validation.errors.map((e) => `${e.field}: ${e.message}`).join('; ');
      throw new Error(`Invalid manifest.json: ${messages}`);
    }

    const graph = loadConceptGraphFromJson(conceptsRaw);
    const documents = await loadPackDocuments(this.options.packDirectory);

    if (validation.manifest.conceptCount !== graph.concepts.size) {
      throw new Error(
        `Manifest conceptCount (${validation.manifest.conceptCount}) does not match concepts.json (${graph.concepts.size})`,
      );
    }

    return {
      manifest: validation.manifest,
      graph,
      documents,
      packPath: this.options.packDirectory,
    };
  }
}

/** Resolve the English MVP pack relative to the monorepo root. */
export function resolveEnglishPackPath(monorepoRoot: string): string {
  return join(monorepoRoot, 'knowledge-packs', 'english');
}
