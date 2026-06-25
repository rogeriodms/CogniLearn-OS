# Parte 6 — Offline RAG

## Visão Geral

A **Parte 6** documenta o subsistema **RAG (Retrieval-Augmented Generation) offline** do CogniLearn OS: ingestão de documentos, chunking, embeddings locais, índice vectorial, retrieval híbrido, ranking e construção de contexto para os agentes Teacher e Examiner.

### Missão

Recuperar os **trechos mais relevantes** do conhecimento local antes de cada inferência LLM — garantindo respostas fundamentadas no curriculum do Knowledge Pack, sem dependência de rede após indexação.

### Princípios

| Princípio | Descrição |
|-----------|-----------|
| **100% offline** | Indexação e query no dispositivo |
| **Grounding pedagógico** | Chunks ligados a conceitos do grafo curricular |
| **Reprodutibilidade** | Mesmo query + mesmo índice → mesmos resultados |
| **Privacidade** | Documentos e embeddings nunca saem do telemóvel |
| **Eficiência mobile** | Modelo embedding compacto; índice SQLite-native |
| **Pre-compute quando possível** | Packs podem incluir embeddings pré-calculados |

### Stack

```
┌─────────────────────────────────────────────────────────────┐
│  RAG Engine (packages/rag-engine)                            │
├─────────────────────────────────────────────────────────────┤
│  RAG API · Ingestion Pipeline · Chunking Service             │
│  Embedding Service · Vector Index · Retrieval + Ranking      │
│  Context Builder                                             │
├─────────────────────────────────────────────────────────────┤
│  LLM Runtime — bge-small-en-v1.5 (EmbeddingPort)             │
│  SQLite + sqlite-vec (ou hnswlib fallback)                   │
│  content-engine — Knowledge Pack import                      │
└─────────────────────────────────────────────────────────────┘
```

### Pipeline Resumido

```mermaid
flowchart LR
    DOC[Documents] --> ING[Ingestion]
    ING --> CHK[Chunking]
    CHK --> EMB[Embeddings]
    EMB --> IDX[Vector Index]
    Q[Query] --> RET[Retrieval top-k]
    IDX --> RET
    RET --> RNK[Ranking BM25+cosine]
    RNK --> CTX[Context Builder]
    CTX --> LLM[LLM / Agents]
```

### Índice de Documentos

| # | Documento | Conteúdo |
|---|-----------|----------|
| 01 | [RAG Overview](./01_RAG_Overview.md) | Arquitectura, fluxos, consumidores |
| 02 | [Document Ingestion](./02_Document_Ingestion.md) | PDF, MD, TXT |
| 03 | [Chunking](./03_Chunking.md) | Estratégias semântica, fixa, recursiva |
| 04 | [Embeddings](./04_Embeddings.md) | bge-small-en-v1.5 |
| 05 | [Vector Index](./05_Vector_Index.md) | sqlite-vec, hnswlib |
| 06 | [Retrieval](./06_Retrieval.md) | Top-k, híbrido |
| 07 | [Ranking](./07_Ranking.md) | BM25 + cosine |
| 08 | [Knowledge Packs](./08_Knowledge_Packs.md) | manifest.json, versioning |
| 09 | [Context Builder](./09_Context_Builder.md) | Token budget, dedup |
| 10 | [RAG API](./10_RAG_API.md) | Interfaces TypeScript |

### Consumidores

| Consumidor | Uso do RAG |
|------------|------------|
| `teacher-engine` | Explicações na fase Lesson |
| `examiner-engine` | Ground truth para exercícios |
| `planner-engine` | Metadados de documentos (indirecto) |
| `memory-engine` | Embeddings de memórias semânticas |
| `learning-engine` | Orquestra `retrieve()` por fase |

### Modelo de Embedding (MVP)

| Propriedade | Valor |
|-------------|-------|
| Modelo | `bge-small-en-v1.5` |
| Dimensões | 384 |
| Runtime | `llm-runtime` / `EmbeddingPort.embed()` |
| Normalização | L2 normalize antes de indexar e query |
| Quantização | Float32 no MVP |

### Formatos de Documento Suportados

| Formato | MVP | Notas |
|---------|-----|-------|
| Markdown (`.md`) | Sim | Formato preferido para authoring |
| Plain text (`.txt`) | Sim | UTF-8 |
| PDF (`.pdf`) | Sim | Extração via parser local |
| HTML | Pós-MVP | Conversão para MD |
| DOCX | Pós-MVP | — |

### Persistência

| Artefacto | Localização |
|-----------|-------------|
| Documentos raw | Knowledge Pack `content/documents/` |
| Chunks | SQLite `rag_chunks` |
| Embeddings | SQLite `rag_embeddings` + sqlite-vec |
| Índice BM25 | SQLite FTS5 `rag_chunks_fts` |
| Manifest índice | `embeddings/index.json` no pack |

### Requisitos Funcionais (RF-004)

- Indexação automática na importação do pack
- Retrieval invocável por Teacher e Examiner
- Top-K default: 5 chunks (configurável)
- Context builder respeita limite de tokens do LLM
- Funciona offline após indexação

### Performance Targets (MVP)

| Operação | Target |
|----------|--------|
| Indexação pack English (~45 docs) | < 2 min |
| Query retrieval + ranking | < 150 ms |
| Embedding single query | < 50 ms |
| Context build | < 30 ms |

### Relação com Outras Partes

| Parte | Ligação |
|-------|---------|
| **Parte 2** | ADR-010 Knowledge Pack; container RAG Engine |
| **Parte 3** | Context management; inference pipeline |
| **Parte 5** | Lesson e Exercise usam RAG |
| **Parte 8** | Schema SQLite, Drizzle ORM |

### Convenções

- `chunkId`: UUID ou `{docId}#{sequence}`
- Scores normalizados 0–1 após ranking
- Token budget em tokens do modelo LLM (não caracteres)
- Hashes SHA-256 para integridade de packs

### Como Ler Esta Parte

1. **01_RAG_Overview** — mapa mental do pipeline.
2. **08_Knowledge_Packs** — formato de distribuição.
3. **10_RAG_API** — contratos ao implementar.
4. **09_Context_Builder** — integração com prompts.

---

*Parte 6 do CogniLearn OS — Offline RAG. Conhecimento local, recuperação precisa, zero cloud.*
