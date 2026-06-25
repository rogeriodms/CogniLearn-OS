# Document Ingestion

## Objetivo

Especificar o pipeline de **ingestão de documentos** no RAG Engine: formatos suportados (PDF, MD, TXT), parsing, normalização, metadata e integração com chunking.

## Papel no Pipeline

```
Ficheiro raw → Parser → DocumentModel → Chunking → Embeddings
```

A ingestão produz um **DocumentModel** normalizado independente do formato de origem.

## Formatos Suportados

| Extensão | MIME | Parser | MVP |
|----------|------|--------|-----|
| `.md` | text/markdown | `MarkdownParser` | Sim |
| `.txt` | text/plain | `PlainTextParser` | Sim |
| `.pdf` | application/pdf | `PdfParser` | Sim |

### Critérios de Aceitação por Formato

| Formato | Requisito |
|---------|-----------|
| MD | Frontmatter YAML opcional; headings preservados |
| TXT | UTF-8; detecção BOM |
| PDF | Texto seleccionável; OCR não no MVP |

## DocumentModel

```typescript
interface DocumentModel {
  documentId: string;
  packId: string;
  title: string;
  sourcePath: string;
  format: 'markdown' | 'plain' | 'pdf';
  language: string;                 // ISO 639-1
  content: string;                  // Texto normalizado
  structure: DocumentStructure;
  metadata: DocumentMetadata;
  contentHash: string;              // SHA-256 do conteúdo normalizado
  ingestedAt: Date;
}

interface DocumentStructure {
  sections: Section[];
  pageCount?: number;               // PDF
  wordCount: number;
}

interface Section {
  id: string;
  heading?: string;
  level?: number;                   // 1-6 para MD
  startOffset: number;
  endOffset: number;
  content: string;
}

interface DocumentMetadata {
  conceptIds: string[];
  domain?: string;
  level?: string;
  author?: string;
  tags?: string[];
  sourceUrl?: string;
  custom?: Record<string, unknown>;
}
```

## Fontes de Documentos

### Knowledge Pack (Primário)

```
pack/content/documents/
├── doc-greetings-01.md
├── doc-grammar-present.md
└── doc-vocab-travel.pdf
```

Metadata de `conceptIds` pode vir de:

1. Frontmatter YAML no MD.
2. `curriculum.json` → `documentRefs` inverso.
3. `manifest.json` → `documentIndex` (opcional).

### Documentos do Utilizador (Pós-MVP UI)

Namespace `user_docs` — isolado de packs oficiais.

## Pipeline de Ingestão

```mermaid
flowchart TD
    A[Ficheiro detectado] --> B{Formato?}
    B -->|MD| C[MarkdownParser]
    B -->|TXT| D[PlainTextParser]
    B -->|PDF| E[PdfParser]
    C --> F[Normalize]
    D --> F
    E --> F
    F --> G[Extract metadata]
    G --> H[Compute contentHash]
    H --> I{Hash changed?}
    I -->|Não| J[Skip re-index]
    I -->|Sim| K[Emit DocumentModel]
    K --> L[Chunking Service]
```

## MarkdownParser

### Funcionalidades

- Extrai YAML frontmatter entre `---` delimiters.
- Preserva hierarquia de headings (`#` a `######`).
- Remove blocos de código para indexação (opcional: indexar com tag `code`).
- Converte links para texto; preserva alt de imagens.
- Gera `Section[]` por heading.

### Frontmatter Exemplo

```yaml
---
documentId: doc-greetings-01
title: Greetings and Introductions
language: en
conceptIds:
  - greet-hello
  - greet-goodbye
domain: vocabulary
level: A1
tags:
  - greetings
  - speaking
---
```

### Regras

| Regra | Comportamento |
|-------|---------------|
| `documentId` ausente | Derivar do filename |
| Heading sem conteúdo | Ignorar secção vazia |
| HTML inline | Strip tags |

## PlainTextParser

- Assume um único `Section` sem heading.
- Quebra parágrafos por linha dupla (`\n\n`).
- Detecção de encoding: UTF-8 default; Latin-1 fallback com warning.

Metadata via ficheiro sidecar opcional: `doc-001.meta.json`

## PdfParser

### Abordagem MVP

1. Extração de texto com parser local (pdf.js ou native binding).
2. Heurística de headings: linhas curtas + bold + tamanho fonte (se metadata disponível).
3. Fallback: secções por página.

### Limitações MVP

| Limitação | Mitigação |
|-----------|-----------|
| PDF scan (imagem) | Rejeitar com erro `PDF_NEEDS_OCR` |
| Tabelas complexas | Texto linearizado; warning |
| Multi-coluna | Heurística de ordem de leitura |
| Tamanho > 50 MB | Rejeitar `DOCUMENT_TOO_LARGE` |

