# M10 — Knowledge Packs

> **Módulo:** `knowledge-packs/` + `core/content-engine/`  
> **Fase 2 · Engenharia implementável**  
> **Dependências:** M01 (Domain), M06 (Offline RAG), M05 (Learning Engine)  
> **Consumidores:** M08 (Multi-Agent), M09 (UI), M12 (DevOps), M14 (Product)

---

## 1. Objetivo e Escopo

O módulo **M10 Knowledge Packs** especifica o formato, validação, distribuição e ciclo de vida dos **pacotes de conteúdo educacional offline** do CogniLearn OS. Cada pack é uma unidade autocontida e versionada que combina curriculum (Knowledge Graph), documentos pedagógicos, embeddings pré-computados e assets multimédia — **independente do código da aplicação** (ADR-010).

### Dentro do escopo

| Capacidade | Documento |
|------------|-----------|
| Pack English MVP (~120 conceitos A1–A2) | [01_English.md](./01_English.md) |
| Pack AWS (certificação SAA-C03) | [02_AWS.md](./02_AWS.md) |
| Pack Node.js (fundamentos) | [03_Nodejs.md](./03_Nodejs.md) |
| Pack AI/ML (conceitos) | [04_AI.md](./04_AI.md) |
| Pack Software Architecture | [05_Architecture.md](./05_Architecture.md) |

### Fora do escopo

- Pipeline de ingestão detalhado → M06 Offline RAG
- Schema SQLite de persistência → M02 SQLite Design
- Marketplace e monetização → M14 Product
- CLI `cognipack build` (pós-MVP) → M12 DevOps

---

## 2. Contexto (Fase 1 → Fase 2)

A Fase 1 (`docs/CogniLearnOS_Part6_Offline_RAG/08_Knowledge_Packs.md`) definiu o formato base: `manifest.json`, estrutura de directórios, validação na importação e relação com RAG. A Fase 2 expande para **specs implementáveis por domínio**, com grafos completos, chunks de exemplo, tabelas de progressão de dificuldade e critérios de aceite por pack.

| Fase 1 | Fase 2 | Evolução |
|--------|--------|----------|
| `08_Knowledge_Packs.md` | `00_README.md` + 5 packs | Índice modular, contratos TS |
| English MVP (resumo) | `01_English.md` | 120 conceitos catalogados, grafo completo |
| — | `02_AWS.md` | Pack certificação SAA-C03 |
| — | `03_Nodejs.md` | Pack programação Node.js |
| — | `04_AI.md` | Pack AI/ML conceitual |
| — | `05_Architecture.md` | Pack arquitectura de software |
| Knowledge Graph (Part 5) | Todos os packs | `curriculum.json` alinhado a `ConceptNode` |

---

## 3. Arquitectura do Módulo

```mermaid
flowchart TB
    subgraph Authoring["Authoring (pós-MVP)"]
        CLI[cognipack CLI]
        ED[Content Editor]
    end

    subgraph PackArtifact["Knowledge Pack (.cognipack)"]
        MAN[manifest.json]
        CUR[curriculum.json]
        DOC[documents/]
        EMB[embeddings/]
        AST[assets/]
    end

    subgraph Core["core/content-engine"]
        IMP[PackImporter]
        VAL[PackValidator]
        IDX[IndexBuilder]
    end

    subgraph Runtime["Runtime Consumers"]
        RAG[RAG Engine M06]
        LE[Learning Engine M05]
        UI[UI M09]
    end

    CLI --> PackArtifact
    ED --> PackArtifact
    PackArtifact --> IMP
    IMP --> VAL
    VAL --> IDX
    IDX --> RAG
    CUR --> LE
    CUR --> UI
```

---

## 4. Catálogo de Packs (Fase 2)

