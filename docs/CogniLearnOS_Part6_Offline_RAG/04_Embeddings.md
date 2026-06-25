# Embeddings

## Objetivo

Documentar a geração e gestão de **embeddings vectoriais** no RAG Engine usando o modelo local **bge-small-en-v1.5**, incluindo normalização, batching, cache e embeddings pré-computados nos Knowledge Packs.

## Modelo — bge-small-en-v1.5

| Propriedade | Valor |
|-------------|-------|
| Nome | `BAAI/bge-small-en-v1.5` |
| Dimensões | 384 |
| Tamanho modelo | ~130 MB (quantizado) |
| Idioma optimizado | Inglês |
| Max sequence | 512 tokens |
| Licença | MIT |

### Por Que Este Modelo?

- **Compacto** — adequado a mobile e edge.
- **Qualidade** — top-tier em MTEB para tamanho.
- **Offline** — executável via llama.cpp / ONNX no `llm-runtime`.
- **Consistência** — mesmo modelo em indexação e query.

## Arquitectura do Embedding Service

```
┌─────────────────────────────────────────┐
│  EmbeddingService (rag-engine)           │
│  ├── embedQuery(text) → Float32Array     │
│  ├── embedBatch(texts[]) → Float32Array[]│
│  ├── normalize(vector)                   │
│  └── cache (LRU)                         │
└─────────────────┬───────────────────────┘
                  │
                  ▼
┌─────────────────────────────────────────┐
│  llm-runtime / EmbeddingPort             │
│  model: bge-small-en-v1.5                │
└─────────────────────────────────────────┘
```

## Interface EmbeddingPort

```typescript
interface EmbeddingPort {
  embed(text: string): Promise<Float32Array>;
  embedBatch(texts: string[]): Promise<Float32Array[]>;
  getModelInfo(): EmbeddingModelInfo;
  isReady(): boolean;
  warmup(): Promise<void>;
}

interface EmbeddingModelInfo {
  modelId: 'bge-small-en-v1.5';
  dimensions: 384;
  maxTokens: 512;
  version: string;
}
```

## Pré-processamento de Texto

Antes de embed, aplicar prefixos BGE:

```typescript
function prepareForEmbedding(text: string, mode: 'document' | 'query'): string {
  const prefix = mode === 'query'
    ? 'Represent this sentence for searching relevant passages: '
    : 'Represent this sentence for retrieval: ';
  return prefix + text.trim();
}
```

### Truncagem

Se `tokenEstimate > 512`:

1. Truncar por sentenças completas até ≤ 512 tokens.
2. Se impossível, hard truncate com warning `EMBEDDING_TRUNCATED`.

## Normalização L2

Obrigatória para cosine similarity via dot product:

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

Aplicar em:

- Indexação de chunks.
- Query embedding.
- Embeddings pré-carregados do pack (verificar na importação).

## Batching

### Indexação (Batch)

```typescript
const BATCH_SIZE = 32;

async function embedChunks(chunks: Chunk[]): Promise<void> {
  for (let i = 0; i < chunks.length; i += BATCH_SIZE) {
    const batch = chunks.slice(i, i + BATCH_SIZE);
    const texts = batch.map(c => prepareForEmbedding(c.content, 'document'));
    const vectors = await embeddingPort.embedBatch(texts);
    await storeEmbeddings(batch, vectors.map(l2Normalize));
  }
}
```

### Query (Single)

```typescript
async function embedQuery(query: string): Promise<Float32Array> {
  const cacheKey = hash(normalizeQuery(query));
  const cached = cache.get(cacheKey);
  if (cached) return cached;

  const vector = l2Normalize(
    await embeddingPort.embed(prepareForEmbedding(query, 'query'))
  );
  cache.set(cacheKey, vector, TTL_5_MIN);
  return vector;
}
```

## Armazenamento

### SQLite — Tabela de Embeddings

```sql
CREATE TABLE rag_embeddings (
  chunk_id TEXT PRIMARY KEY,
  pack_id TEXT NOT NULL,
  model_id TEXT NOT NULL DEFAULT 'bge-small-en-v1.5',
  dimensions INTEGER NOT NULL DEFAULT 384,
  vector BLOB NOT NULL,             -- Float32 little-endian
  content_hash TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  FOREIGN KEY (chunk_id) REFERENCES rag_chunks(chunk_id)
);

CREATE INDEX idx_embeddings_pack ON rag_embeddings(pack_id);
```

### Serialização Float32

