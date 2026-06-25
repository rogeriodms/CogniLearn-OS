import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

import { loadConceptGraphFromJson } from '../src/concepts/concept-graph.js';
import { loadKnowledgePackFromBundleFile } from '../src/import/pack-bundle-loader.js';
import { PackImporter, resolveEnglishPackPath } from '../src/import/pack-importer.js';
import { parseKnowledgePackManifest } from '../src/manifest/manifest-validator.js';

const __dirname = dirname(fileURLToPath(import.meta.url));
const MONOREPO_ROOT = join(__dirname, '..', '..', '..');

describe('KnowledgePackManifest', () => {
  it('validates manifest v1 fields', () => {
    const result = parseKnowledgePackManifest({
      schemaVersion: 1,
      id: 'english',
      slug: 'english',
      title: 'English A1',
      description: 'Beginner pack',
      version: '1.0.0',
      language: 'en',
      domain: 'language.english',
      author: 'CogniLearn',
      license: 'proprietary',
      checksum: 'sha256:placeholder',
      conceptCount: 2,
      documentCount: 0,
      createdAt: '2025-06-01T00:00:00.000Z',
    });

    expect(result.valid).toBe(true);
    expect(result.manifest?.id).toBe('english');
  });

  it('rejects invalid schema version', () => {
    const result = parseKnowledgePackManifest({ schemaVersion: 2 });
    expect(result.valid).toBe(false);
    expect(result.errors.some((e) => e.field === 'schemaVersion')).toBe(true);
  });
});

describe('ConceptGraph', () => {
  it('loads concepts and resolves dependencies', () => {
    const graph = loadConceptGraphFromJson({
      schemaVersion: 1,
      packId: 'english@1.0.0',
      concepts: [
        {
          id: 'english:a',
          slug: 'a',
          label: 'A',
          description: 'Concept A',
          difficulty: 'beginner',
          bloomLevel: 'remember',
        },
        {
          id: 'english:b',
          slug: 'b',
          label: 'B',
          description: 'Concept B',
          difficulty: 'beginner',
          bloomLevel: 'understand',
          prerequisites: ['english:a'],
        },
      ],
    });

    expect(graph.getConcept('english:b')?.label).toBe('B');
    expect(graph.getDependents('english:a')).toHaveLength(1);
    expect(graph.getRoots()).toHaveLength(1);
  });
});

describe('PackImporter', () => {
  it('loads english knowledge pack from disk', async () => {
    const packPath = resolveEnglishPackPath(MONOREPO_ROOT);
    const loaded = await new PackImporter({ packDirectory: packPath }).load();

    expect(loaded.manifest.id).toBe('english');
    expect(loaded.graph.concepts.size).toBe(120);
    expect(loaded.documents.length).toBe(45);
    expect(loaded.graph.getConcept('english:greet-hello')?.label).toBe('Saying Hello');
    expect(loaded.graph.getRoots().length).toBeGreaterThan(0);
  });

  it('loads english pack from documents.bundle.json', async () => {
    const packPath = resolveEnglishPackPath(MONOREPO_ROOT);
    const loaded = await loadKnowledgePackFromBundleFile(packPath);

    expect(loaded.manifest.documentCount).toBe(45);
    expect(loaded.documents).toHaveLength(45);
    expect(loaded.graph.concepts.size).toBe(120);
  });
});
