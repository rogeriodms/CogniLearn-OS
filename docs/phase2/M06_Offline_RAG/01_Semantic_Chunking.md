# 01 — Semantic Chunking

> **Pacote:** `core/rag-engine/src/chunking/`  
> **Estratégia default:** `semantic`

---

## 1. Objetivo

Documentar a **estratégia de chunking semântico** — divisão de documentos por estrutura pedagógica (secções, parágrafos) com overlap controlado e metadata rica.

---

## 2. Por Que Chunking Semântico?

| Problema | Solução semântica |
|----------|-------------------|
| Chunks grandes diluem embeddings | Unidades focadas por secção |
| Chunks pequenos perdem contexto | Overlap + hierarquia |
| Material pedagógico tem estrutura | Respeita headings MD/HTML |

**Objectivo CogniLearn:** chunks alinhados a **unidades pedagógicas**.

---

## 3. Parâmetros Default

| Parâmetro | Valor |
|-----------|-------|
| `maxChunkTokens` | 512 |
| `minChunkTokens` | 64 |
| `overlapTokens` | 64 |
| `respectSentenceBoundary` | true |

---

## 4. Algoritmo

```mermaid
flowchart TD
    A[DocumentModel] --> B{Por secção}
    B --> C{tokens <= max?}
    C -->|Sim| D[Emitir chunk único]
    C -->|Não| E[Subdividir parágrafos]
    E --> F{Ainda grande?}
    F -->|Sim| G[Recursive split sentenças]
    F -->|Não| D
    G --> D
    D --> H[Aplicar overlap]
    H --> I[Chunk + metadata]
```

### Pseudocódigo

```typescript
function semanticChunk(document: DocumentModel, config: ChunkConfig): Chunk[] {
  const chunks: Chunk[] = [];
  let sequence = 0;

  for (const section of document.structure.sections) {
    const sectionText = extractSectionText(document, section);

    if (estimateTokens(sectionText) <= config.maxChunkTokens) {
      chunks.push(createChunk(document, sectionText, section, sequence++));
      continue;
    }

    const paragraphs = splitParagraphs(sectionText);
    let buffer = '';

    for (const para of paragraphs) {
      const candidate = buffer ? `${buffer}\n\n${para}` : para;

      if (estimateTokens(candidate) <= config.maxChunkTokens) {
        buffer = candidate;
      } else {
        if (buffer) {
          chunks.push(createChunk(document, buffer, section, sequence++));
        }
        if (estimateTokens(para) > config.maxChunkTokens) {
          const subChunks = recursiveSplit(para, config);
          for (const sub of subChunks) {
            chunks.push(createChunk(document, sub, section, sequence++));
          }
          buffer = '';
        } else {
          buffer = para;
        }
      }
    }

    if (buffer) {
      chunks.push(createChunk(document, buffer, section, sequence++));
    }
  }

  return applyOverlap(chunks, config.overlapTokens);
}

function recursiveSplit(text: string, config: ChunkConfig): string[] {
  const SEPARATORS = ['\n\n', '\n', '. ', ', ', ' '];

  for (const sep of SEPARATORS) {
    const parts = text.split(sep);
    if (parts.length <= 1) continue;

    const result: string[] = [];
    let buffer = '';

    for (const part of parts) {
      const candidate = buffer ? buffer + sep + part : part;
      if (estimateTokens(candidate) <= config.maxChunkTokens) {
        buffer = candidate;
      } else {
        if (buffer) result.push(buffer);
        buffer = part;
      }
    }
    if (buffer) result.push(buffer);

    if (result.every(p => estimateTokens(p) <= config.maxChunkTokens)) {
      return result;
    }
  }

  return hardTruncate(text, config.maxChunkTokens);
}
```

---

## 5. Overlap

```
Chunk 1: [...........|overlap]
Chunk 2:         [overlap|...........]
```

```typescript
function applyOverlap(chunks: Chunk[], overlapTokens: number): Chunk[] {
  if (chunks.length <= 1 || overlapTokens === 0) return chunks;

  const result: Chunk[] = [chunks[0]];

  for (let i = 1; i < chunks.length; i++) {
    const prevContent = chunks[i - 1].content;
    const overlapText = extractLastTokens(prevContent, overlapTokens);
    const merged = {
      ...chunks[i],
      content: overlapText + '\n' + chunks[i].content,
      metadata: {
        ...chunks[i].metadata,
        overlapTokens,
        parentChunkId: chunks[i - 1].chunkId,
      },
    };
    result.push(merged);
  }

  return result;
}
```

---

## 6. Metadata Herdada

| Campo | Fonte |
|-------|-------|
| `conceptIds` | Documento + secção |
| `sectionHeading` | Heading da secção |
| `importance` | `doc.importance × positionFactor` |
| `language` | Pack locale |
| `chunkStrategy` | `'semantic'` |

**Position factor:** intro/conclusão +0.1

---

## 7. Contratos

```typescript
export interface ChunkingService {
  chunk(document: DocumentModel, strategy?: ChunkStrategy): Promise<Chunk[]>;
}

export interface ChunkConfig {
  maxChunkTokens: number;
  minChunkTokens: number;
  overlapTokens: number;
  respectSentenceBoundary: boolean;
}
```

---

## 8. Estratégias Alternativas

| Estratégia | Quando | Doc |
|------------|--------|-----|
| `semantic` | **Default** — MD pedagógico | Este |
| `fixed` | TXT sem estrutura | Fase 1 Part6 |
| `recursive` | PDFs longos, fallback | Fase 1 Part6 |

---

## 9. Critérios de Aceite

| ID | Critério | Verificação |
|----|----------|-------------|
| AC-M06-01-01 | Chunks respeitam maxChunkTokens | Unit |
| AC-M06-01-02 | Overlap 64 tokens entre adjacentes | Unit |
| AC-M06-01-03 | sectionHeading propagado | Unit |
| AC-M06-01-04 | minChunkTokens descarta fragmentos | Unit |
| AC-M06-01-05 | Sentence boundary respeitado quando possível | Unit |

---

## 10. Referências

- Fase 1 `03_Chunking.md`
- [02_Embeddings.md](./02_Embeddings.md)

---

*Chunking semântico preserva unidades de significado — base da qualidade do retrieval pedagógico.*