| packId | Versão alvo | Conceitos | Nível | Produto |
|--------|---------------|-----------|-------|---------|
| `english` | 1.0.0 | ~120 | CEFR A1–A2 | App CogniLearn (MVP) |
| `aws-saa` | 0.9.0 | ~85 | Associate | App certificação AWS |
| `nodejs-fundamentals` | 0.8.0 | ~70 | Iniciante–Intermédio | Framework / futuro app |
| `ai-ml-concepts` | 0.7.0 | ~60 | Introductório | Framework / futuro app |
| `software-architecture` | 0.7.0 | ~55 | Intermédio | Framework / futuro app |

### Prioridade de implementação

```mermaid
gantt
    title Roadmap Knowledge Packs
    dateFormat YYYY-MM
    section MVP
    english 1.0.0 bundled     :done, en1, 2025-01, 2025-06
    english 1.1.0 delta       :active, en2, 2025-06, 2025-09
    section Pós-MVP
    aws-saa 0.9.0             :aws1, 2025-09, 2026-01
    nodejs-fundamentals       :node1, 2026-01, 2026-04
    ai-ml-concepts            :ai1, 2026-04, 2026-07
    software-architecture     :arch1, 2026-07, 2026-10
```

---

## 5. Estrutura de Directórios (Padrão)

Todos os packs seguem a mesma árvore definida na Fase 1:

```
{packId}-pack-{version}/
├── manifest.json              # Metadados, versão, checksums
├── content/
│   ├── curriculum.json        # Knowledge Graph (DAG)
│   ├── documents/
│   │   ├── doc-{domain}-{nn}.md
│   │   └── doc-{topic}.pdf
│   └── goals/                 # Opcional — templates de metas
│       └── {goal-template}.json
├── embeddings/
│   ├── index.json             # Mapeamento chunk → vector
│   └── vectors/
│       ├── chunk-0001.bin
│       └── chunk-NNNN.bin
└── assets/                    # Opcional
    ├── audio/
    └── images/
```

### Convenções de nomenclatura

| Artefacto | Padrão | Exemplo |
|-----------|--------|---------|
| Slug do pack | kebab-case, estável | `english`, `aws-saa` |
| ID de documento | `doc-{domain}-{seq}` | `doc-greetings-01` |
| ID de conceito | kebab-case descritivo | `greet-hello`, `s3-bucket-basics` |
| ID de chunk | `{documentId}#{sequence}` | `doc-greetings-01#0002` |
| Ficheiro vector | `chunk-{NNNN}.bin` | `chunk-0042.bin` (zero-padded 4 dígitos) |

---

## 6. manifest.json — Schema v1 (Comum)

Schema partilhado por todos os packs. Campos específicos por domínio vão em `metadata` ou `tags`.

```json
{
  "schemaVersion": 1,
  "packId": "english",
  "version": "1.0.0",
  "title": "English Fundamentals",
  "description": "Curso de inglês A1–A2 para falantes de português",
  "language": "en",
  "targetAudience": "pt-BR",
  "embeddingModel": "bge-small-en-v1.5",
  "embeddingDimensions": 384,
  "contentHash": "sha256:a1b2c3d4e5f6...",
  "embeddingsHash": "sha256:d4e5f6a7b8c9...",
  "curriculumHash": "sha256:789abc012def...",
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
  },
  "metadata": {
    "cefrRange": ["A1", "A2"],
    "primarySkill": "language"
  }
}
```

### Campos obrigatórios

| Campo | Tipo | Descrição |
|-------|------|-----------|
| `schemaVersion` | integer | Versão do schema (1) |
| `packId` | string | Slug único estável no ecossistema |
| `version` | semver | Versão semver do conteúdo |
| `title` | string | Nome legível para UI |
| `language` | string | ISO 639-1 do conteúdo principal |
| `embeddingModel` | string | Deve coincidir com runtime (M06) |
| `embeddingDimensions` | integer | 384 no MVP |
| `contentHash` | string | SHA-256 recursivo de `content/` |
| `conceptCount` | integer | Nós em `curriculum.json` |
| `documentCount` | integer | Ficheiros em `content/documents/` |

### Campos opcionais

