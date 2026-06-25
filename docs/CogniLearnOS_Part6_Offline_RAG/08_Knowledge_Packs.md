# Knowledge Packs

## Objetivo

Especificar o formato **Knowledge Pack** como unidade de distribuição de conteúdo educacional offline: `manifest.json`, versioning, estrutura do pack English MVP, validação e ciclo de vida.

## O Que é um Knowledge Pack?

Pacote autocontido e versionado que inclui:

- Curriculum (Knowledge Graph).
- Documentos pedagógicos (MD, PDF, TXT).
- Embeddings pré-computados (opcional).
- Assets multimédia (áudio, imagens).
- Metadados e checksums de integridade.

**Unidade de distribuição independente do código da app** — ADR-010.

## Estrutura de Directórios

```
english-pack-1.0.0/
├── manifest.json              # Metadados, versão, checksums
├── content/
│   ├── curriculum.json        # Knowledge Graph
│   ├── documents/
│   │   ├── doc-greetings-01.md
│   │   ├── doc-grammar-present.md
│   │   └── doc-vocab-travel.pdf
│   └── goals/                 # Opcional — templates de metas
│       └── a1-greetings.json
├── embeddings/
│   ├── index.json             # Mapeamento chunk → vector
│   └── vectors/
│       ├── chunk-0001.bin
│       └── chunk-0002.bin
└── assets/                    # Opcional
    ├── audio/
    │   └── greet-hello.mp3
    └── images/
        └── greetings-card.png
```

## manifest.json — Schema v1

```json
{
  "schemaVersion": 1,
  "packId": "english",
  "version": "1.0.0",
  "title": "English Fundamentals",
  "description": "A1–A2 English course for Portuguese speakers",
  "language": "en",
  "targetAudience": "pt-BR",
  "embeddingModel": "bge-small-en-v1.5",
  "embeddingDimensions": 384,
  "contentHash": "sha256:a1b2c3...",
  "embeddingsHash": "sha256:d4e5f6...",
  "curriculumHash": "sha256:789abc...",
  "conceptCount": 120,
  "documentCount": 45,
  "chunkCount": 380,
  "estimatedHours": 40,
  "minAppVersion": "1.0.0",
  "createdAt": "2025-01-15T00:00:00Z",
  "updatedAt": "2025-06-01T00:00:00Z",
  "author": "CogniLearn Content Team",
  "license": "CC-BY-SA-4.0",
  "tags": ["english", "a1", "a2", "esl"],
  "rankingProfile": "vocabulary_heavy",
  "chunkingDefaults": {
    "strategy": "semantic",
    "maxChunkTokens": 512,
    "overlapTokens": 64
  }
}
```

### Campos Obrigatórios

| Campo | Tipo | Descrição |
|-------|------|-----------|
| `schemaVersion` | integer | Versão do schema (1) |
| `packId` | string | Slug único estável |
| `version` | semver | Versão do conteúdo |
| `title` | string | Nome humano |
| `language` | string | ISO 639-1 do conteúdo |
| `embeddingModel` | string | Deve match runtime |
| `embeddingDimensions` | integer | 384 para MVP |
| `contentHash` | string | SHA-256 de content/ |
| `conceptCount` | integer | Nós no grafo |
| `documentCount` | integer | Ficheiros em documents/ |

### Campos Opcionais

| Campo | Descrição |
|-------|-----------|
| `embeddingsHash` | SHA-256 de embeddings/ |
| `curriculumHash` | SHA-256 de curriculum.json |
| `minAppVersion` | Versão mínima da app |
| `chunkingDefaults` | Override de chunking |
| `rankingProfile` | Perfil de ranking RAG |

## Versionamento

### Semver de Conteúdo

```
MAJOR.MINOR.PATCH

MAJOR — breaking: remoção de conceitos, reestruturação de grafo
MINOR — adição: novos conceitos, documentos
PATCH — correcções: typos, metadata, re-embed
```

### Compatibilidade

| Mudança | Migração aluno |
|---------|----------------|
| PATCH | Transparente |
| MINOR | Novos conceitos locked; mastery preservado |
| MAJOR | Pode resetar progresso parcial — aviso na UI |

### Coexistência

App pode ter múltiplos packs instalados:

```
packs/
├── english-1.0.0/
├── english-1.1.0/
└── math-0.9.0/
```

Um **pack activo** por domínio de estudo.

### Upgrade Path

```mermaid
flowchart TD
    A[Novo pack disponível] --> B{semver diff?}
    B -->|patch/minor| C[Download delta ou full]
    C --> D[Validate manifest]
    D --> E[Import incremental]
    E --> F[Migrate mastery IDs]
    B -->|major| G[UI confirmação]
    G --> D
```

## embeddings/index.json

```json
{
  "schemaVersion": 1,
  "model": "bge-small-en-v1.5",
  "dimensions": 384,
  "quantization": "float32",
  "byteOrder": "little-endian",
  "chunkCount": 380,
  "mappings": [
    {
      "chunkId": "doc-greetings-01#0000",
      "documentId": "doc-greetings-01",
      "sequence": 0,
      "vectorFile": "vectors/chunk-0001.bin",
      "contentHash": "sha256:chunkabc...",
      "tokenEstimate": 245
    }
  ]
}
```

### Formato .bin

- Float32 little-endian.
- Exactamente `384 × 4 = 1536` bytes por vector.
- L2-normalized.

