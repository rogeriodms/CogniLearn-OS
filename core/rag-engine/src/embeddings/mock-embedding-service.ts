import type { EmbeddingService } from './embedding-service.js';

/** Deterministic pseudo-embedding for offline tests (L2-normalized). */
export class MockEmbeddingService implements EmbeddingService {
  readonly modelId = 'mock-bge-small-en-v1.5';
  readonly dimensions = 8;

  async embed(texts: string[]): Promise<number[][]> {
    return texts.map((t) => this.vectorize(t));
  }

  async embedQuery(query: string): Promise<number[]> {
    return this.vectorize(query);
  }

  private vectorize(text: string): number[] {
    const raw = new Array<number>(this.dimensions).fill(0);
    const normalized = text.toLowerCase();
    for (let i = 0; i < normalized.length; i++) {
      const code = normalized.charCodeAt(i);
      raw[i % this.dimensions]! += code / 255;
    }
    const magnitude = Math.sqrt(raw.reduce((sum, v) => sum + v * v, 0)) || 1;
    return raw.map((v) => v / magnitude);
  }
}