| Campo | Descrição |
|-------|-----------|
| `embeddingsHash` | SHA-256 de `embeddings/`; omitido se embeddings gerados on-device |
| `curriculumHash` | SHA-256 isolado de `curriculum.json` |
| `targetAudience` | Locale do aluno (ex: `pt-BR`) |
| `minAppVersion` | Versão mínima da app para importar |
| `chunkingDefaults` | Override de estratégia de chunking |
| `rankingProfile` | Perfil de re-ranking RAG (M06) |
| `metadata` | Extensões por domínio (CEFR, exam code, etc.) |

### Contrato TypeScript

```typescript
interface KnowledgePackManifest {
  schemaVersion: 1;
  packId: string;
  version: string;
  title: string;
  description?: string;
  language: string;
  targetAudience?: string;
  embeddingModel: string;
  embeddingDimensions: number;
  contentHash: string;
  embeddingsHash?: string;
  curriculumHash?: string;
  conceptCount: number;
  documentCount: number;
  chunkCount?: number;
  estimatedHours?: number;
  minAppVersion?: string;
  createdAt?: string;
  updatedAt?: string;
  author?: string;
  license?: string;
  tags?: string[];
  rankingProfile?: RankingProfile;
  chunkingDefaults?: ChunkingDefaults;
  metadata?: Record<string, unknown>;
}

type RankingProfile =
  | 'vocabulary_heavy'
  | 'conceptual_dense'
  | 'exam_focused'
  | 'code_heavy'
  | 'balanced';

interface ChunkingDefaults {
  strategy: 'semantic' | 'fixed' | 'heading';
  maxChunkTokens: number;
  overlapTokens: number;
}
```

---

## 7. curriculum.json — Schema Comum

Alinhado a `docs/CogniLearnOS_Part5_Learning_Engine/03_Knowledge_Graph.md`.

```typescript
interface CurriculumGraph {
  schemaVersion: 1;
  packId: string;
  concepts: ConceptNode[];
  edges: ConceptEdge[];
}

interface ConceptNode {
  id: string;
  title: string;
  description?: string;
  domain: string;
  level: string;
  importance: number;
  estimatedMinutes: number;
  tags: string[];
  documentRefs: string[];
  exerciseTemplates?: string[];
  unlockPolicy: UnlockPolicy;
  difficultyBase?: number;
  metadata?: Record<string, unknown>;
}

type UnlockPolicy =
  | { type: 'root' }
  | { type: 'all_prerequisites'; minMastery: number }
  | { type: 'any_prerequisite'; minMastery: number }
  | { type: 'manual'; reason: string };

interface ConceptEdge {
  from: string;
  to: string;
  type: 'requires' | 'recommends' | 'extends' | 'contrasts';
  weight?: number;
  metadata?: { rationale?: string; optional?: boolean };
}
```

---

## 8. Formato de Chunks (RAG)

Cada chunk referenciado em `embeddings/index.json` possui metadados pedagógicos para filtragem e ranking.

### Schema de chunk (metadados)

```typescript
interface ChunkMetadata {
  chunkId: string;
  documentId: string;
  packId: string;
  sequence: number;
  conceptIds: string[];
  domain: string;
  level: string;
  difficulty: number;
  contentType: 'explanation' | 'example' | 'exercise' | 'reference' | 'summary';
  language: string;
  tokenEstimate: number;
  contentHash: string;
}
```

### Exemplo de registo em index.json

```json
{
  "chunkId": "doc-greetings-01#0001",
  "documentId": "doc-greetings-01",
  "sequence": 1,
  "vectorFile": "vectors/chunk-0002.bin",
  "contentHash": "sha256:abc123...",
  "tokenEstimate": 312,
  "metadata": {
    "conceptIds": ["greet-hello", "greet-goodbye"],
    "domain": "greetings",
    "level": "A1",
    "difficulty": 0.25,
    "contentType": "explanation"
  }
}
```

### Formato .bin (vectors)

- Float32 little-endian.
- Exactamente `384 × 4 = 1536` bytes por vector.
- L2-normalized antes de persistir.

---

## 9. Progressão de Dificuldade (Modelo Comum)

Todos os packs usam escala **0.0–1.0** para `difficultyBase` (conceito) e `difficulty` (chunk). O Learning Engine (M05) combina com mastery do aluno.