## English Pack MVP — Estrutura Detalhada

### Domínios Curriculares

| Domínio | Conceitos | Nível |
|---------|-----------|-------|
| alphabet-basics | 8 | Pre-A1 |
| greetings | 12 | A1 |
| introductions | 10 | A1 |
| numbers-dates | 15 | A1 |
| present-simple | 20 | A1 |
| vocabulary-daily | 25 | A1–A2 |
| listening-basics | 15 | A1 |
| speaking-prompts | 15 | A1–A2 |

**Total:** ~120 conceitos.

### Documentos por Domínio

```
content/documents/
├── alphabet/
│   ├── doc-alphabet-01.md
│   └── doc-phonics-vowels.md
├── greetings/
│   ├── doc-greetings-01.md
│   └── doc-formal-informal.md
├── grammar/
│   ├── doc-present-simple-intro.md
│   └── doc-present-simple-questions.md
└── vocabulary/
    ├── doc-daily-routines.md
    └── doc-food-basics.pdf
```

### curriculum.json — Fragmento

```json
{
  "schemaVersion": 1,
  "packId": "english",
  "concepts": [
    {
      "id": "greet-hello",
      "title": "Saying Hello",
      "domain": "greetings",
      "level": "A1",
      "importance": 0.9,
      "estimatedMinutes": 15,
      "tags": ["speaking", "vocabulary"],
      "documentRefs": ["doc-greetings-01"],
      "unlockPolicy": { "type": "all_prerequisites", "minMastery": 70 }
    }
  ],
  "edges": [
    {
      "from": "alphabet-basics",
      "to": "greet-hello",
      "type": "requires"
    }
  ]
}
```

### Assets de Áudio

```
assets/audio/
├── greet-hello-informal.mp3
├── greet-hello-formal.mp3
└── listening-dialog-01.mp3
```

Referenciados em MD:

```markdown
![audio](asset://audio/greet-hello-informal.mp3)
```

## Validação na Importação

Pipeline do `content-engine`:

```mermaid
flowchart TD
    A[Receber pack] --> B[Parse manifest.json]
    B --> C{schemaVersion OK?}
    C -->|Não| X[Reject INCOMPATIBLE_SCHEMA]
    C -->|Sim| D[Verify checksums]
    D --> E{Hashes match?}
    E -->|Não| Y[Reject CHECKSUM_MISMATCH]
    E -->|Sim| F[Validate curriculum DAG]
    F --> G[Validate document refs]
    G --> H[Validate embedding model]
    H --> I[Atomic import + index]
    I --> J[Success]
```

### Checklist de Validação

| # | Regra |
|---|-------|
| 1 | `schemaVersion` suportado pela app |
| 2 | `contentHash` coincide |
| 3 | `embeddingModel` = runtime config |
| 4 | Sem ciclos em `curriculum.json` |
| 5 | Todos `documentRefs` existem |
| 6 | Embeddings: dimensões e count match |
| 7 | `minAppVersion` ≤ app version |
| 8 | Tamanho total < quota (500 MB MVP) |

### Import Atómico

1. Import para staging DB (`pack_import_staging`).
2. Validação completa.
3. Swap para produção em transacção.
4. Rollback em falha.

## Distribuição

| Canal | MVP |
|-------|-----|
| Bundled na app | English pack 1.0.0 |
| Download in-app | CDN / sideload |
| USB / ficheiro | `.cognipack` zip |

### Formato .cognipack

ZIP com extensão custom + assinatura opcional:

```
english-pack-1.0.0.cognipack  (zip)
```

## Tamanhos Estimados (English MVP)

| Componente | Tamanho |
|----------|---------|
| documents/ (MD+PDF) | ~8 MB |
| curriculum.json | ~200 KB |
| embeddings/ (380 × 1.5 KB) | ~570 KB |
| assets/audio/ | ~15 MB |
| **Total** | **~25 MB** |

## Relação com RAG

| Fase | Acção |
|------|-------|
| Import | Ingest documents → chunk → load/create embeddings |
| Runtime | Query filtra por `packId` |
| Update | Re-index incremental por `contentHash` diff |

## Relação com Learning Engine

- `curriculum.json` → Knowledge Graph (Parte 5).
- `goals/` → templates Goal Management.
- `assets/` → listening exercises.

## Authoring Tooling (Pós-MVP)

- CLI `cognipack build` — valida e gera checksums.
- CLI `cognipack embed` — pré-computa vectors.
- Preview local no dev-stack.

## Erros de Import

```typescript
type PackImportErrorCode =
  | 'INCOMPATIBLE_SCHEMA'
  | 'CHECKSUM_MISMATCH'
  | 'EMBEDDING_MODEL_MISMATCH'
  | 'CYCLE_IN_CURRICULUM'
  | 'MISSING_DOCUMENT'
  | 'PACK_TOO_LARGE'
  | 'APP_VERSION_TOO_OLD'
  | 'IMPORT_ATOMIC_FAILED';
```

## Referências

- ADR-010: Parte 2 **08_ADRs**
- Ingestão: **02_Document_Ingestion**
- Embeddings pré-computados: **04_Embeddings**
- Knowledge Graph: Parte 5 **03_Knowledge_Graph**
- API: **10_RAG_API** (`PackImportPort`)

---

*Knowledge Packs versionam o curriculum como artefacto independente — conteúdo, grafo e embeddings distribuíveis offline.*
