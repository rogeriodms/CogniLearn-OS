import type { IndexedChunk, RagContextResult, RagQueryRequest, RankedChunk } from '../domain/types.js';
import { ContextBuilder } from '../context/context-builder.js';
import type { EmbeddingService } from '../embeddings/embedding-service.js';
import { HybridSearch } from '../retrieval/hybrid-search.js';

const DEFAULT_TOP_K = 5;
const DEFAULT_TOKEN_BUDGET = 2048;

export class RagEngineService {
  private readonly hybridSearch: HybridSearch;
  private readonly contextBuilder: ContextBuilder;

  constructor(private readonly embeddingService: EmbeddingService) {
    this.hybridSearch = new HybridSearch(embeddingService);
    this.contextBuilder = new ContextBuilder();
  }

  async indexChunks(chunks: IndexedChunk[]): Promise<void> {
    await this.hybridSearch.indexChunks(chunks);
  }

  getIndexSize(): number {
    return this.hybridSearch.getIndexSize();
  }

  async retrieve(request: RagQueryRequest): Promise<RagContextResult> {
    const topK = request.topK ?? DEFAULT_TOP_K;
    const tokenBudget = request.tokenBudget ?? DEFAULT_TOKEN_BUDGET;

    const searchOptions: { candidateK: number; mode?: typeof request.mode } = {
      candidateK: Math.max(topK * 4, 20),
    };
    if (request.mode !== undefined) {
      searchOptions.mode = request.mode;
    }

    const candidates = await this.hybridSearch.search(request.query, request.filters, searchOptions);

    const ranked: RankedChunk[] = candidates.slice(0, topK).map((c, i) => ({
      chunk: c.chunk,
      score: c.fusionScore,
      rank: i + 1,
    }));

    const built = this.contextBuilder.build({
      chunks: ranked,
      query: request.query,
      tokenBudget,
      options: { packTitle: request.packId },
    });

    return {
      context: built.context,
      citations: built.citations,
      chunks: ranked,
      metadata: {
        query: request.query,
        packId: request.packId,
        candidatesFound: candidates.length,
        tokensUsed: built.tokensUsed,
      },
    };
  }
}
