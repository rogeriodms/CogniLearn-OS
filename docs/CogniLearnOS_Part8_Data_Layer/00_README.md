# CogniLearn OS — Parte 8: Data Layer

> Documentação de referência da camada de persistência do CogniLearn OS — SQLite, Drizzle ORM, repositórios, migrações, cache, backup, encriptação e fluxos de dados.

---

## Propósito desta Parte

A **Parte 8** define *como* os dados são persistidos, consultados e protegidos no dispositivo. Enquanto os engines (Partes 3–6) implementam lógica pedagógica e de IA, esta parte estabelece o **modelo físico único** em SQLite que todos os bounded contexts partilham.

O objetivo é que qualquer engenheiro consiga responder:

1. **Onde** vive cada entidade de domínio em tabelas SQL.
2. **Como** aceder aos dados via repositórios type-safe (Drizzle).
3. **Como** evoluir o schema com migrações seguras offline.
4. **Como** fazer backup, cache e encriptação sem perder integridade.

---

## Público-alvo

| Perfil | Uso recomendado |
|--------|-----------------|
| Engenheiro backend / domínio | `02`, `03`, `04`, `10` |
| Engenheiro mobile | `01`, `09`, `10` |
| DevOps / segurança | `07`, `08` |
| Arquiteto | Leitura completa |

---

## Stack de Persistência

| Componente | Tecnologia | Localização |
|------------|-----------|-------------|
| Base de dados | SQLite 3 | `{documentDirectory}/cognilearn.db` |
| Driver mobile | expo-sqlite | `packages/shared/infrastructure/db` |
| ORM | Drizzle ORM | `packages/shared/infrastructure/schema` |
| Migrações | Drizzle Kit | `packages/shared/infrastructure/migrations` |
| Cache | LRU in-memory | `packages/shared/infrastructure/cache` |
| Ficheiros grandes | Expo FileSystem | GGUF, pack assets |
| Encriptação (fase 2) | SQLCipher / field-level | ADR futuro |

---

## Índice de Documentos

| # | Documento | Conteúdo principal |
|---|-----------|-------------------|
| 00 | **README** (este ficheiro) | Navegação, glossário, ligações |
| 01 | [Data Architecture](./01_Data_Architecture.md) | Visão geral, princípios, fronteiras |
| 02 | [SQLite Schema](./02_SQLite_Schema.md) | DDL completo de todas as tabelas |
| 03 | [Drizzle ORM](./03_Drizzle_ORM.md) | Setup, schema TS, queries |
| 04 | [Repositories](./04_Repositories.md) | Padrão repositório por agregado |
| 05 | [Migrations](./05_Migrations.md) | Estratégia de migrações versionadas |
| 06 | [Caching](./06_Caching.md) | LRU in-memory, invalidação |
| 07 | [Backup](./07_Backup.md) | Export, import, restore |
| 08 | [Encryption](./08_Encryption.md) | SQLCipher e encriptação campo-a-campo |
| 09 | [Data Flow](./09_Data_Flow.md) | Diagramas de fluxo de dados |
| 10 | [Data API](./10_Data_API.md) | Interfaces TypeScript públicas |

---

## Tabelas do Sistema (Resumo)

| Tabela | Bounded Context | Descrição |
|--------|-----------------|-----------|
| `learners` | Core | Perfil do aprendiz |
| `digital_twins` | digital-twin | Projeção unificada do aprendiz |
| `sessions` | learning-engine | Sessões de estudo |
| `lessons` | content-engine | Lições dentro de packs |
| `exercises` | learning-engine | Exercícios por lição |
| `exercise_attempts` | learning-engine | Tentativas de resposta |
| `reviews` | memory-engine | Fila SM-2 spaced repetition |
| `mastery_scores` | memory-engine | Domínio por tópico |
| `memories` | memory-engine | Episódica, semântica, procedural, error |
| `goals` | planner-engine | Objectivos de estudo |
| `knowledge_packs` | content-engine | Packs instalados |
| `chunks` | rag-engine | Segmentos de documentos |
| `embeddings` | rag-engine | Vectores de chunks |
| `analytics_events` | analytics-engine | Eventos append-only |
| `settings` | Core | Key-value de configuração |

---

## Ordem de Leitura

### Leitura rápida (45 min)

```
00 → 01 → 02 → 04
```

### Implementação completa

```
01 → 02 → 03 → 04 → 05 → 06 → 09 → 10
```

### Segurança e operações

```
07 → 08
```

---

## Relação com Outras Partes

```mermaid
flowchart LR
    P2[Parte 2<br/>Arquitetura] --> P8[Parte 8<br/>Data Layer]
    P4[Parte 4<br/>Memory] --> P8
    P5[Parte 5<br/>Learning] --> P8
    P6[Parte 6<br/>RAG] --> P8
    P7[Parte 7<br/>Mobile UI] --> P8
    P8 --> P10[Parte 10<br/>Quality]
```

---

## Ficheiro de Base de Dados

| Propriedade | Valor |
|-------------|-------|
| Path | `FileSystem.documentDirectory + 'cognilearn.db'` |
| Modo journal | WAL (Write-Ahead Logging) |
| `foreign_keys` | ON (sempre) |
| `synchronous` | NORMAL |
| Encoding | UTF-8 |

```typescript
await db.execAsync('PRAGMA foreign_keys = ON;');
await db.execAsync('PRAGMA journal_mode = WAL;');
```

---

## Princípios de Dados

| Princípio | Descrição |
|-----------|-----------|
| **Single database** | Um SQLite por instalação; sem DB por engine |
| **Repositories only** | Engines não executam SQL directo |
| **UUIDs como PK** | `TEXT` UUID v4 para todas as entidades |
| **Timestamps Unix ms** | `INTEGER` para ordenação e índices |
| **JSON para extensão** | `metadata TEXT` com JSON validado na app |
| **Transacções** | Writes multi-tabela em `db.transaction()` |
| **Append-only analytics** | `analytics_events` nunca UPDATE |
| **Soft delete selectivo** | `status` column onde aplicável |

---

## Glossário

| Termo | Definição |
|-------|-----------|
| **Migration** | Script SQL versionado que altera schema |
| **Repository** | Classe que encapsula acesso a uma tabela/grupo |
| **Chunk** | Segmento de texto de um documento para RAG |
| **Embedding** | Vector float32 de dimensão 384 |
| **Digital Twin** | Read model JSON do perfil do aprendiz |
| **WAL** | Modo SQLite que permite leituras durante writes |

---

## Estimativas de Tamanho (1 ano / learner)

| Categoria | Tamanho estimado |
|-----------|------------------|
| SQLite (todas tabelas) | 50–200 MB |
| Embeddings (5K chunks) | ~7.5 MB |
| Memories (500) | ~1 MB |
| Analytics events (10K) | ~5 MB |
| **Total DB** | **~100–250 MB** |

Ficheiros GGUF e packs **não** estão na base de dados.

---

## Próximo Documento

[01_Data_Architecture.md](./01_Data_Architecture.md) — arquitectura da camada de dados.
