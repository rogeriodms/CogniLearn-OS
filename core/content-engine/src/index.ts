export const CONTENT_ENGINE_VERSION = '0.1.0' as const;

export type {
  BloomLevel,
  ConceptDifficulty,
  ConceptGraph,
  ConceptNode,
  ConceptsFile,
  KnowledgePackManifest,
  LoadedKnowledgePack,
  ManifestValidationError,
  ManifestValidationResult,
} from './domain/types.js';
export { MANIFEST_SCHEMA_VERSION } from './domain/types.js';

export {
  parseKnowledgePackManifest,
  validateKnowledgePackManifest,
} from './manifest/manifest-validator.js';

export {
  buildConceptGraph,
  loadConceptGraphFromJson,
  parseConceptsFile,
} from './concepts/concept-graph.js';

export { PackImporter, resolveEnglishPackPath } from './import/pack-importer.js';
export type { PackImporterOptions } from './import/pack-importer.js';
