# Vector Index

## Objetivo

Documentar o **índice vectorial** do RAG Engine: backends `sqlite-vec` (primário) e `hnswlib` (fallback), estrutura de dados, operações CRUD, busca e persistência.

## Função do Índice

Armazenar embeddings 384-dimensionais e responder a **k-NN queries** (k vizinhos mais próximos) em milissegundos — base da retrieval semântica.

```
queryVector (384d) → VectorIndex.search(k) → [(chunkId, score), ...]
```

## Backends

| Backend | Prioridade | Persistência | Notas |
|---------|------------|--------------|-------|
| **sqlite-vec** | Primário | SQLite nativo | Extensão loadable; ideal mobile |
| **hnswlib** | Fallback | Ficheiro `.hnsw` + SQLite metadata | In-memory; rebuild on start |

### Selecção Automática

```typescript
async function createVectorIndex(): Promise<VectorIndexBackend> {
  if (await sqliteVec.isAvailable()) {
    return new SqliteVecIndex(db);
  }
  logger.warn('sqlite-vec unavailable, falling back to hnswlib');
  return new HnswLibIndex(db, indexPath);
}
```

## sqlite-vec (Primário)

### Visão Geral

Extensão SQLite que adiciona tipo `vec` e funções de distância.

- Distância: **cosine** (vectors L2-normalized → equivalente a dot product).
- Índice: IVF ou brute-force para MVP (< 50k vectors).

### Schema

```sql
-- Extensão carregada no open do DB
-- CREATE VIRTUAL TABLE ... USING vec0(...)

CREATE VIRTUAL TABLE rag_vec_index USING vec0(
  chunk_id TEXT PRIMARY KEY,
  embedding float[384]
);
```

### Inserção

```sql
INSERT INTO rag_vec_index(chunk_id, embedding)
VALUES (?, ?);   -- blob Float32[384]
```

### Busca

```sql
SELECT
  chunk_id,
  distance
FROM rag_vec_index
WHERE embedding MATCH ?
  AND k = 20
ORDER BY distance;
```

Com vectors normalizados, `distance` correlaciona com `1 - cosine_similarity`.

### Manutenção

| Operação | Método |
|----------|--------|
| Insert | `upsert(chunkId, vector)` |
| Delete | `DELETE WHERE chunk_id = ?` |
| Rebuild | `REINDEX` após bulk import |
| Pack purge | `DELETE` por join com `pack_id` |

### Limites MVP

| Limite | Valor |
|--------|-------|
| Vectors por pack | 100 000 |
| Dimensões | 384 (fixo) |
| Tamanho índice | ~150 MB @ 100k vectors |

## hnswlib (Fallback)

### Visão Geral

**Hierarchical Navigable Small World** — grafo aproximado para k-NN rápido em memória.

Biblioteca C++ com bindings; persistência em ficheiro binário.

### Parâmetros HNSW

| Parâmetro | Valor MVP | Descrição |
|-----------|-----------|-----------|
| `M` | 16 | Conexões por nó |
| `efConstruction` | 200 | Qualidade na construção |
| `efSearch` | 50 | Recall vs. velocidade na query |
| `space` | `cosine` | Métrica de distância |

### Ficheiros

```
data/rag/
├── english.hnsw           # Índice binário
└── english.hnsw.meta.json # chunkId → label mapping
```

### Ciclo de Vida

```mermaid
flowchart TD
    A[App start] --> B{hnsw file exists?}
    B -->|Sim| C[Load into memory]
    B -->|Não| D[Build from rag_embeddings]
    D --> E[Save .hnsw]
    C --> F[Ready for search]
    E --> F
```

### Rebuild Triggers

- Import de pack novo.
- > 10% chunks alterados.
- Corrupção detectada (checksum fail).

### Trade-offs vs. sqlite-vec

| Aspeto | sqlite-vec | hnswlib |
|--------|------------|---------|
| Persistência | Integrada SQLite | Ficheiro separado |
| RAM | Menor | Índice inteiro em RAM |
| Setup | Extensão nativa | npm + native module |
| Exactness | Exact k-NN (brute) | Approximate |

## Interface VectorIndex

