export const MANIFEST_SCHEMA_VERSION = 1 as const;

export interface KnowledgePackManifest {
  schemaVersion: typeof MANIFEST_SCHEMA_VERSION;
  id: string;
  slug: string;
  title: string;
  description: string;
  version: string;
  language: string;
  domain: string;
  cefrLevel?: string;
  author: string;
  license: string;
  checksum: string;
  conceptCount: number;
  documentCount: number;
  createdAt: string;
}

export interface ManifestValidationError {
  field: string;
  message: string;
}

export interface ManifestValidationResult {
  valid: boolean;
  errors: ManifestValidationError[];
  manifest?: KnowledgePackManifest;
}

export type BloomLevel =
  | 'remember'
  | 'understand'
  | 'apply'
  | 'analyze'
  | 'evaluate'
  | 'create';

export type ConceptDifficulty = 'beginner' | 'intermediate' | 'advanced';

export interface ConceptNode {
  id: string;
  slug: string;
  label: string;
  description: string;
  difficulty: ConceptDifficulty;
  bloomLevel: BloomLevel;
  prerequisites?: string[];
  domain?: string;
}

export interface ConceptsFile {
  schemaVersion: number;
  packId: string;
  concepts: ConceptNode[];
}

export interface ConceptGraph {
  packId: string;
  concepts: Map<string, ConceptNode>;
  getConcept(id: string): ConceptNode | undefined;
  getRoots(): ConceptNode[];
  getDependents(conceptId: string): ConceptNode[];
}

export interface LoadedKnowledgePack {
  manifest: KnowledgePackManifest;
  graph: ConceptGraph;
  documents: PackDocument[];
  packPath: string;
}

export interface PackDocument {
  documentId: string;
  relativePath: string;
  title: string;
  content: string;
  domain: string;
}
