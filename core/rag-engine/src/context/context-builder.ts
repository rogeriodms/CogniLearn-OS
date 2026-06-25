import type { Citation, RankedChunk } from '../domain/types.js';
import { estimateTokens } from '../chunking/token-utils.js';

export interface ContextBuildInput {
  chunks: RankedChunk[];
  query: string;
  tokenBudget: number;
  options?: ContextBuildOptions;
}

export interface ContextBuildOptions {
  includeCitations?: boolean;
  citationStyle?: 'inline' | 'footer';
  separator?: string;
  deduplicationThreshold?: number;
  minChunkTokens?: number;
  language?: string;
  packTitle?: string;
}

export interface DroppedChunk {
  chunkId: string;
  reason: 'budget' | 'duplicate' | 'low_score' | 'too_short';
}

export interface ContextBuildResult {
  context: string;
  citations: Citation[];
  tokensUsed: number;
  chunksIncluded: number;
  chunksSkipped: DroppedChunk[];
  metadata: {
    budgetUtilization: number;
    deduplicationRemoved: number;
  };
}

function jaccardSimilarity(a: string, b: string): number {
  const setA = new Set(a.toLowerCase().split(/\s+/));
  const setB = new Set(b.toLowerCase().split(/\s+/));
  const intersection = [...setA].filter((w) => setB.has(w)).length;
  const union = new Set([...setA, ...setB]).size;
  return union === 0 ? 0 : intersection / union;
}

export class ContextBuilder {
  estimateTokens(text: string): number {
    return estimateTokens(text);
  }

  build(input: ContextBuildInput): ContextBuildResult {
    const opts = input.options ?? {};
    const separator = opts.separator ?? '\n\n---\n\n';
    const dedupThreshold = opts.deduplicationThreshold ?? 0.85;
    const minTokens = opts.minChunkTokens ?? 4;
    const includeCitations = opts.includeCitations !== false;

    const skipped: DroppedChunk[] = [];
    const deduped: RankedChunk[] = [];
    let deduplicationRemoved = 0;

    for (const ranked of input.chunks) {
      if (ranked.chunk.tokenEstimate < minTokens) {
        skipped.push({ chunkId: ranked.chunk.chunkId, reason: 'too_short' });
        continue;
      }
      const isDuplicate = deduped.some(
        (d) => jaccardSimilarity(d.chunk.content, ranked.chunk.content) >= dedupThreshold,
      );
      if (isDuplicate) {
        deduplicationRemoved += 1;
        skipped.push({ chunkId: ranked.chunk.chunkId, reason: 'duplicate' });
        continue;
      }
      deduped.push(ranked);
    }

    const header = opts.packTitle
      ? `Knowledge context for query: "${input.query}" (${opts.packTitle})\n`
      : `Knowledge context for query: "${input.query}"\n`;

    let tokensUsed = this.estimateTokens(header);
    const parts: string[] = [header.trimEnd()];
    const citations: Citation[] = [];
    let citationIndex = 1;

    for (const ranked of deduped) {
      const excerpt = ranked.chunk.content;
      const block = `[${citationIndex}] ${excerpt}`;
      const blockTokens = this.estimateTokens(block + separator);

      if (tokensUsed + blockTokens > input.tokenBudget) {
        skipped.push({ chunkId: ranked.chunk.chunkId, reason: 'budget' });
        continue;
      }

      parts.push(block);
      if (includeCitations) {
        citations.push({
          index: citationIndex,
          chunkId: ranked.chunk.chunkId,
          documentId: ranked.chunk.documentId,
          excerpt: excerpt.slice(0, 200),
          score: ranked.score,
          ...(ranked.chunk.metadata.sectionHeading !== undefined
            ? { sectionHeading: ranked.chunk.metadata.sectionHeading }
            : {}),
        });
      }
      citationIndex += 1;
      tokensUsed += blockTokens;
    }

    const context = parts.join(separator);
    return {
      context,
      citations,
      tokensUsed,
      chunksIncluded: citations.length,
      chunksSkipped: skipped,
      metadata: {
        budgetUtilization: input.tokenBudget > 0 ? tokensUsed / input.tokenBudget : 0,
        deduplicationRemoved,
      },
    };
  }
}
