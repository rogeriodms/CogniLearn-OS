import { describe, expect, it } from 'vitest';
import { SemanticChunker } from '../src/chunking/semantic-chunker.js';
import { ContextBuilder } from '../src/context/context-builder.js';
import { MockEmbeddingService } from '../src/embeddings/mock-embedding-service.js';
import { RagEngineService } from '../src/application/rag-engine-service.js';
import { HybridSearch } from '../src/retrieval/hybrid-search.js';
import type { DocumentModel, IndexedChunk } from '../src/domain/types.js';

describe('SemanticChunker', () => {
  it('splits document into semantic chunks by section', () => {
    const doc: DocumentModel = {
      documentId: 'doc-1',
      packId: 'english',
      title: 'Greetings',
      language: 'en',
      fullText: '',
      conceptIds: ['english:greetings'],
      sections: [
        { heading: 'Hello', level: 2, content: 'Hello is a common greeting in English.' },
        { heading: 'Goodbye', level: 2, content: 'Goodbye is used when leaving.' },
      ],
    };

    const chunks = new SemanticChunker().chunk(doc);
    expect(chunks.length).toBeGreaterThanOrEqual(2);
    expect(chunks[0]!.metadata.sectionHeading).toBe('Hello');
    expect(chunks[0]!.metadata.chunkStrategy).toBe('semantic');
  });
});

describe('HybridSearch', () => {
  it('returns fused candidates for lexical query', async () => {
    const embedder = new MockEmbeddingService();
    const search = new HybridSearch(embedder);

    const makeChunk = async (id: string, content: string): Promise<IndexedChunk> => ({
      chunkId: id,
      documentId: 'doc-1',
      packId: 'english',
      sequence: 0,
      content,
      tokenEstimate: Math.ceil(content.length / 4),
      startOffset: 0,
      endOffset: content.length,
      conceptIds: [],
      metadata: { language: 'en', importance: 1, chunkStrategy: 'semantic' },
      status: 'active',
      createdAt: new Date(),
      embedding: await embedder.embedQuery(content),
    });

    await search.indexChunks([
      await makeChunk('c1', 'Personal pronouns include I, you, he, she.'),
      await makeChunk('c2', 'Greetings like hello and goodbye are essential.'),
      await makeChunk('c3', 'The verb to be has forms am, is, are.'),
    ]);

    const results = await search.search('greetings hello', undefined, { mode: 'balanced' });
    expect(results.length).toBeGreaterThan(0);
    expect(results[0]!.fusionScore).toBeGreaterThan(0);
    expect(results.some((r) => r.chunk.content.includes('Greetings'))).toBe(true);
  });
});

describe('ContextBuilder', () => {
  it('respects token budget', () => {
    const builder = new ContextBuilder();
    const longContent = 'word '.repeat(500);
    const result = builder.build({
      query: 'test',
      tokenBudget: 50,
      chunks: [
        {
          rank: 1,
          score: 1,
          chunk: {
            chunkId: 'c1',
            documentId: 'd1',
            packId: 'english',
            sequence: 0,
            content: longContent,
            tokenEstimate: 500,
            startOffset: 0,
            endOffset: longContent.length,
            conceptIds: [],
            metadata: { language: 'en', importance: 1, chunkStrategy: 'semantic' },
            status: 'active',
            createdAt: new Date(),
          },
        },
      ],
    });

    expect(result.tokensUsed).toBeLessThanOrEqual(50);
    expect(result.chunksSkipped.some((s) => s.reason === 'budget')).toBe(true);
  });
});

describe('RagEngineService', () => {
  it('retrieve returns context and citations', async () => {
    const embedder = new MockEmbeddingService();
    const rag = new RagEngineService(embedder);

    const greetingText = 'Hello and goodbye are common English greetings.';
    const embedding = await embedder.embedQuery(greetingText);

    await rag.indexChunks([
      {
        chunkId: 'c-greet',
        documentId: 'doc-1',
        packId: 'english',
        sequence: 0,
        content: greetingText,
        tokenEstimate: 12,
        startOffset: 0,
        endOffset: greetingText.length,
        conceptIds: ['english:greetings'],
        metadata: { language: 'en', importance: 1, chunkStrategy: 'semantic', sectionHeading: 'Greetings' },
        status: 'active',
        createdAt: new Date(),
        embedding,
      },
    ]);

    const result = await rag.retrieve({
      query: 'hello greetings',
      packId: 'english',
      topK: 3,
      tokenBudget: 512,
    });

    expect(result.context).toContain('greetings');
    expect(result.citations.length).toBeGreaterThan(0);
    expect(result.metadata.candidatesFound).toBeGreaterThan(0);
  });
});
