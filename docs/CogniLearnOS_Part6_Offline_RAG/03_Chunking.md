# Chunking

## Objetivo

Documentar as **estratégias de chunking** do RAG Engine: divisão de documentos em unidades recuperáveis, parâmetros, metadata e impacto na qualidade do retrieval.

## Por Que Chunking?

LLMs têm contexto limitado; índices vectoriais funcionam melhor com **passagens focadas**. Chunks demasiado grandes diluem embeddings; demasiado pequenos perdem contexto.

**Objectivo CogniLearn:** chunks alinhados a **unidades pedagógicas** — parágrafo, secção ou conceito.

## Modelo de Chunk

```typescript
interface Chunk {
  chunkId: string;
  documentId: string;
  packId: string;
  sequence: number;                 // Ordem no documento
  content: string;
  tokenEstimate: number;
  startOffset: number;
  endOffset: number;
  conceptIds: string[];
  metadata: ChunkMetadata;
  status: 'active' | 'tombstone';
  createdAt: Date;
}

interface ChunkMetadata {
  sectionHeading?: string;
  sectionLevel?: number;
  pageNumber?: number;
  language: string;
  importance: number;               // 0.0 – 1.0
  chunkStrategy: ChunkStrategy;
  overlapTokens?: number;
  parentChunkId?: string;           // Para hierarchical chunking
}
```

## Estratégias Suportadas

| Estratégia | ID | Quando usar |
|------------|-----|-------------|
| Semântica | `semantic` | **Default** — MD com headings, conteúdo pedagógico |
| Fixa | `fixed` | TXT sem estrutura; material uniforme |
| Recursiva | `recursive` | Documentos longos; PDFs; fallback |

Configuração global e override por documento via metadata.

## Estratégia Semântica (Default)

### Princípio

Divide por **estrutura do documento** — secções do `DocumentModel.sections[]`.

### Algoritmo

```
para cada section em document.structure.sections:
    se section.tokens <= maxChunkTokens:
        emitir chunk único
    senão:
        subdividir por parágrafos
        se parágrafo ainda grande:
            aplicar recursive split em sentenças
```

### Parâmetros Default

| Parâmetro | Valor |
|-----------|-------|
| `maxChunkTokens` | 512 |
| `minChunkTokens` | 64 |
| `overlapTokens` | 64 |
| `respectSentenceBoundary` | true |

### Overlap

Últimas `overlapTokens` do chunk N são repetidas no início do chunk N+1 — melhora retrieval de frases na fronteira.

```
Chunk 1: [...........|overlap]
Chunk 2:         [overlap|...........]
```

### Herança de Metadata

- `conceptIds` do documento propagam a todos os chunks.
- `sectionHeading` do chunk = heading da secção fonte.
- `importance` = `document.importance` × factor de posição (intro/conclusão +0.1).

## Estratégia Fixa

### Princípio

Janelas de tamanho constante em tokens — ignorando estrutura semântica.

### Algoritmo

```
text = document.content normalizado
pos = 0
sequence = 0
enquanto pos < len(text):
    chunk = text[pos : pos + maxChunkTokens]
    emitir chunk com overlap
    pos += maxChunkTokens - overlapTokens
    sequence++
```

### Parâmetros Default

| Parâmetro | Valor |
|-----------|-------|
| `maxChunkTokens` | 384 |
| `overlapTokens` | 48 |

### Quando Usar

- Ficheiros `.txt` sem headings.
- Material de referência denso (glossários).
- Debugging e comparação A/B com semântica.

### Limitação

Pode partir frases e exemplos ao meio — ranking BM25 compensa parcialmente.

## Estratégia Recursiva

### Princípio

Hierarquia de separadores — tenta dividir pelo separador mais semântico primeiro.

### Separadores (ordem)

```typescript
const RECURSIVE_SEPARATORS = [
  '\n\n\n',      // Secções maiores
  '\n\n',        // Parágrafos
  '\n',          // Linhas
  '. ',          // Sentenças
  ', ',          // Cláusulas
  ' ',           // Palavras
];
```

### Algoritmo

```typescript
function recursiveSplit(text: string, maxTokens: number): string[] {
  if estimateTokens(text) <= maxTokens:
    return [text]

  for separator in RECURSIVE_SEPARATORS:
    parts = text.split(separator)
    if parts.length > 1:
      return mergeSmallParts(
        parts.flatMap(p => recursiveSplit(p, maxTokens)),
        maxTokens
      )

  return hardSplit(text, maxTokens)  // último recurso
}
```

### `mergeSmallParts`

Combina partes adjacentes abaixo de `minChunkTokens` antes de emitir.

### Parâmetros Default

| Parâmetro | Valor |
|-----------|-------|
| `maxChunkTokens` | 512 |
| `minChunkTokens` | 100 |
| `overlapTokens` | 80 |

