# Architecture Decision Records (ADRs)

## Introdução

Este documento regista as **decisões arquiteturais** do CogniLearn OS no formato ADR (Architecture Decision Record). Cada ADR é imutável após aceite: alterações de rumo geram um **novo** ADR que supersede o anterior.

**Estados**: `Proposto` | `Aceite` | `Depreciado` | `Substituído por ADR-NNN`

---

## Índice de ADRs

| ADR | Título | Estado | Data |
|-----|--------|--------|------|
| [ADR-001](#adr-001-offline-first) | Offline First | Aceite | 2025-01 |
| [ADR-002](#adr-002-qwen3-4b-gguf) | Qwen3 4B GGUF como modelo principal | Aceite | 2025-01 |
| [ADR-003](#adr-003-llamacpp) | llama.cpp como runtime de inferência | Aceite | 2025-01 |
| [ADR-004](#adr-004-sqlite) | SQLite como persistência local | Aceite | 2025-01 |
| [ADR-005](#adr-005-replaceable-ai-providers) | Provedores de IA substituíveis | Aceite | 2025-01 |
| [ADR-006](#adr-006-drizzle-orm) | Drizzle ORM | Aceite | 2025-01 |
| [ADR-007](#adr-007-monorepo-turborepo) | Monorepo com Turborepo | Aceite | 2025-01 |
| [ADR-008](#adr-008-event-driven-memory) | Actualizações de memória event-driven | Aceite | 2025-01 |
| [ADR-009](#adr-009-react-native-expo) | React Native / Expo para mobile | Aceite | 2025-01 |
| [ADR-010](#adr-010-knowledge-pack-format) | Formato Knowledge Pack | Aceite | 2025-01 |
| [ADR-011](#adr-011-digital-twin-read-model) | Digital Twin como read model | Aceite | 2025-02 |
| [ADR-012](#adr-012-bge-embeddings) | bge-small-en-v1.5 para embeddings | Aceite | 2025-02 |

---

## ADR-001: Offline First

| Campo | Valor |
|-------|-------|
| **Estado** | Aceite |
| **Data** | 2025-01 |
| **Decisores** | Equipa arquitectura CogniLearn |

### Contexto

O público-alvo inclui aprendizes em ambientes com conectividade intermitente ou inexistente (transportes, zonas rurais, viagens). A privacidade dos dados de aprendizagem é requisito não-negociável. Dependência de APIs cloud para funcionalidades core cria latência, custo recorrente e risco de indisponibilidade.

### Decisão

Adoptar **offline-first** como paradigma arquitectural:

1. **100% das funcionalidades MVP** operam sem rede.
2. Rede é usada apenas para **setup** (download modelo, packs opcionais) e **actualizações** da app.
3. Não existe backend obrigatório no MVP.
4. Sync cloud, se implementado no futuro, será **opt-in** e não bloqueará funcionalidade local.

### Consequências

**Positivas**:
- Privacidade por design
- Latência previsível (sem round-trips de rede)
- Funciona em modo avião
- Sem custos de inferência cloud

**Negativas**:
- Download inicial grande (~2,5 GB modelo)
- Dispositivos low-end podem ter performance limitada
- Actualizações de conteúdo requerem re-import de packs
- Sem backup automático cloud no MVP

### Alternativas consideradas

| Alternativa | Razão de rejeição |
|------------|------------------|
| Cloud-first com cache | Viola privacidade e offline |
| Híbrido (LLM cloud + dados locais) | Dependência de rede para tutor |
| P2P sync sem servidor | Complexidade excessiva para MVP |

---

## ADR-002: Qwen3 4B GGUF

| Campo | Valor |
|-------|-------|
| **Estado** | Aceite |
| **Data** | 2025-01 |

### Contexto

O tutor IA precisa de correr localmente em smartphones com 6–8 GB RAM. O modelo deve suportar instrução em inglês (MVP), gerar explicações coerentes e caber em ~3 GB de storage com quantização.

### Decisão

Modelo principal: **Qwen3 4B Instruct GGUF**, quantização **Q4_K_M**.

| Parâmetro | Valor |
|-----------|-------|
| Família | Qwen3 |
| Parâmetros | 4B |
| Formato | GGUF |
| Quantização | Q4_K_M (~2,5 GB) |
| Context window | 8192 tokens (configurável) |
| Chat template | Qwen3 Instruct |

### Consequências

**Positivas**:
- Equilíbrio qualidade/tamanho/velocidade em mobile
- Comunidade activa; GGUF disponível em Hugging Face
- Bom desempenho em tarefas instruct/tutoring

**Negativas**:
- Inferência mais lenta que modelos cloud grandes
- Qualidade inferior a GPT-4 em raciocínio complexo
- RAM pressure em dispositivos com < 6 GB

### Alternativas consideradas

| Modelo | Razão de rejeição |
|--------|------------------|
| Llama 3.2 3B | Qualidade instruct inferior nos testes internos |
| Phi-3 mini | Licenciamento e ecossistema GGUF menos maduro |
| Mistral 7B | Demasiado grande para mobile mid-range |
| Gemma 2 2B | Contexto e tutoring abaixo do threshold |

---

## ADR-003: llama.cpp

| Campo | Valor |
|-------|-------|
| **Estado** | Aceite |
| **Data** | 2025-01 |

### Contexto

Precisamos de runtime de inferência GGUF em iOS e Android com performance aceitável, suporte a quantização e bindings para JavaScript/TypeScript no contexto React Native.

### Decisão

Usar **llama.cpp** como runtime de inferência nativo, exposto ao monorepo via `packages/llm-runtime`:

- Bindings via **JSI / Nitro Modules** (não bridge JSON legado)
- GPU: Metal (iOS), Vulkan/OpenCL onde disponível (Android)
- CPU fallback obrigatório
- API TypeScript: `LlmPort`, `EmbeddingPort`

### Consequências

**Positivas**:
- Standard de facto para GGUF local
- Optimizações contínuas da comunidade
- Suporte multi-plataforma maduro
- Controlo total sobre threading e memory budget

**Negativas**:
- Build nativo complexo (EAS + dev client)
- Debug de crashes nativos mais difícil
- Actualizações de llama.cpp requerem rebuild nativo

### Alternativas consideradas

| Runtime | Razão de rejeição |
|---------|------------------|
| ONNX Runtime | Menos ecossistema GGUF |
| MLC-LLM | Integração RN menos documentada |
| ExecuTorch | Maturidade mobile inferior no momento da decisão |
| llama.rn (wrapper existente) | Avaliado como base; customização via fork se necessário |

---

## ADR-004: SQLite

| Campo | Valor |
|-------|-------|
| **Estado** | Aceite |
| **Data** | 2025-01 |

### Contexto

Offline-first exige persistência relacional robusta, transaccional, com bom suporte mobile e capacidade de armazenar metadados, eventos e potencialmente vectores.

### Decisão

**SQLite 3** como única base de dados relacional:

- Driver: `expo-sqlite` (next) com suporte síncrono/async
- Modo WAL para concorrência leitura/escrita
- Ficheiro único: `cognilearn.db` no sandbox da app
- Extensão sqlite-vec avaliada para vector search (ou flat index no MVP)

### Consequências

**Positivas**:
- Battle-tested em mobile
- Transacções ACID
- Zero configuração de servidor
- Tamanho compacto

**Negativas**:
- Escalabilidade horizontal inexistente (aceitável — single user)
- Migrações devem ser cuidadosamente geridas
- Vector search nativo limitado sem extensão

### Alternativas consideradas

| BD | Razão de rejeição |
|----|------------------|
| Realm | Modelo proprietário; lock-in |
| WatermelonDB | Optimizado para sync; overhead desnecessário |
| IndexedDB (web) | Não aplicável a RN como store principal |
| PostgreSQL embedded | Overkill e tamanho |

---

## ADR-005: Replaceable AI Providers

| Campo | Valor |
|-------|-------|
| **Estado** | Aceite |
| **Data** | 2025-01 |

### Contexto

Modelos e runtimes de IA evoluem rapidamente. Acoplar pedagogia directamente a llama.cpp ou Qwen3 tornaria migrações custosas.

### Decisão

Toda interacção com IA passa por **ports** no `llm-runtime`:

```typescript
interface LlmPort {
  complete(request: LlmCompleteRequest): Promise<string>;
  isReady(): boolean;
}

interface EmbeddingPort {
  embed(texts: string[]): Promise<Float32Array[]>;
  dimensions(): number;
}
```

- Implementação default: `LlamaCppAdapter` + Qwen3
- Configuração de modelo via manifest (`model.config.json`)
- Engines pedagógicos **nunca** importam llama.cpp directamente
- Provider cloud pode ser adicionado no futuro como adapter opt-in (contrário ao MVP, mas arquitecturalmente suportado)

### Consequências

**Positivas**:
- Troca de modelo sem alterar teacher/examiner
- Testes com `MockLlmPort`
- Futuro multi-provider (local + cloud fallback)

**Negativas**:
- Camada de abstracção adicional
- Menor acesso a features específicas do llama.cpp (mitigado por config)

---

## ADR-006: Drizzle ORM

| Campo | Valor |
|-------|-------|
| **Estado** | Aceite |
| **Data** | 2025-01 |

### Contexto

Precisamos de ORM TypeScript com type-safety, migrações versionadas, boa integração SQLite e schemas declarativos sem magia excessiva.

### Decisão

**Drizzle ORM** para toda persistência SQL:

- Schemas em `infrastructure/persistence/schema.ts` por engine
- Migrações via `drizzle-kit`
- Queries type-safe; SQL raw apenas em optimizações documentadas
- Repositories implementam interfaces do domain

### Consequências

**Positivas**:
- Type-safety excelente
- Bundle size menor que Prisma
- SQL-like; curva de aprendizagem baixa para quem conhece SQL
- Migrações em SQL puro versionado

**Negativas**:
- Ecossistema menor que Prisma
- Relações complexas requerem mais boilerplate
- drizzle-kit em RN requer pipeline de migração no build

### Alternativas consideradas

| ORM | Razão de rejeição |
|-----|------------------|
| Prisma | Engine binário; footprint em mobile |
| TypeORM | Decorators acoplados; manutenção |
| Kysely | Sem migrations integradas out-of-box |
| SQL raw | Sem type-safety; erros em runtime |

---

## ADR-007: Monorepo com Turborepo

| Campo | Valor |
|-------|-------|
| **Estado** | Aceite |
| **Data** | 2025-01 |

### Contexto

12+ pacotes de domínio, uma app mobile, tooling partilhado. Precisamos de builds incrementais, cache e validação de dependências.

### Decisão

Monorepo com **pnpm workspaces** + **Turborepo**:

- Scope: `@cognilearn/*`
- Pipeline: build → test → lint → typecheck
- Cache local e remoto (CI)
- dependency-cruiser para regras arquitecturais

### Consequências

**Positivas**:
- Refactors cross-package atómicos
- Tipos partilhados sem publicação npm
- CI rápido com cache

**Negativas**:
- Curva inicial de configuração
- Risco de acoplamento se regras não enforçadas

---

## ADR-008: Event-Driven Memory Updates

| Campo | Valor |
|-------|-------|
| **Estado** | Aceite |
| **Data** | 2025-01 |

### Contexto

`memory-engine`, `digital-twin` e `analytics-engine` precisam reagir a tentativas e mudanças de mastery sem acoplamento directo com `learning-engine`.

### Decisão

**Domain events in-process** para propagação de mudanças de memória:

1. `learning-engine` publica `AttemptRecorded`, `SessionCompleted`
2. `memory-engine` consome e publica `MasteryUpdated`, `MemoryConsolidated`
3. `digital-twin` e `analytics-engine` subscrevem eventos relevantes
4. Bus: `InProcessEventBus` (síncrono no MVP)
5. Handlers idempotentes com dedup por `eventId`

### Consequências

**Positivas**:
- Desacoplamento entre contexts
- Audit trail natural para analytics
- Extensível para event bus externo no futuro

**Negativas**:
- Consistência eventual (milissegundos)
- Debugging de fluxos event-driven mais complexo
- Ordem de handlers deve ser documentada

### Alternativas consideradas

| Abordagem | Razão de rejeição |
|-----------|------------------|
| Chamadas directas learning → twin | Acoplamento forte |
| Polling de DB | Ineficiente; race conditions |
| Message broker externo | Overkill offline single-process |

---

## ADR-009: React Native / Expo

| Campo | Valor |
|-------|-------|
| **Estado** | Aceite |
| **Data** | 2025-01 |

### Contexto

MVP target iOS + Android com equipa TypeScript. Necessidade de módulos nativos (llama.cpp, SQLite).

### Decisão

**React Native com Expo** (dev client / prebuild):

- Expo Router para navegação
- EAS Build para CI mobile
- Módulos nativos custom para llama.cpp
- Expo SDK para filesystem, sqlite, notifications

### Consequências

**Positivas**:
- Codebase única iOS/Android
- Ecossistema Expo maduro
- OTA para JS (não para nativo)

**Negativas**:
- Prebuild necessário para llama.cpp
- Tamanho do binário
- Limitações de background execution

---

## ADR-010: Knowledge Pack Format

| Campo | Valor |
|-------|-------|
| **Estado** | Aceite |
| **Data** | 2025-01 |

### Contexto

Conteúdo educacional deve ser distribuível, versionável, validável offline e independente do código da app.

### Decisão

Formato **Knowledge Pack** como unidade de distribuição:

```
english-pack-1.0.0/
├── manifest.json          # Metadados, versão, checksums
├── content/
│   ├── curriculum.json    # Grafo de conceitos e prerequisitos
│   └── documents/
│       ├── doc-001.md
│       └── doc-002.md
├── embeddings/
│   ├── index.json         # Mapeamento chunk → vector file
│   └── vectors/
│       ├── chunk-001.bin    # Float32 little-endian
│       └── chunk-002.bin
└── assets/                # Imagens, áudio (opcional)
    └── ...
```

**manifest.json** (schema v1):

```json
{
  "schemaVersion": 1,
  "packId": "english",
  "version": "1.0.0",
  "title": "English Fundamentals",
  "language": "en",
  "embeddingModel": "bge-small-en-v1.5",
  "embeddingDimensions": 384,
  "contentHash": "sha256:...",
  "embeddingsHash": "sha256:...",
  "conceptCount": 120,
  "documentCount": 45,
  "createdAt": "2025-01-15T00:00:00Z"
}
```

Validação no import:
1. Schema version compatível
2. Checksums de content e embeddings
3. Embedding model matches runtime config
4. Import atómico com rollback

### Consequências

**Positivas**:
- Conteúdo versionado independentemente da app
- Sideload e CDN suportados
- Pre-computed embeddings aceleram setup

**Negativas**:
- Tamanho dos packs
- Re-embed se modelo de embedding mudar
- Tooling de authoring necessário

---

## ADR-011: Digital Twin como Read Model

| Campo | Valor |
|-------|-------|
| **Estado** | Aceite |
| **Data** | 2025-02 |

### Contexto

Múltiplos engines precisam de vista agregada do aprendiz (planner, UI dashboard). Duplicar queries em cada contexto viola DRY e bounded contexts.

### Decisão

`digital-twin` é **read model** alimentado por eventos:

- Não é source of truth para mastery (memory-engine é)
- Projeccções: `LearnerProfile`, `WeaknessMap`, `VelocityMetrics`
- Rebuild possível a partir de event store local

### Consequências

**Positivas**:
- Queries rápidas para UI e planner
- Separação clara write (memory) vs read (twin)

**Negativas**:
- Eventual consistency
- Necessidade de rebuild se projeção corrompida

---

## ADR-012: bge-small-en-v1.5 para Embeddings

| Campo | Valor |
|-------|-------|
| **Estado** | Aceite |
| **Data** | 2025-02 |

### Contexto

RAG offline precisa de embeddings compactos, rápidos e com boa qualidade para inglês.

### Decisão

Modelo de embedding: **bge-small-en-v1.5** (384 dimensões), corrido via llama.cpp ou runtime ONNX dedicado no `llm-runtime`.

### Consequências

**Positivas**:
- Pequeno (~30 MB)
- Rápido em CPU mobile
- Boa qualidade para retrieval em inglês

**Negativas**:
- Monolíngue no MVP
- Packs devem declarar modelo no manifest

---

## Template para Novos ADRs

```markdown
## ADR-NNN: Título

| Campo | Valor |
|-------|-------|
| **Estado** | Proposto |
| **Data** | YYYY-MM |

### Contexto
[Forças em jogo, problema a resolver]

### Decisão
[O que foi decidido]

### Consequências
[Positivas e negativas]

### Alternativas consideradas
[Tabela de alternativas rejeitadas]
```

---

## Processo de Governança

1. **Proposta** — PR com secção ADR em estado `Proposto`
2. **Discussão** — Review arquitectura (mín. 1 approve)
3. **Aceite** — Merge; estado → `Aceite`
4. **Implementação** — Referência ao ADR no código/PR
5. **Deprecação** — Novo ADR supersede; antigo marcado `Substituído por ADR-NNN`

---

## Resumo

Os ADRs documentam as decisões fundamentais do CogniLearn OS: **offline-first**, **Qwen3 + llama.cpp**, **SQLite + Drizzle**, **monorepo Turborepo**, **IA substituível**, **eventos de memória** e **Knowledge Packs versionados**. Consultar este documento antes de propor mudanças arquitecturais significativas.
