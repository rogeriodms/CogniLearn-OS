import { loadKnowledgePackFromBundle } from '@cognilearn/content-engine';

import manifest from '../../../../knowledge-packs/english/manifest.json';
import concepts from '../../../../knowledge-packs/english/concepts.json';
import documentsBundle from '../../../../knowledge-packs/english/documents.bundle.json';

export function getBundledEnglishPack() {
  return loadKnowledgePackFromBundle({
    manifest,
    concepts,
    documents: documentsBundle.documents,
    packPath: 'bundled:english',
  });
}