```typescript
interface VectorIndex {
  upsert(entry: VectorIndexEntry): Promise<void>;
  upsertBatch(entries: VectorIndexEntry[]): Promise<void>;
  remove(chunkId: string): Promise<void>;
  removeByPack(packId: string): Promise<void>;
  search(query: VectorSearchQuery): Promise<VectorSearchResult[]>;
  count(packId?: string): Promise<number>;
  rebuild(packId: string): Promise<RebuildStats>;
  getBackend(): 'sqlite-vec' | 'hnswlib';
}

interface VectorIndexEntry {
  chunkId: string;
  packId: string;
  vector: Float32Array;
}

interface VectorSearchQuery {
  vector: Float32Array;
  k: number;
  packId?: string;
  filterChunkIds?: string[];
}

interface VectorSearchResult {
  chunkId: string;
  score: number;           // cosine similarity ∈ [0, 1]
  distance: number;        // backend-specific
}

interface RebuildStats {
  vectorsIndexed: number;
  durationMs: number;
  backend: string;
}
```

## Filtragem na Busca

Vector search pura não filtra por metadata. Estratégia **post-filter**:

1. Buscar `k × oversample` candidatos (default oversample = 3).
2. Filtrar por `packId`, `conceptIds`, `documentIds`.
3. Se resultados < k, aumentar oversample ou relaxar filtros.

```typescript
const oversample = 3;
const raw = await index.search({ vector, k: k * oversample, packId });
const filtered = applyMetadataFilters(raw, filters).slice(0, k);
```

## Sincronização com SQLite

`rag_embeddings` é **source of truth** para vectors.

`rag_vec_index` é índice derivado — rebuild se dessincronizado:

```typescript
async function verifyIndexIntegrity(packId: string): Promise<boolean> {
  const sqlCount = await db.countEmbeddings(packId);
  const idxCount = await vectorIndex.count(packId);
  return sqlCount === idxCount;
}
```

Job diário ou pós-import.

## Performance

| Operação | sqlite-vec | hnswlib |
|----------|------------|---------|
| Search k=20, 10k vectors | < 30 ms | < 10 ms |
| Search k=20, 50k vectors | < 80 ms | < 25 ms |
| Upsert batch 1000 | < 500 ms | < 300 ms + save |
| Rebuild 10k | < 5 s | < 3 s |

Targets em dispositivo referência (Snapdragon 7xx / iPhone 12).

## Memória

| Componente | Estimativa |
|------------|------------|
| 10k vectors × 384 × 4 | ~15 MB |
| hnsw graph overhead | ~2× vector size |
| sqlite-vec | Principalmente em disco |

Unload hnsw index em memory warning; reload lazy na próxima query.

## Multi-Pack

Um índice por `packId` ou índice global com filtro?

**MVP:** índice global com coluna `pack_id` no metadata join.

Query sempre filtra `packId` activo — packs inactivos não participam.

## Purge e Tombstones

Chunks `tombstone`:

1. Remove de `rag_vec_index`.
2. Mantém em `rag_embeddings` até purge (audit).
3. Purge batch semanal.

## Erros

```typescript
type VectorIndexErrorCode =
  | 'BACKEND_UNAVAILABLE'
  | 'DIMENSION_MISMATCH'
  | 'INDEX_CORRUPT'
  | 'REBUILD_FAILED'
  | 'SEARCH_TIMEOUT';
```

## Configuração

```typescript
interface VectorIndexConfig {
  backend: 'auto' | 'sqlite-vec' | 'hnswlib';
  defaultSearchK: 20;
  oversampleFactor: 3;
  hnsw: { M: 16; efConstruction: 200; efSearch: 50 };
  searchTimeoutMs: 5000;
  rebuildOnImport: true;
}
```

## Diagrama de Dados

```mermaid
erDiagram
    rag_chunks ||--o| rag_embeddings : has
    rag_embeddings ||--o| rag_vec_index : indexed_in
    rag_chunks {
        string chunk_id PK
        string pack_id
        string content
    }
    rag_embeddings {
        string chunk_id PK
        blob vector
        string model_id
    }
    rag_vec_index {
        string chunk_id PK
        float embedding_384
    }
```

## Referências

- Embeddings: **04_Embeddings**
- Retrieval combina vector + BM25: **06_Retrieval**
- Schema SQLite global: Parte 8 **02_SQLite_Schema**
- API: **10_RAG_API** (`VectorIndexPort`)

---

*O vector index materializa a semântica em estrutura pesquisável — sqlite-vec para integração, hnswlib para velocidade quando necessário.*
