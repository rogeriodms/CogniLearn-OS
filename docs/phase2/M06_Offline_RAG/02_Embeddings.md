# 02 — Embeddings (bge-small-en-v1.5)

> **Pacote:** `core/rag-engine/src/embeddings/`  
> **Runtime:** M07 AI Runtime / EmbeddingPort

---

## 1. Objetivo

Documentar geração, normalização, batching e cache de **embeddings vectoriais** com o modelo local `BAAI/bge-small-en-v1.5`.

---

## 2. Modelo

| Propriedade | Valor |
|-------------|-------|
| Nome | `BAAI/bge-small-en-v1.5` |
| `modelId` | `bge-small-en-v1.5` |
| Dimensões | **384** |
| Tamanho | ~130 MB quantizado |
| Max sequence | 512 tokens |
| Licença | MIT |

### Por que este modelo?

- Compacto para mobile/edge
- Top-tier MTEB para o tamanho
- Offline via llama.cpp / ONNX
- **Consistência:** mesmo modelo em indexação e query

---

## 3. Arquitectura

```mermaid
flowchart TB
    ES[EmbeddingService] --> EP[EmbeddingPort M07]
    ES --> CACHE[LRU Cache]
    ES --> NORM[L2 Normalize]
    EP --> RUNTIME[llama.cpp / ONNX]
```

---

## 4. Contratos

```typescript
export interface EmbeddingPort {
  embed(text: string): Promise<Float32Array>;
  embedBatch(texts: string[]): Promise<Float32Array[]>;
  getModelInfo(): EmbeddingModelInfo;
  isReady(): boolean;
  warmup(): Promise<void>;
}

export interface EmbeddingModelInfo {
  modelId: 'bge-small-en-v1.5';
  dimensions: 384;
  maxTokens: 512;
  version: string;
}

export interface EmbeddingService {
  embedQuery(query: string): Promise<Float32Array>;
  embedDocument(text: string): Promise<Float32Array>;
  embedChunks(chunks: Chunk[]): Promise<void>;
}
```

---

## 5. Pré-processamento BGE

Prefixos obrigatórios:

```typescript
function prepareForEmbedding(text: string, mode: 'document' | 'query'): string {
  const prefix = mode === 'query'
    ? 'Represent this sentence for searching relevant passages: '
    : 'Represent this sentence for retrieval: ';
  return prefix + text.trim();
}
```

### Truncagem

1. Truncar por sentenças até ≤ 512 tokens
2. Hard truncate com warning `EMBEDDING_TRUNCATED`

---

## 6. Normalização L2

```typescript
function l2Normalize(vector: Float32Array): Float32Array {
  let norm = 0;
  for (let i = 0; i < vector.length; i++) norm += vector[i] * vector[i];
  norm = Math.sqrt(norm);
  if (norm === 0) return vector;
  const out = new Float32Array(vector.length);
  for (let i = 0; i < vector.length; i++) out[i] = vector[i] / norm;
  return out;
}
```

Aplicar em: indexação, query, import de packs pré-computados.

**Invariante:** cosine similarity = dot product após L2 norm.

---

## 7. Batching

```typescript
const BATCH_SIZE = 32;

async function embedChunks(chunks: Chunk[], port: EmbeddingPort): Promise<void> {
  for (let i = 0; i < chunks.length; i += BATCH_SIZE) {
    const batch = chunks.slice(i, i + BATCH_SIZE);
    const texts = batch.map(c => prepareForEmbedding(c.content, 'document'));
    const vectors = await port.embedBatch(texts);
    await storeEmbeddings(batch, vectors.map(l2Normalize));
  }
}
```

### Query (single + cache)

```typescript
async function embedQuery(query: string): Promise<Float32Array> {
  const cacheKey = hash(normalizeQuery(query));
  const cached = cache.get(cacheKey);
  if (cached) return cached;

  const vector = l2Normalize(
    await port.embed(prepareForEmbedding(query, 'query')),
  );
  cache.set(cacheKey, vector, TTL_5_MIN);
  return vector;
}
```

---

## 8. Armazenamento SQLite

```sql
CREATE TABLE rag_embeddings (
  chunk_id TEXT PRIMARY KEY,
  pack_id TEXT NOT NULL,
  model_id TEXT NOT NULL DEFAULT 'bge-small-en-v1.5',
  dimensions INTEGER NOT NULL DEFAULT 384,
  vector BLOB NOT NULL,
  content_hash TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  FOREIGN KEY (chunk_id) REFERENCES rag_chunks(chunk_id)
);
```

Vector: `Float32Array` serializado little-endian.

---

## 9. Embeddings Pré-computados (Knowledge Packs)

Packs `.ckp` podem incluir `embeddings.bin`:

1. Verificar `model_id === 'bge-small-en-v1.5'`
2. Verificar `dimensions === 384`
3. Re-normalizar L2 na importação (segurança)
4. Validar `content_hash` vs chunk actual

---

## 10. Performance

| Operação | Target |
|----------|--------|
| `embedQuery()` | < 50 ms |
| Batch 32 chunks | < 2 s |
| Cache hit | < 1 ms |

---

## 11. Critérios de Aceite

| ID | Critério | Verificação |
|----|----------|-------------|
| AC-M06-02-01 | Dimensão 384 em todos vectors | Unit |
| AC-M06-02-02 | Prefixos BGE aplicados | Unit |
| AC-M06-02-03 | L2 norm ≈ 1.0 após normalize | Unit |
| AC-M06-02-04 | Cache query 5 min TTL | Unit |
| AC-M06-02-05 | Batch size 32 na indexação | Integration |
| AC-M06-02-06 | Import pack valida model_id | Integration |

---

## 12. Referências

- M07 [01_llama_cpp.md](../M07_AI_Runtime/01_llama_cpp.md)
- Fase 1 `04_Embeddings.md`

---

*Embeddings consistentes são pré-requisito de retrieval híbrido de qualidade.*
