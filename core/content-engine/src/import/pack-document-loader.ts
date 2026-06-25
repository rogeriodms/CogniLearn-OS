import { readdir, readFile } from 'node:fs/promises';
import { join } from 'node:path';

export interface PackDocument {
  readonly documentId: string;
  readonly relativePath: string;
  readonly title: string;
  readonly content: string;
  readonly domain: string;
}

async function walkMarkdown(dir: string, baseDir: string): Promise<PackDocument[]> {
  const entries = await readdir(dir, { withFileTypes: true });
  const docs: PackDocument[] = [];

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

export async function loadPackDocuments(packDirectory: string): Promise<PackDocument[]> {
  const documentsDir = join(packDirectory, 'content', 'documents');
  try {
    return await walkMarkdown(documentsDir, documentsDir);
  } catch {
    return [];
  }
}
