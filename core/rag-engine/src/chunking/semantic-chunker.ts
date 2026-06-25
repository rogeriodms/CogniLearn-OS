import type { Chunk, ChunkConfig, DocumentModel } from '../domain/types.js';
import { DEFAULT_CHUNK_CONFIG } from '../domain/types.js';
import { estimateTokens, splitParagraphs, splitSentences } from './token-utils.js';

let chunkCounter = 0;

function nextChunkId(): string {
  chunkCounter += 1;
  return `chunk_${chunkCounter}`;
}

export class SemanticChunker {
  constructor(private readonly config: ChunkConfig = DEFAULT_CHUNK_CONFIG) {}

  chunk(document: DocumentModel): Chunk[] {
    chunkCounter = 0;
    const rawChunks: Chunk[] = [];
    let sequence = 0;
    let offset = 0;

    const sections =
      document.sections.length > 0
        ? document.sections
        : [{ content: document.fullText, heading: document.title, level: 1 }];

    for (const section of sections) {
      const sectionText = section.content.trim();
      if (!sectionText) continue;

      if (estimateTokens(sectionText) <= this.config.maxChunkTokens) {
        const chunk = this.createChunk(document, sectionText, section, sequence++, offset);
        rawChunks.push(chunk);
        offset += sectionText.length;
        continue;
      }

      const paragraphs = splitParagraphs(sectionText);
      let buffer = '';

      for (const para of paragraphs) {
        const candidate = buffer ? `${buffer}\n\n${para}` : para;

        if (estimateTokens(candidate) <= this.config.maxChunkTokens) {
          buffer = candidate;
        } else {
          if (buffer) {
            rawChunks.push(this.createChunk(document, buffer, section, sequence++, offset));
            offset += buffer.length;
          }
          if (estimateTokens(para) > this.config.maxChunkTokens) {
            const subChunks = this.recursiveSplit(para);
            for (const sub of subChunks) {
              rawChunks.push(this.createChunk(document, sub, section, sequence++, offset));
              offset += sub.length;
            }
            buffer = '';
          } else {
            buffer = para;
          }
        }
      }

      if (buffer) {
        rawChunks.push(this.createChunk(document, buffer, section, sequence++, offset));
        offset += buffer.length;
      }
    }

    return this.applyOverlap(rawChunks);
  }

  private recursiveSplit(text: string): string[] {
    const sentences = splitSentences(text);
    const parts: string[] = [];
    let buffer = '';

    for (const sentence of sentences) {
      const candidate = buffer ? `${buffer} ${sentence}` : sentence;
      if (estimateTokens(candidate) <= this.config.maxChunkTokens) {
        buffer = candidate;
      } else {
        if (buffer) parts.push(buffer);
        if (estimateTokens(sentence) > this.config.maxChunkTokens) {
          const words = sentence.split(/\s+/);
          let wordBuffer = '';
          for (const word of words) {
            const wc = wordBuffer ? `${wordBuffer} ${word}` : word;
            if (estimateTokens(wc) <= this.config.maxChunkTokens) {
              wordBuffer = wc;
            } else {
              if (wordBuffer) parts.push(wordBuffer);
              wordBuffer = word;
            }
          }
          if (wordBuffer) parts.push(wordBuffer);
          buffer = '';
        } else {
          buffer = sentence;
        }
      }
    }
    if (buffer) parts.push(buffer);
    return parts;
  }

  private applyOverlap(chunks: Chunk[]): Chunk[] {
    if (this.config.overlapTokens <= 0 || chunks.length <= 1) return chunks;

    return chunks.map((chunk, i) => {
      if (i === 0) return chunk;
      const prev = chunks[i - 1]!;
      const prevWords = prev.content.split(/\s+/);
      const overlapWordCount = Math.min(
        Math.ceil(this.config.overlapTokens / 1.3),
        prevWords.length,
      );
      const overlapText = prevWords.slice(-overlapWordCount).join(' ');
      return {
        ...chunk,
        content: `${overlapText}\n\n${chunk.content}`,
        tokenEstimate: estimateTokens(`${overlapText}\n\n${chunk.content}`),
        metadata: {
          ...chunk.metadata,
          overlapTokens: this.config.overlapTokens,
          parentChunkId: prev.chunkId,
        },
      };
    });
  }

  private createChunk(
    document: DocumentModel,
    content: string,
    section: { heading?: string; level?: number },
    sequence: number,
    startOffset: number,
  ): Chunk {
    const trimmed = content.trim();
    return {
      chunkId: nextChunkId(),
      documentId: document.documentId,
      packId: document.packId,
      sequence,
      content: trimmed,
      tokenEstimate: estimateTokens(trimmed),
      startOffset,
      endOffset: startOffset + trimmed.length,
      conceptIds: [...document.conceptIds],
      metadata: {
        language: document.language,
        importance: 1,
        chunkStrategy: 'semantic',
        ...(section.heading !== undefined ? { sectionHeading: section.heading } : {}),
        ...(section.level !== undefined ? { sectionLevel: section.level } : {}),
      },
      status: 'active',
      createdAt: new Date(),
    };
  }
}