### PdfParseResult

```typescript
interface PdfParseResult {
  content: string;
  pageCount: number;
  sections: Section[];
  warnings: ParseWarning[];
}

type ParseWarning =
  | 'TABLE_DEGRADED'
  | 'MULTI_COLUMN_GUESS'
  | 'PARTIAL_EXTRACTION';
```

**Recomendação para autores:** preferir MD para conteúdo pedagógico; PDF para materiais legacy.

## Normalização de Texto

Aplicada a todos os formatos:

```
1. Unicode NFC
2. Normalizar line endings → \n
3. Collapse whitespace múltiplo (excepto \n\n parágrafos)
4. Trim linhas
5. Remover caracteres de controlo (exceto \n, \t)
6. Substituir soft hyphens
```

```typescript
function normalizeText(raw: string): string;
```

## Detecção de Idioma

1. Metadata explícita (frontmatter) — prioridade.
2. Heurística `franc` ou similar leve offline.
3. Default: `pack.language` do manifest.

Idioma afecta BM25 stemmer e stopwords.

## Validação na Importação

| Validação | Erro |
|-----------|------|
| Ficheiro legível | `PARSE_FAILED` |
| `content.length >= 50` | `DOCUMENT_TOO_SHORT` |
| `conceptIds` válidos no grafo | `UNKNOWN_CONCEPT_REF` |
| `documentId` único no pack | `DUPLICATE_DOCUMENT_ID` |
| Sem malware patterns | `CONTENT_REJECTED` |

## Incremental e Idempotência

```typescript
interface IngestDocumentRequest {
  packId: string;
  sourcePath: string;
  forceReindex?: boolean;
}

interface IngestDocumentResult {
  documentId: string;
  status: 'created' | 'updated' | 'skipped' | 'failed';
  contentHash: string;
  chunksCreated: number;
  chunksUpdated: number;
  chunksDeleted: number;
  warnings: ParseWarning[];
}
```

Se `contentHash` igual ao armazenado e `forceReindex=false` → `skipped`.

## Integração com content-engine

```mermaid
sequenceDiagram
    participant CE as Content Engine
    participant RG as RAG Ingestion
    participant FS as File System

    CE->>FS: extract pack
    CE->>RG: ingestPack(packPath)
    loop documents/*
        RG->>RG: parse + validate
        RG->>RG: chunk + embed
    end
    RG-->>CE: PackIndexResult
    CE->>CE: verify manifest checksums
```

## Armazenamento SQLite

```sql
CREATE TABLE rag_documents (
  document_id TEXT PRIMARY KEY,
  pack_id TEXT NOT NULL,
  title TEXT NOT NULL,
  format TEXT NOT NULL,
  language TEXT NOT NULL,
  content_hash TEXT NOT NULL,
  source_path TEXT NOT NULL,
  metadata TEXT,                    -- JSON
  word_count INTEGER,
  ingested_at INTEGER NOT NULL,
  status TEXT DEFAULT 'active'
);

CREATE INDEX idx_rag_docs_pack ON rag_documents(pack_id);
```

Conteúdo completo opcionalmente em `content/` table ou filesystem cache.

## Performance

| Operação | Target |
|----------|--------|
| Parse MD 50 KB | < 20 ms |
| Parse PDF 20 páginas | < 2 s |
| Batch ingest 45 docs | < 30 s (sem embed) |

Embedding dominado por **04_Embeddings** — não incluído aqui.

## Segurança

- Path traversal bloqueado na resolução de `sourcePath`.
- PDF parser com limite de páginas (500) e tempo (30s).
- Tamanho máximo configurável (`maxDocumentSizeMb: 50`).
- Conteúdo user-supplied sanitizado antes de persistir.

## Erros

```typescript
type IngestionErrorCode =
  | 'PARSE_FAILED'
  | 'PDF_NEEDS_OCR'
  | 'DOCUMENT_TOO_LARGE'
  | 'DOCUMENT_TOO_SHORT'
  | 'UNKNOWN_CONCEPT_REF'
  | 'DUPLICATE_DOCUMENT_ID'
  | 'UNSUPPORTED_FORMAT'
  | 'CONTENT_REJECTED';
```

## Boas Práticas para Autores de Conteúdo

1. Usar MD com frontmatter completo.
2. Um documento por unidade pedagógica (não enciclopédias).
3. Associar `conceptIds` explícitos.
4. Headings descritivos melhoram chunking semântico.
5. Evitar PDF para conteúdo novo.

## Referências

- Chunking: **03_Chunking**
- Knowledge Pack layout: **08_Knowledge_Packs**
- API: **10_RAG_API** (`IngestionPort`)

---

*A ingestão normaliza formatos heterogéneos num DocumentModel único — base consistente para chunking e retrieval.*