### Fórmula de dificuldade efectiva

```
effectiveDifficulty(concept, student) =
  concept.difficultyBase
  × (1 + 0.3 × (1 - mastery(concept) / 100))
  × domainMultiplier(concept.domain)
```

### Tabela de níveis por tipo de pack

| Pack | Escala `level` | difficultyBase típico |
|------|----------------|----------------------|
| english | CEFR A1, A2, B1 | 0.15 – 0.55 |
| aws-saa | Foundational, Associate, Deep | 0.30 – 0.85 |
| nodejs-fundamentals | L1–L5 | 0.20 – 0.70 |
| ai-ml-concepts | Intro, Applied, Advanced | 0.25 – 0.80 |
| software-architecture | Foundational, Intermediate, Advanced | 0.30 – 0.75 |

### Perfis rankingProfile por pack

| packId | rankingProfile | Justificação |
|--------|----------------|--------------|
| english | `vocabulary_heavy` | Prioriza chunks com vocabulário e exemplos |
| aws-saa | `exam_focused` | Prioriza cenários e best practices examináveis |
| nodejs-fundamentals | `code_heavy` | Prioriza snippets e padrões de código |
| ai-ml-concepts | `conceptual_dense` | Prioriza definições e relações conceptuais |
| software-architecture | `balanced` | Mix explicação + diagramas + trade-offs |

---

## 10. Validação na Importação

Pipeline do `content-engine` (idêntico à Fase 1, com extensões Fase 2):

```mermaid
flowchart TD
    A[Receber .cognipack] --> B[Parse manifest.json]
    B --> C{schemaVersion OK?}
    C -->|Não| X[INCOMPATIBLE_SCHEMA]
    C -->|Sim| D[Verify checksums]
    D --> E{Hashes match?}
    E -->|Não| Y[CHECKSUM_MISMATCH]
    E -->|Sim| F[Validate curriculum DAG]
    F --> G{Ciclos?}
    G -->|Sim| Z[CYCLE_IN_CURRICULUM]
    G -->|Não| H[Validate document refs]
    H --> I[Validate embedding model]
    I --> J{Embeddings presentes?}
    J -->|Sim| K[Validate dimensions + count]
    J -->|Não| L[Marcar embed-on-import]
    K --> M[Staging DB]
    L --> M
    M --> N[Validação completa]
    N --> O[Swap atómico produção]
    O --> P[SUCCESS]
```

### Checklist de validação

| # | Regra | Erro |
|---|-------|------|
| 1 | `schemaVersion` suportado | `INCOMPATIBLE_SCHEMA` |
| 2 | `contentHash` coincide | `CHECKSUM_MISMATCH` |
| 3 | `embeddingModel` = runtime config | `EMBEDDING_MODEL_MISMATCH` |
| 4 | Grafo acíclico (DAG) | `CYCLE_IN_CURRICULUM` |
| 5 | Todos `documentRefs` existem | `MISSING_DOCUMENT` |
| 6 | Embeddings: dimensões e count | `EMBEDDING_DIMENSION_MISMATCH` |
| 7 | `minAppVersion` ≤ app version | `APP_VERSION_TOO_OLD` |
| 8 | Tamanho total < quota (500 MB MVP) | `PACK_TOO_LARGE` |
| 9 | `conceptCount` = len(concepts) | `MANIFEST_COUNT_MISMATCH` |
| 10 | IDs de conceito únicos | `DUPLICATE_CONCEPT_ID` |

### Import atómico

1. Import para staging DB (`pack_import_staging`).
2. Validação completa (checklist acima).
3. Swap para produção em transacção SQLite.
4. Rollback automático em falha (`IMPORT_ATOMIC_FAILED`).

---

## 11. Versionamento e Upgrade

### Semver de conteúdo

```
MAJOR.MINOR.PATCH

MAJOR — breaking: remoção de conceitos, reestruturação de grafo
MINOR — adição: novos conceitos, documentos
PATCH — correcções: typos, metadata, re-embed
```