```typescript
function serializeVector(v: Float32Array): Buffer {
  return Buffer.from(v.buffer, v.byteOffset, v.byteLength);
}

function deserializeVector(buf: Buffer): Float32Array {
  return new Float32Array(buf.buffer, buf.byteOffset, buf.length / 4);
}
```

## Embeddings Pré-computados (Knowledge Pack)

Packs podem incluir vectors em `embeddings/vectors/*.bin` (ADR-010).

### Fluxo de Importação

```mermaid
flowchart TD
    A[Chunk criado] --> B{Precomputed exists?}
    B -->|Sim| C[Load .bin file]
    C --> D{model + hash match?}
    D -->|Sim| E[Store directly]
    D -->|Não| F[Re-embed local]
    B -->|Não| F
    F --> E
```

### Validação

| Check | Acção |
|-------|-------|
| `manifest.embeddingModel === 'bge-small-en-v1.5'` | Reject pack se mismatch |
| `dimensions === 384` | Reject |
| Vector length = 384 × 4 bytes | Reject file |
| `embeddingsHash` no manifest | Verify all files |

### index.json no Pack

```json
{
  "schemaVersion": 1,
  "model": "bge-small-en-v1.5",
  "dimensions": 384,
  "mappings": [
    {
      "chunkId": "doc-greetings-01#0000",
      "vectorFile": "vectors/chunk-0001.bin",
      "contentHash": "sha256:abc123..."
    }
  ]
}
```

**Benefício:** indexação do pack English MVP em < 30s vs. ~2 min com embed local.

## Cache LRU

| Cache | Capacidade | TTL |
|-------|------------|-----|
| Query embeddings | 256 entradas | 5 min |
| Chunk embeddings (hot) | 64 entradas | Sessão |

Invalidação: re-index de pack ou `model swap`.

## Performance

| Operação | Target (mobile mid-range) |
|----------|---------------------------|
| Single embed query | < 50 ms |
| Batch 32 chunks | < 800 ms |
| Warmup (model load) | < 3 s (lazy) |
| Memory footprint | ~150 MB com modelo |

### Optimizações

- Lazy load do modelo na primeira query.
- Unload em memory warning (iOS/Android).
- Quantização Q8 para modelo embedding.
- Worker thread para batch indexação (não bloquear UI).

## Similaridade

Com vectors L2-normalized:

```
cosine_similarity(a, b) = dot(a, b)
```

Implementação:

```typescript
function cosineSimilarity(a: Float32Array, b: Float32Array): number {
  let dot = 0;
  for (let i = 0; i < a.length; i++) dot += a[i] * b[i];
  return dot;  // ∈ [-1, 1], tipicamente [0, 1] para BGE
}
```

## Migração de Modelo

Se modelo de embedding mudar no futuro:

1. `manifest.embeddingModel` incompatible → re-embed completo.
2. Job background com progress na UI.
3. Versão antiga mantida até migração completa.
4. **Não** misturar vectors de modelos diferentes no mesmo índice.

## Integração com Memory Engine

Memórias semânticas (Parte 4) usam o **mesmo** `EmbeddingPort` para:

- Deduplicação na consolidação.
- Retrieval de memórias relacionadas.

Namespace separado — não misturar com `rag_embeddings`.

## Erros

```typescript
type EmbeddingErrorCode =
  | 'MODEL_NOT_LOADED'
  | 'MODEL_MISMATCH'
  | 'EMBEDDING_TIMEOUT'
  | 'EMBEDDING_TRUNCATED'
  | 'BATCH_TOO_LARGE'
  | 'INVALID_VECTOR_DIMENSIONS';
```

## Configuração

```typescript
interface EmbeddingConfig {
  modelId: 'bge-small-en-v1.5';
  dimensions: 384;
  batchSize: 32;
  queryCacheSize: 256;
  queryCacheTtlMs: 300_000;
  timeoutMs: 10_000;
  usePrecomputed: true;
  normalize: true;
}
```

## Testes

| Teste | Assert |
|-------|--------|
| Mesmo texto → mesmo vector | cosine ≈ 1.0 |
| Query vs document prefix | Diferentes mas correlacionados |
| L2 norm após normalize | ≈ 1.0 |
| Precomputed load | Match local embed ± 1e-5 |
| RF-004-04 | Embeddings gerados localmente |

## Referências

- Vector index: **05_Vector_Index**
- Retrieval: **06_Retrieval**
- Knowledge Pack embeddings: **08_Knowledge_Packs**
- LLM Runtime: Parte 3 **02_LLM_Runtime**
- API: **10_RAG_API** (`EmbeddingServicePort`)

---

*Embeddings locais com bge-small-en-v1.5 transformam texto em geometria recuperável — a fundação da busca semântica offline.*
