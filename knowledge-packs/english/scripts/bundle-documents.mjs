#!/usr/bin/env node
/**
 * Bundles all markdown documents into documents.bundle.json for React Native.
 * Run: node knowledge-packs/english/scripts/bundle-documents.mjs
 */
import { readdir, readFile } from 'node:fs/promises';
import { writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const PACK_DIR = join(__dirname, '..');
const DOCUMENTS_DIR = join(PACK_DIR, 'content', 'documents');

async function walkMarkdown(dir, baseDir) {
  const entries = await readdir(dir, { withFileTypes: true });
  const docs = [];

  for (const entry of entries) {
    const fullPath = join(dir, entry.name);
    if (entry.isDirectory()) {
      docs.push(...(await walkMarkdown(fullPath, baseDir)));
      continue;
    }
    if (!entry.name.endsWith('.md')) continue;

    const content = await readFile(fullPath, 'utf-8');
    const relativePath = fullPath.slice(baseDir.length + 1);
    const domain = relativePath.split('/')[0] ?? 'general';
    const titleMatch = content.match(/^#\s+(.+)$/m);
    const title = titleMatch?.[1]?.trim() ?? entry.name.replace('.md', '');

    docs.push({
      documentId: entry.name.replace('.md', ''),
      relativePath,
      title,
      content,
      domain,
    });
  }

  return docs;
}

const documents = await walkMarkdown(DOCUMENTS_DIR, DOCUMENTS_DIR);
const outputPath = join(PACK_DIR, 'documents.bundle.json');

writeFileSync(
  outputPath,
  JSON.stringify({ schemaVersion: 1, packId: 'english@1.0.0', documents }, null, 2) + '\n',
);
console.log(`Bundled ${documents.length} documents → documents.bundle.json`);