### Compatibilidade de mastery

| Mudança | Comportamento aluno |
|---------|---------------------|
| PATCH | Transparente; mastery preservado |
| MINOR | Novos conceitos locked; mastery existente preservado |
| MAJOR | Pode resetar progresso parcial — confirmação na UI |

### Coexistência multi-pack

```
packs/
├── english-1.0.0/
├── english-1.1.0/
├── aws-saa-0.9.0/
└── nodejs-fundamentals-0.8.0/
```

Regra: **um pack activo por domínio de estudo** (`StudyDomain`). O aluno pode ter vários domínios activos (ex: inglês + AWS).

```mermaid
flowchart LR
    subgraph Student
        SD1[StudyDomain: language]
        SD2[StudyDomain: certification]
    end
    SD1 --> EP[english-1.0.0]
    SD2 --> AP[aws-saa-0.9.0]
```

---

## 12. Distribuição

| Canal | MVP | Fase 2 |
|-------|-----|--------|
| Bundled na app | english 1.0.0 | Sim |
| Download in-app | CDN | aws-saa 0.9.0+ |
| USB / sideload | `.cognipack` zip | Todos |
| Marketplace | — | M14 Product |

### Formato .cognipack

ZIP com extensão custom; assinatura Ed25519 opcional (M13):

```
english-pack-1.0.0.cognipack   → application/zip
```

Header interno opcional:

```json
{
  "format": "cognipack",
  "formatVersion": 1,
  "signature": "ed25519:..."
}
```

---

## 13. Relação com Outros Módulos

```mermaid
flowchart LR
    M10[M10 Knowledge Packs]
    M05[M05 Learning Engine]
    M06[M06 Offline RAG]
    M02[M02 SQLite]
    M08[M08 Multi-Agent]
    M09[M09 UI]

    M10 -->|curriculum.json| M05
    M10 -->|documents + embeddings| M06
    M10 -->|pack_import_*| M02
    M06 -->|context chunks| M08
    M05 -->|unlocked concepts| M09
    M10 -->|pack catalog| M09
```

| Módulo | Integração |
|--------|------------|
| M05 | `CurriculumPort` lê grafo; unlock + mastery |
| M06 | Query RAG filtra por `packId`; chunk metadata |
| M02 | Tabelas `knowledge_pack`, `concept`, `concept_edge`, `chunk` |
| M08 | Tutor/Examiner recebem contexto do pack activo |
| M09 | UI de catálogo, download, progresso por domínio |
| M12 | CI gera `.cognipack`, checksums, release notes |
| M14 | Marketplace lista packs, pricing, reviews |

---

## 14. Tamanhos Estimados

| Pack | documents | chunks | embeddings | assets | Total |
|------|-----------|--------|------------|--------|-------|
| english 1.0.0 | ~8 MB | 380 | ~570 KB | ~15 MB audio | ~25 MB |
| aws-saa 0.9.0 | ~12 MB | 420 | ~630 KB | ~5 MB diagrams | ~18 MB |
| nodejs-fundamentals | ~6 MB | 280 | ~420 KB | ~2 MB | ~9 MB |
| ai-ml-concepts | ~10 MB | 350 | ~525 KB | ~8 MB | ~19 MB |
| software-architecture | ~9 MB | 320 | ~480 KB | ~6 MB | ~16 MB |

Quota MVP por dispositivo: **500 MB** total instalado.

---

## 15. Erros de Import

```typescript
type PackImportErrorCode =
  | 'INCOMPATIBLE_SCHEMA'
  | 'CHECKSUM_MISMATCH'
  | 'EMBEDDING_MODEL_MISMATCH'
  | 'EMBEDDING_DIMENSION_MISMATCH'
  | 'CYCLE_IN_CURRICULUM'
  | 'MISSING_DOCUMENT'
  | 'DUPLICATE_CONCEPT_ID'
  | 'MANIFEST_COUNT_MISMATCH'
  | 'PACK_TOO_LARGE'
  | 'APP_VERSION_TOO_OLD'
  | 'IMPORT_ATOMIC_FAILED'
  | 'INVALID_MANIFEST_JSON'
  | 'UNSUPPORTED_PACK_ID';
```

