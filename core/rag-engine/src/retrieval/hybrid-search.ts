import type {
  IndexedChunk,
  RetrievalCandidate,
  RetrievalFilters,
  RetrievalMode,
} from '../domain/types.js';
import type { EmbeddingService } from '../embeddings/embedding-service.js';

export interface HybridSearchOptions {
  candidateK?: number;
  rrfK?: number;
  hybridWeight?: number;
  mode?: RetrievalMode;
}

const DEFAULT_CANDIDATE_K = 20;
const DEFAULT_RRF_K = 60;

function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^\w\s]/g, ' ')
    .split(/\s+/)
    .filter((t) => t.length > 1);
}

function cosineSimilarity(a: number[], b: number[]): number {
  let dot = 0;
  let magA = 0;
  let magB = 0;
  const len = Math.min(a.length, b.length);
  for (let i = 0; i < len; i++) {
    dot += a[i]! * b[i]!;
    magA += a[i]! * a[i]!;
    magB += b[i]! * b[i]!;
  }
  const denom = Math.sqrt(magA) * Math.sqrt(magB);
  return denom === 0 ? 0 : dot / denom;
}

function bm25Score(queryTerms: string[], docTerms: string[], avgDl: number, k1 = 1.2, b = 0.75): number {
  const docLen = docTerms.length || 1;
  const tf = new Map<string, number>();
  for (const t of docTerms) tf.set(t, (tf.get(t) ?? 0) + 1);

  let score = 0;
  for (const term of queryTerms) {
    const freq = tf.get(term) ?? 0;
    if (freq === 0) continue;
    const idf = Math.log(1 + 1 / (freq + 0.5));
    const numerator = freq * (k1 + 1);
    const denominator = freq + k1 * (1 - b + b * (docLen / avgDl));
    score += idf * (numerator / denominator);
  }
  return score;
}

function passesFilters(chunk: IndexedChunk, filters?: RetrievalFilters): boolean {
  if (!filters) return true;
  if (filters.language && chunk.metadata.language !== filters.language) return false;
  if (filters.conceptIds?.length) {
    const hasConcept = filters.conceptIds.some((id) => chunk.conceptIds.includes(id));
    if (!hasConcept) return false;
  }
  if (filters.documentIds?.length && !filters.documentIds.includes(chunk.documentId)) return false;
  if (
    filters.minChunkImportance !== undefined &&
    chunk.metadata.importance < filters.minChunkImportance
  ) {
    return false;
  }
  if (filters.excludeChunkIds?.includes(chunk.chunkId)) return false;
  return true;
}

export class HybridSearch {
  private index: IndexedChunk[] = [];

  constructor(private readonly embeddingService: EmbeddingService) {}

  async indexChunks(chunks: IndexedChunk[]): Promise<void> {
    this.index = chunks;
  }

  getIndexSize(): number {
    return this.index.length;
  }

  async search(
    query: string,
    filters?: RetrievalFilters,
    options: HybridSearchOptions = {},
  ): Promise<RetrievalCandidate[]> {
    const candidateK = options.candidateK ?? DEFAULT_CANDIDATE_K;
    const rrfK = options.rrfK ?? DEFAULT_RRF_K;
    const mode = options.mode ?? 'balanced';

    const eligible = this.index.filter((c) => passesFilters(c, filters));
    if (eligible.length === 0) return [];

    const queryTerms = tokenize(query);
    const queryEmbedding = await this.embeddingService.embedQuery(query);
    const avgDl =
      eligible.reduce((sum, c) => sum + tokenize(c.content).length, 0) / eligible.length || 1;

    const vectorRanked = [...eligible]
      .map((chunk) => ({
        chunk,
        score: cosineSimilarity(queryEmbedding, chunk.embedding),
      }))
      .sort((a, b) => b.score - a.score)
      .slice(0, candidateK);

    const bm25Ranked = [...eligible]
      .map((chunk) => ({
        chunk,
        score: bm25Score(queryTerms, tokenize(chunk.content), avgDl),
      }))
      .sort((a, b) => b.score - a.score)
      .slice(0, candidateK);

    const fusionMap = new Map<string, RetrievalCandidate>();

    vectorRanked.forEach((item, rank) => {
      const rrf = mode === 'lexical' ? 0 : 1 / (rrfK + rank + 1);
      const existing = fusionMap.get(item.chunk.chunkId);
      if (existing) {
        existing.fusionScore += rrf;
        existing.vectorScore = item.score;
        existing.rankVector = rank + 1;
        existing.sources = [...new Set([...existing.sources, 'vector' as const])];
      } else {
        fusionMap.set(item.chunk.chunkId, {
          chunkId: item.chunk.chunkId,
          chunk: item.chunk,
          vectorScore: item.score,
          fusionScore: rrf,
          sources: ['vector'],
          rankVector: rank + 1,
        });
      }
    });

    bm25Ranked.forEach((item, rank) => {
      const rrf = mode === 'semantic' ? 0 : 1 / (rrfK + rank + 1);
      const existing = fusionMap.get(item.chunk.chunkId);
      if (existing) {
        existing.fusionScore += rrf;
        existing.bm25Score = item.score;
        existing.rankBm25 = rank + 1;
        existing.sources = [...new Set([...existing.sources, 'bm25' as const])];
      } else {
        fusionMap.set(item.chunk.chunkId, {
          chunkId: item.chunk.chunkId,
          chunk: item.chunk,
          bm25Score: item.score,
          fusionScore: rrf,
          sources: ['bm25'],
          rankBm25: rank + 1,
        });
      }
    });

    return [...fusionMap.values()].sort((a, b) => b.fusionScore - a.fusionScore).slice(0, candidateK);
  }
}