### Quando Usar

- PDF com estrutura fraca.
- Documentos > 5000 tokens sem secções claras.
- Fallback automático quando semântica produz 1 chunk gigante.

## Estimativa de Tokens

MVP usa heurística — não tokenizer do LLM:

```
tokenEstimate = ceil(charCount / 4)
```

Para inglês, média ~4 chars/token. Calibrar com amostras do pack.

Pós-MVP: tokenizer `cl100k_base` ou do modelo embedding.

## Selecção Automática de Estratégia

```mermaid
flowchart TD
    A[DocumentModel] --> B{format?}
    B -->|markdown com sections| C[semantic]
    B -->|plain text| D[fixed]
    B -->|pdf| E{sections quality}
    E -->|boa| C
    E -->|fraca| F[recursive]
    C --> G{max chunk ok?}
    G -->|não| F
    G -->|sim| H[emit chunks]
    D --> H
    F --> H
```

Override manual: `metadata.chunkStrategy` no documento.

## Chunk ID Generation

```
chunkId = `${documentId}#${sequence.toString().padStart(4, '0')}`
```

Exemplo: `doc-greetings-01#0003`

UUID alternativo se `documentId` instável.

## Qualidade — Heurísticas Pós-Chunking

| Check | Acção |
|-------|-------|
| Chunk < minChunkTokens | Merge com adjacente |
| Chunk > maxChunkTokens × 1.2 | Re-split forçado |
| Chunk só whitespace | Descartar |
| Duplicado exacto | Dedup por hash |
| Ratio dígitos/símbolos > 0.5 | Flag `low_quality` |

## Impacto no Retrieval

| Factor | Efeito |
|--------|--------|
| Chunks menores | Precisão ↑, contexto ↓ |
| Overlap maior | Recall ↑, redundância ↑ |
| Semântica | Melhor alinhamento a perguntas por conceito |
| importance metadata | Boost no ranking |

**Benchmark interno:** semantic + 512 tokens + 64 overlap — melhor Recall@5 no pack English MVP.

## Persistência

```sql
CREATE TABLE rag_chunks (
  chunk_id TEXT PRIMARY KEY,
  document_id TEXT NOT NULL,
  pack_id TEXT NOT NULL,
  sequence INTEGER NOT NULL,
  content TEXT NOT NULL,
  token_estimate INTEGER NOT NULL,
  start_offset INTEGER,
  end_offset INTEGER,
  concept_ids TEXT,                 -- JSON array
  metadata TEXT,                    -- JSON
  content_hash TEXT NOT NULL,
  status TEXT DEFAULT 'active',
  created_at INTEGER NOT NULL,
  FOREIGN KEY (document_id) REFERENCES rag_documents(document_id)
);

CREATE INDEX idx_chunks_pack ON rag_chunks(pack_id);
CREATE INDEX idx_chunks_doc ON rag_chunks(document_id, sequence);
```

## FTS5 Sync

Após insert/update de chunk:

```sql
INSERT INTO rag_chunks_fts(chunk_id, content, document_id, pack_id, concept_ids)
VALUES (?, ?, ?, ?, ?);
```

## Re-chunking Incremental

Documento actualizado:

1. Marcar chunks antigos `tombstone`.
2. Gerar novos chunks com mesma estratégia.
3. Diff por `content_hash` — só re-embed chunks novos.
4. Purge tombstones após 7 dias.

## API Interna

```typescript
interface ChunkingService {
  chunk(document: DocumentModel, strategy?: ChunkStrategy): Promise<Chunk[]>;
  estimateTokens(text: string): number;
  getDefaultStrategy(document: DocumentModel): ChunkStrategy;
}

type ChunkStrategy = 'semantic' | 'fixed' | 'recursive';

interface ChunkingConfig {
  semantic: { maxChunkTokens: number; minChunkTokens: number; overlapTokens: number };
  fixed: { maxChunkTokens: number; overlapTokens: number };
  recursive: { maxChunkTokens: number; minChunkTokens: number; overlapTokens: number };
}
```

## Exemplo — MD Semântico

**Input:** Secção "Saying Hello" com 800 tokens.

**Output:**

| chunkId | tokens | heading |
|---------|--------|---------|
| doc-01#0000 | 280 | Saying Hello |
| doc-01#0001 | 310 | Saying Hello (overlap) |
| doc-01#0002 | 180 | Common Mistakes |

## Referências

- Ingestão: **02_Document_Ingestion**
- Embeddings: **04_Embeddings**
- Ranking usa importance: **07_Ranking**
- API: **10_RAG_API**

---

*O chunking define a granularidade do conhecimento recuperável — equilíbrio entre precisão vectorial e contexto pedagógico completo.*