---

## 16. Invariantes de Domínio

| ID | Invariante |
|----|------------|
| INV-M10-01 | Todo pack possui exactamente um `manifest.json` na raiz |
| INV-M10-02 | `packId` no manifest = `packId` em `curriculum.json` |
| INV-M10-03 | Grafo curricular é DAG (sem ciclos em arestas `requires`) |
| INV-M10-04 | Todo `documentRef` em conceito aponta para ficheiro existente |
| INV-M10-05 | `conceptCount` no manifest = número de nós em `curriculum.json` |
| INV-M10-06 | Embeddings usam modelo e dimensões declarados no manifest |
| INV-M10-07 | IDs de conceito são únicos dentro do pack |
| INV-M10-08 | Pelo menos um nó com `unlockPolicy.type = 'root'` ou grau entrada zero |
| INV-M10-09 | `difficultyBase` ∈ [0.0, 1.0] quando presente |
| INV-M10-10 | Chunks referenciam `conceptIds` válidos no grafo |

---

## 17. Critérios de Aceite (Módulo)

| ID | Critério |
|----|----------|
| AC-M10-00-01 | README lista os 5 packs com links e metadados |
| AC-M10-00-02 | Schema `manifest.json` v1 documentado com contrato TS |
| AC-M10-00-03 | Schema `curriculum.json` alinhado a Part 5 Knowledge Graph |
| AC-M10-00-04 | Pipeline de validação com 10 regras e códigos de erro |
| AC-M10-00-05 | Cada pack doc (01–05) inclui manifest, grafo, chunks, tabelas dificuldade |
| AC-M10-00-06 | English pack documenta ≥120 conceitos A1–A2 |
| AC-M10-00-07 | AWS pack alinha domínios ao exam guide SAA-C03 |
| AC-M10-00-08 | Todos os packs definem `rankingProfile` adequado |
| AC-M10-00-09 | Formato chunk metadata interoperável com M06 |
| AC-M10-00-10 | Quotas e tamanhos estimados por pack documentados |

---

## 18. Guia por Papel

| Papel | Documentos prioritários |
|-------|-------------------------|
| **Content Author** | 01_English → pack do domínio |
| **Backend Engineer** | 00_README (validação) → M06 |
| **AI Engineer** | Chunks + embeddings → M06 |
| **Mobile Developer** | Catálogo UI → 00_README §12 |
| **Product** | Catálogo §4 → M14 |
| **Cursor Agent** | 00_README → pack alvo do sprint |

---

## 19. Ordem de Leitura

```mermaid
graph TD
    R[00_README] --> E[01_English]
    R --> A[02_AWS]
    R --> N[03_Nodejs]
    R --> I[04_AI]
    R --> S[05_Architecture]
    E --> M06[M06 Offline RAG]
    A --> M06
    R --> M05[M05 Learning Engine]
```

---

## 20. Referências Cruzadas

| Documento | Caminho |
|-----------|---------|
| Knowledge Packs (Fase 1) | `docs/CogniLearnOS_Part6_Offline_RAG/08_Knowledge_Packs.md` |
| Knowledge Graph | `docs/CogniLearnOS_Part5_Learning_Engine/03_Knowledge_Graph.md` |
| Document Ingestion | `docs/CogniLearnOS_Part6_Offline_RAG/02_Document_Ingestion.md` |
| Embeddings | `docs/CogniLearnOS_Part6_Offline_RAG/04_Embeddings.md` |
| ADR-010 | `docs/CogniLearnOS_Part2_Architecture/08_ADRs.md` |
| M05 Learning Engine | `docs/phase2/M05_Learning_Engine/00_README.md` |
| M06 Offline RAG | `docs/phase2/M06_Offline_RAG/00_README.md` |
| Framework Architecture | `docs/phase2/00_Framework_Architecture.md` |

---

*Knowledge Packs versionam o curriculum como artefacto independente — conteúdo, grafo e embeddings distribuíveis offline.*
