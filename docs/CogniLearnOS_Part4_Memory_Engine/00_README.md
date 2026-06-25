# Parte 4 — Memory Engine

## Visão Geral

A **Parte 4** define o subsistema de memória do CogniLearn OS: persistência de longo prazo do conhecimento do aluno, **Digital Twin**, consolidação, revisão espaçada (SM-2) e API TypeScript com armazenamento em **SQLite**.

### Princípios

| Princípio | Descrição |
|-----------|-----------|
| **Memória como ativo pedagógico** | Não é log — é conhecimento estruturado que personaliza aprendizagem |
| **Tipagem forte** | Quatro tipos de memória com schemas distintos |
| **Offline-first** | Tudo em SQLite local; embeddings via bge-small-en-v1.5 |
| **Consolidação contínua** | Memórias brutas são fundidas, deduplicadas e envelhecidas |
| **Revisão espaçada** | SM-2 integrado com fila de reviews |
| **Digital Twin vivo** | Representação unificada atualizada a cada sessão |

### Stack

```
┌─────────────────────────────────────────────────────────┐
│  Memory Engine                                          │
├─────────────────────────────────────────────────────────┤
│  Memory API (TypeScript interfaces)                     │
│  Memory Service + Consolidation Pipeline                │
│  Digital Twin Service                                   │
│  Review Service (SM-2)                                  │
│  Embedding Service (bge-small-en-v1.5)                  │
├─────────────────────────────────────────────────────────┤
│  SQLite + Drizzle ORM (Parte 8)                         │
│  Tabelas: memories, digital_twins, reviews, ...         │
└─────────────────────────────────────────────────────────┘
```

### Índice de Documentos

| # | Documento | Conteúdo |
|---|-----------|----------|
| 01 | [Memory Overview](./01_Memory_Overview.md) | Arquitetura, fluxos, tipos |
| 02 | [Episodic Memory](./02_Episodic_Memory.md) | Eventos e sessões |
| 03 | [Semantic Memory](./03_Semantic_Memory.md) | Factos e conceitos |
| 04 | [Procedural Memory](./04_Procedural_Memory.md) | Hábitos e estratégias |
| 05 | [Error Memory](./05_Error_Memory.md) | Erros e misconceptions |
| 06 | [Digital Twin](./06_Digital_Twin.md) | Modelo completo todas dimensões |
| 07 | [Memory Consolidation](./07_Memory_Consolidation.md) | Pipeline de consolidação |
| 08 | [Review Strategy](./08_Review_Strategy.md) | SM-2 e repetição espaçada |
| 09 | [Local Storage Model](./09_Local_Storage_Model.md) | SQLite, tabelas, índices |
| 10 | [Memory API](./10_Memory_API.md) | Interfaces TypeScript completas |

### Tipos de Memória

```
                    ┌─────────────────┐
                    │  Memory Engine  │
                    └────────┬────────┘
         ┌──────────┬────────┼────────┬──────────┐
         ▼          ▼        ▼        ▼          │
   Episodic    Semantic  Procedural  Error      │
   (eventos)   (factos)  (hábitos)  (erros)     │
         │          │        │        │          │
         └──────────┴────────┴────────┴──────────┘
                              │
                    ┌─────────▼─────────┐
                    │   Digital Twin    │
                    └───────────────────┘
```

### Fluxo de Dados

```mermaid
flowchart LR
    subgraph Sources
        RE[Reflection Engine]
        MA[Memory Agent]
        SE[Session Events]
        EX[Exercise Results]
    end

    subgraph MemoryEngine
        IN[Ingest]
        CO[Consolidate]
        EM[Embed]
        ST[Store SQLite]
        DT[Update Twin]
    end

    subgraph Consumers
        PL[Planner]
        TE[Teacher]
        AN[Analytics]
    end

    RE --> MA
    MA --> IN
    SE --> IN
    EX --> IN
    IN --> CO
    CO --> EM
    EM --> ST
    ST --> DT
    ST --> PL
    ST --> TE
    DT --> PL
    DT --> AN
```

### Relação com Outras Partes

| Parte | Interação |
|-------|-----------|
| Part 3 (Local AI) | Memory Agent extrai memórias; agentes consomem contexto |
| Part 5 (Learning) | Sessões geram episódios; consome review queue |
| Part 6 (RAG) | Memória semântica complementa Knowledge Packs |
| Part 8 (Data Layer) | Drizzle schema, migrations, repositories |
| Part 9 (Analytics) | Agregados derivados do Twin e memórias |

### Convenções

- IDs: UUID v4
- Timestamps: ISO 8601 UTC em SQLite (`TEXT` ou `INTEGER` unix ms)
- Embeddings: `Float32Array` serializado como BLOB (384 dims)
- Importance / confidence: `REAL` 0.0–1.0
- `learnerId`: FK para tabela `learners`

### Glossário

| Termo | Definição |
|-------|-----------|
| **Consolidação** | Processo de fundir, deduplicar e atualizar memórias |
| **Digital Twin** | Snapshot computacional multidimensional do aluno |
| **SM-2** | Algoritmo SuperMemo-2 para intervalos de revisão |
| **Decay** | Redução de importance/recency ao longo do tempo |
| **Embedding** | Vetor 384-dim para busca semântica |

### Estado MVP

| Componente | Status |
|------------|--------|
| Schemas dos 4 tipos | Especificado |
| Digital Twin model | Especificado |
| SQLite tables | Especificado |
| Memory API interfaces | Especificado |
| SM-2 review queue | Especificado |
| Consolidation pipeline | Especificado |
| Implementação código | Planeado |

### Leitura Recomendada

1. Parte 3 — `11_Reflection_Engine.md` (fonte principal de memórias)
2. Parte 5 — `09_Session_Flow.md`
3. Parte 8 — `02_SQLite_Schema.md`
