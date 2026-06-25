# 00 — Arquitetura do Framework CogniLearn OS

> Documento fundacional da Fase 2. Define a estrutura **core / sdk / knowledge-packs / apps**, grafo de dependências, APIs públicas de pacotes, pontos de extensão e contratos TypeScript implementáveis.

---

## 1. Objetivo e Escopo

### 1.1 Objetivo

Este documento traduz a visão da Fase 1 (`docs/CogniLearnOS_Part2_Architecture/*`) numa **especificação de framework reutilizável**: o CogniLearn OS não é apenas uma app de inglês — é uma plataforma offline-first cujo núcleo alimenta múltiplos produtos pedagógicos via Knowledge Packs e bindings SDK.

### 1.2 Escopo

| Incluído | Excluído |
|----------|----------|
| Estrutura de pastas `core/`, `sdk/`, `knowledge-packs/`, `apps/` | Implementação de código-fonte |
| Grafo de dependências e regras | Detalhe de UI (ver M09) |
| APIs públicas por pacote | DDL completo (ver M02) |
| Pontos de extensão e plugins | Threat model (ver M13) |
| Contratos TypeScript de referência | Prompts Cursor (ver M15) |

### 1.3 Público-Alvo

| Papel | Secções prioritárias |
|-------|---------------------|
| Architect | §2–§5, §8 |
| Backend Engineer | §4, §6, §7 |
| Mobile Engineer | §3, §5, §9 |
| AI Engineer | §4.1, §4.6, §4.7 |
| Content Author | §5, §10 |
| Cursor Agent | **Documento completo** |

---

## 2. Visão do Framework

### 2.1 Metáfora Arquitetural

O CogniLearn OS funciona como um **sistema operativo de aprendizagem**:

```
┌─────────────────────────────────────────────────────────────┐
│  apps/mobile, apps/desktop (shells de produto)              │
├─────────────────────────────────────────────────────────────┤
│  sdk/react-native, sdk/node (bindings + DI + hooks)         │
├─────────────────────────────────────────────────────────────┤
│  knowledge-packs/* (conteúdo + manifest + índices)          │
├─────────────────────────────────────────────────────────────┤
│  core/* (engines, runtime, zero UI, zero React)            │
├─────────────────────────────────────────────────────────────┤
│  SQLite + Drizzle + MMKV + FileSystem (persistência local)  │
└─────────────────────────────────────────────────────────────┘
```

### 2.2 Produtos Futuros sobre o Mesmo Core

| Produto | Pack principal | App |
|---------|----------------|-----|
| CogniLearn English (MVP) | `knowledge-packs/english` | `apps/mobile` |
| AWS Cert Prep | `knowledge-packs/aws` | futuro |
| Node.js Interview | `knowledge-packs/nodejs` | futuro |
| AI Fundamentals | `knowledge-packs/ai` | futuro |
| Software Architecture | `knowledge-packs/architecture` | futuro |

**Invariante F2-01**: Nenhum produto importa `core/*` directamente — apenas via `sdk/*`.

### 2.3 Objetivos Arquiteturais (Herança Fase 1)

| ID | Objetivo | Métrica |
|----|----------|---------|
| O1 | Offline-first | 100% MVP sem rede |
| O2 | Privacidade | Zero telemetria obrigatória |
| O3 | Substituibilidade IA | Trocar GGUF sem alterar domínio |
| O4 | Modularidade | Engines testáveis isoladamente |
| O5 | Time-to-feedback tutor | < 3s em dispositivo médio |
| O6 | Reutilização framework | Novo produto = pack + shell UI |

---

## 3. Estrutura do Monorepo

### 3.1 Árvore de Directórios (Alvo Fase 2)

```
CogniLearn-OS/
├── apps/
│   ├── mobile/                    # Expo SDK 52+, React Native 0.76+
│   │   ├── app/                   # Expo Router (opcional) ou src/navigation/
│   │   ├── src/
│   │   │   ├── screens/
│   │   │   ├── components/
│   │   │   ├── theme/
│   │   │   ├── hooks/
│   │   │   └── providers/
│   │   └── package.json
│   └── desktop/                   # Futuro — Electron ou Tauri
│
├── core/                          # Núcleo framework (zero UI)
│   ├── shared/                    # Tipos, Result, EventBus, errors
│   ├── ai-runtime/                # llama.cpp bindings, model lifecycle
│   ├── rag-engine/                # Chunking, hybrid search, ranking
│   ├── content-engine/            # Pack import, validation, manifest
│   ├── memory-engine/             # Episódica, semântica, procedural
│   ├── digital-twin/              # Perfil cognitivo unificado
│   ├── learning-engine/           # Orquestração de sessões
│   ├── planner/                   # Curriculum adaptativo
│   ├── analytics/                 # Eventos, KPIs, relatórios
│   └── agents/                    # 7 agentes especializados (M08)
│       ├── teacher/
│       ├── planner-agent/
│       ├── examiner/
│       ├── reflection/
│       ├── memory-agent/
│       ├── motivation/
│       └── analytics-agent/
│
├── sdk/
│   ├── react-native/              # CogniLearnProvider, hooks, native bridges
│   ├── node/                      # CLI, desktop, test harness
│   └── ui-tokens/                 # Tokens partilhados (opcional F2)
│
├── knowledge-packs/
│   ├── _schema/                   # JSON Schema manifest v1
│   ├── english/                   # MVP
│   ├── aws/
│   ├── nodejs/
│   ├── ai/
│   └── architecture/
│
├── tooling/
│   ├── eslint-config/
│   ├── tsconfig/
│   └── dependency-cruiser/
│
├── docs/
│   ├── CogniLearnOS_Part*/        # Fase 1
│   └── phase2/                    # Fase 2 (este documento)
│
├── turbo.json
├── pnpm-workspace.yaml
└── package.json
```

### 3.2 Mapeamento Fase 1 → Fase 2

| Fase 1 (`packages/*`) | Fase 2 (`core/*`) | Notas |
|----------------------|-------------------|-------|
| `packages/shared` | `core/shared` | Kernel transversal |
| `packages/llm-runtime` | `core/ai-runtime` | Renomeado por clareza |
| `packages/rag-engine` | `core/rag-engine` | — |
| `packages/content-engine` | `core/content-engine` | — |
| `packages/memory-engine` | `core/memory-engine` | — |
| `packages/digital-twin` | `core/digital-twin` | — |
| `packages/learning-engine` | `core/learning-engine` | — |
| `packages/planner-engine` | `core/planner` | Nome curto |
| `packages/analytics-engine` | `core/analytics` | — |
| `packages/teacher-engine` etc. | `core/agents/*` | Consolidados em M08 |

### 3.3 Workspaces pnpm

```yaml
# pnpm-workspace.yaml
packages:
  - "apps/*"
  - "core/*"
  - "core/agents/*"
  - "sdk/*"
  - "knowledge-packs/*"
  - "tooling/*"
```

### 3.4 Convenção de Naming

| Tipo | Padrão | Exemplo |
|------|--------|---------|
| Pacote core | `@cognilearn/<engine>` | `@cognilearn/memory-engine` |
| Pacote SDK | `@cognilearn/sdk-<platform>` | `@cognilearn/sdk-react-native` |
| Pacote pack | `@cognilearn/pack-<domain>` | `@cognilearn/pack-english` |
| App | `@cognilearn/app-<name>` | `@cognilearn/app-mobile` |

---

## 4. Grafo de Dependências

### 4.1 Diagrama Completo

```mermaid
flowchart TB
    subgraph apps_layer [Apps]
        AM[apps/mobile]
        AD[apps/desktop]
    end

    subgraph sdk_layer [SDK]
        SRN[sdk/react-native]
        SN[sdk/node]
        UT[sdk/ui-tokens]
    end

    subgraph packs_layer [Knowledge Packs]
        KP1[pack-english]
        KP2[pack-aws]
        KP3[pack-nodejs]
    end

    subgraph core_pedagogy [Core — Pedagogia]
        LE[learning-engine]
        PL[planner]
        AG[agents/*]
    end

    subgraph core_ai [Core — IA]
        AIR[ai-runtime]
        RAG[rag-engine]
        CE[content-engine]
    end

    subgraph core_state [Core — Estado]
        MEM[memory-engine]
        DT[digital-twin]
        AN[analytics]
    end

    SH[core/shared]

    AM --> SRN
    AD --> SN
    AM --> UT
    SRN --> LE
    SRN --> MEM
    SRN --> AN
    SRN --> AIR
    SRN --> CE

    LE --> PL
    LE --> AG
    LE --> MEM
    LE --> AN

    AG --> AIR
    AG --> RAG
    AG --> MEM

    RAG --> CE
    RAG --> AIR
    CE --> KP1
    CE --> KP2

    PL --> MEM
    PL --> DT
    MEM --> DT
    MEM --> AN

    LE --> SH
    MEM --> SH
    RAG --> SH
    AIR --> SH
    CE --> SH
    AN --> SH
    DT --> SH
    PL --> SH
    AG --> SH
```

### 4.2 Matriz de Dependências Permitidas

| De ↓ / Para → | shared | ai-runtime | rag | content | memory | twin | learning | planner | analytics | agents | sdk | apps |
|---------------|--------|------------|-----|---------|--------|------|----------|---------|-----------|--------|-----|------|
| shared | — | ✗ | ✗ | ✗ | ✗ | ✗ | ✗ | ✗ | ✗ | ✗ | ✗ | ✗ |
| ai-runtime | ✓ | — | ✗ | ✗ | ✗ | ✗ | ✗ | ✗ | ✗ | ✗ | ✗ | ✗ |
| rag-engine | ✓ | ✓ | — | ✓ | ✗ | ✗ | ✗ | ✗ | ✗ | ✗ | ✗ | ✗ |
| content-engine | ✓ | ✗ | ✗ | — | ✗ | ✗ | ✗ | ✗ | ✗ | ✗ | ✗ | ✗ |
| memory-engine | ✓ | ✗ | ✗ | ✗ | — | ✓ | ✗ | ✗ | ✓ | ✗ | ✗ | ✗ |
| digital-twin | ✓ | ✗ | ✗ | ✗ | ✓ | — | ✗ | ✓ | ✓ | ✗ | ✗ | ✗ |
| learning-engine | ✓ | ✗ | ✗ | ✗ | ✓ | ✓ | — | ✓ | ✓ | ✓ | ✗ | ✗ |
| planner | ✓ | ✗ | ✗ | ✗ | ✓ | ✓ | — | — | ✗ | ✗ | ✗ | ✗ |
| analytics | ✓ | ✗ | ✗ | ✗ | ✓ | ✓ | ✗ | ✗ | — | ✗ | ✗ | ✗ |
| agents/* | ✓ | ✓ | ✓ | ✗ | ✓ | ✓ | ✗ | ✗ | ✗ | — | ✗ | ✗ |
| sdk/* | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | — | ✗ |
| apps/* | ✗ | ✗ | ✗ | ✗ | ✗ | ✗ | ✗ | ✗ | ✗ | ✗ | ✓ | — |

**Regra F2-02**: Violações detectadas por `dependency-cruiser` em CI — build falha.

### 4.3 Fluxo de Dados End-to-End

```mermaid
sequenceDiagram
    participant App as apps/mobile
    participant SDK as sdk/react-native
    participant LE as learning-engine
    participant Agent as agents/teacher
    participant RAG as rag-engine
    participant LLM as ai-runtime
    participant MEM as memory-engine
    participant DB as SQLite

    App->>SDK: useCogniLearn().startSession()
    SDK->>LE: StartSessionCommand
    LE->>Agent: explain(topic)
    Agent->>RAG: retrieve(query)
    RAG->>DB: vector + FTS search
    DB-->>RAG: chunks
    Agent->>LLM: complete(prompt)
    LLM-->>Agent: tokens
    Agent-->>LE: TutorMessage
    LE->>MEM: recordInteraction
    MEM->>DB: persist
    LE-->>SDK: SessionStateDTO
    SDK-->>App: { session, isLoading: false }
```

---

## 5. Camada Core — APIs Públicas

### 5.1 `core/shared`

**Responsabilidade**: tipos transversais, `Result<T,E>`, erros de domínio, EventBus, IDs branded.

```typescript
// core/shared/src/index.ts — exports públicos

export type Brand<T, B extends string> = T & { readonly __brand: B };
export type LearnerId = Brand<string, 'LearnerId'>;
export type SessionId = Brand<string, 'SessionId'>;
export type LessonId = Brand<string, 'LessonId'>;
export type PackId = Brand<string, 'PackId'>;

export type Result<T, E = DomainError> =
  | { ok: true; value: T }
  | { ok: false; error: E };

export interface DomainError {
  code: string;
  message: string;
  cause?: unknown;
}

export interface DomainEvent<TPayload = unknown> {
  id: string;
  type: string;
  occurredAt: Date;
  aggregateId: string;
  payload: TPayload;
}

export interface EventBus {
  publish(event: DomainEvent): Promise<void>;
  subscribe(type: string, handler: (e: DomainEvent) => Promise<void>): () => void;
}

export interface Clock {
  now(): Date;
}

export interface IdGenerator {
  generate(): string;
}
```

**Não exporta**: utilitários internos, helpers de teste não públicos.

### 5.2 `core/ai-runtime`

**Responsabilidade**: ciclo de vida do modelo GGUF, inferência streaming, quantização, gestão de memória GPU/CPU.

```typescript
// core/ai-runtime/src/ports.ts

export interface ModelManifest {
  id: string;
  name: string;
  filename: string;
  quantization: 'Q4_K_M' | 'Q5_K_M' | 'Q8_0';
  contextLength: number;
  estimatedRamMb: number;
  estimatedDiskMb: number;
}

export interface InferenceOptions {
  maxTokens: number;
  temperature: number;
  topP: number;
  stopSequences?: string[];
  seed?: number;
}

export interface TokenStream {
  [Symbol.asyncIterator](): AsyncIterator<{ token: string; done: boolean }>;
  cancel(): void;
}

export interface AiRuntimePort {
  loadModel(path: string, manifest: ModelManifest): Promise<void>;
  unloadModel(): Promise<void>;
  isLoaded(): boolean;
  complete(prompt: string, options: InferenceOptions): Promise<string>;
  stream(prompt: string, options: InferenceOptions): TokenStream;
  tokenize(text: string): Promise<number[]>;
  countTokens(text: string): Promise<number>;
  getLoadedModel(): ModelManifest | null;
}

export interface AiRuntimeFactory {
  create(config: AiRuntimeConfig): AiRuntimePort;
}

export interface AiRuntimeConfig {
  modelsDir: string;
  threads: number;
  gpuLayers: number;
  useMmap: boolean;
}
```

**Extensão**: implementar `AiRuntimePort` com adapter alternativo (ex.: ONNX futuro) sem alterar agentes.

### 5.3 `core/rag-engine`

**Responsabilidade**: chunking, embeddings locais, índice híbrido (vector + FTS), re-ranking.

```typescript
export interface Chunk {
  id: string;
  packId: PackId;
  documentId: string;
  content: string;
  metadata: Record<string, string>;
  embedding?: Float32Array;
}

export interface RetrievalQuery {
  text: string;
  packIds: PackId[];
  topK: number;
  filters?: Record<string, string>;
  hybridAlpha?: number; // 0 = só FTS, 1 = só vector
}

export interface RetrievedChunk extends Chunk {
  score: number;
  rank: number;
}

export interface RagEnginePort {
  indexPack(packId: PackId): Promise<IndexResult>;
  removePackIndex(packId: PackId): Promise<void>;
  retrieve(query: RetrievalQuery): Promise<RetrievedChunk[]>;
  embed(texts: string[]): Promise<Float32Array[]>;
  getIndexStats(packId: PackId): Promise<IndexStats>;
}

export interface IndexResult {
  chunksIndexed: number;
  durationMs: number;
  errors: string[];
}
```

### 5.4 `core/content-engine`

**Responsabilidade**: importar, validar e registar Knowledge Packs; nunca inferência.

```typescript
export interface KnowledgePackManifest {
  id: PackId;
  version: string;
  name: string;
  locale: string;
  domain: string;
  level: string;
  assets: PackAsset[];
  curriculum: CurriculumNode[];
  checksum: string;
}

export interface PackAsset {
  path: string;
  type: 'markdown' | 'json' | 'media' | 'index';
  sizeBytes: number;
}

export interface ContentEnginePort {
  validateManifest(raw: unknown): Result<KnowledgePackManifest>;
  installPack(sourcePath: string, targetDir: string): Promise<InstallResult>;
  uninstallPack(packId: PackId): Promise<void>;
  listInstalled(): Promise<InstalledPack[]>;
  getManifest(packId: PackId): Promise<KnowledgePackManifest>;
  resolveAsset(packId: PackId, relativePath: string): Promise<string>;
}

export interface InstallResult {
  packId: PackId;
  bytesInstalled: number;
  needsIndexing: boolean;
}
```

### 5.5 `core/memory-engine`

**Responsabilidade**: memória episódica, semântica, procedural; SM-2; consolidação.

```typescript
export type MemoryType = 'episodic' | 'semantic' | 'procedural' | 'error';

export interface MemoryRecord {
  id: string;
  learnerId: LearnerId;
  type: MemoryType;
  conceptId: string;
  content: string;
  strength: number;
  nextReviewAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface AttemptRecord {
  exerciseId: string;
  sessionId: SessionId;
  correct: boolean;
  response: string;
  latencyMs: number;
  timestamp: Date;
}

export interface MemoryEnginePort {
  recordAttempt(attempt: AttemptRecord): Promise<void>;
  getDueReviews(learnerId: LearnerId, limit?: number): Promise<MemoryRecord[]>;
  submitReviewQuality(memoryId: string, quality: 1 | 2 | 3 | 4 | 5): Promise<void>;
  consolidateSession(sessionId: SessionId): Promise<ConsolidationResult>;
  getMasterySnapshot(learnerId: LearnerId): Promise<MasterySnapshot>;
  searchSemantic(learnerId: LearnerId, query: string): Promise<MemoryRecord[]>;
}

export interface MasterySnapshot {
  byTopic: Record<string, number>;
  overall: number;
  weakTopics: string[];
  strongTopics: string[];
}
```

### 5.6 `core/digital-twin`

**Responsabilidade**: vista unificada do perfil cognitivo; não duplica regras de mastery.

```typescript
export interface CognitiveVector {
  dimension: string;
  value: number; // 0-1
  confidence: number;
  updatedAt: Date;
}

export interface LearningStyle {
  visual: number;
  auditory: number;
  kinesthetic: number;
  reading: number;
}

export interface DigitalTwinSnapshot {
  learnerId: LearnerId;
  vectors: CognitiveVector[];
  learningStyle: LearningStyle;
  preferredSessionLengthMin: number;
  motivationTrend: 'rising' | 'stable' | 'declining';
  summaryText: string;
}

export interface DigitalTwinPort {
  refresh(learnerId: LearnerId): Promise<DigitalTwinSnapshot>;
  getSnapshot(learnerId: LearnerId): Promise<DigitalTwinSnapshot | null>;
  updateFromEvent(event: DomainEvent): Promise<void>;
}
```

### 5.7 `core/learning-engine`

**Responsabilidade**: orquestração de sessões — **único ponto de entrada pedagógico** para apps.

```typescript
export type SessionPhase =
  | 'intro'
  | 'content'
  | 'exercise'
  | 'reflection'
  | 'summary'
  | 'completed';

export interface SessionState {
  id: SessionId;
  learnerId: LearnerId;
  lessonId: LessonId;
  phase: SessionPhase;
  currentExerciseIndex: number;
  totalExercises: number;
  startedAt: Date;
  pausedAt: Date | null;
  tutorMessages: TutorMessage[];
}

export interface TutorMessage {
  id: string;
  role: 'user' | 'assistant' | 'system';
  content: string;
  timestamp: Date;
  agentHint?: 'teacher' | 'examiner' | 'reflection';
}

export interface StartSessionCommand {
  learnerId: LearnerId;
  lessonId?: LessonId;
  packId: PackId;
  resume?: boolean;
}

export interface SubmitAnswerCommand {
  sessionId: SessionId;
  exerciseId: string;
  answer: string;
}

export interface SessionSummary {
  sessionId: SessionId;
  accuracy: number;
  durationMin: number;
  masteryDelta: Record<string, number>;
  reviewsScheduled: number;
  nextLessonId: LessonId | null;
}

export interface LearningEnginePort {
  startSession(cmd: StartSessionCommand): Promise<Result<SessionState>>;
  pauseSession(sessionId: SessionId): Promise<Result<SessionState>>;
  resumeSession(sessionId: SessionId): Promise<Result<SessionState>>;
  submitAnswer(cmd: SubmitAnswerCommand): Promise<Result<AnswerFeedback>>;
  askTutor(sessionId: SessionId, question: string): Promise<Result<TutorMessage>>;
  nextActivity(sessionId: SessionId): Promise<Result<SessionState>>;
  completeSession(sessionId: SessionId): Promise<Result<SessionSummary>>;
  getActiveSession(learnerId: LearnerId): Promise<SessionState | null>;
}

export interface AnswerFeedback {
  correct: boolean;
  explanation: string;
  masteryDelta: number;
  canRetry: boolean;
}
```

### 5.8 `core/planner`

**Responsabilidade**: decidir *o que* estudar; não persiste directamente.

```typescript
export interface ActivityPlan {
  lessonId: LessonId;
  packId: PackId;
  estimatedMinutes: number;
  priority: number;
  reason: string;
}

export interface PlannerContext {
  learnerId: LearnerId;
  mastery: MasterySnapshot;
  dueReviewCount: number;
  dailyGoalMin: number;
  minutesStudiedToday: number;
  twin: DigitalTwinSnapshot | null;
}

export interface PlannerPort {
  planNextActivity(ctx: PlannerContext): Promise<ActivityPlan>;
  planDailySchedule(ctx: PlannerContext): Promise<ActivityPlan[]>;
  suggestReviewSession(ctx: PlannerContext): Promise<{ reviewIds: string[] }>;
}
```

### 5.9 `core/analytics`

**Responsabilidade**: eventos locais, agregações, KPIs — zero envio de rede.

```typescript
export type AnalyticsEventType =
  | 'session_started'
  | 'session_completed'
  | 'exercise_attempted'
  | 'review_completed'
  | 'pack_installed'
  | 'model_loaded';

export interface AnalyticsEvent {
  id: string;
  type: AnalyticsEventType;
  learnerId: LearnerId;
  timestamp: Date;
  properties: Record<string, string | number | boolean>;
}

export interface DailyStats {
  date: string;
  minutesStudied: number;
  exercisesCompleted: number;
  accuracy: number;
  reviewsCompleted: number;
}

export interface AnalyticsPort {
  track(event: Omit<AnalyticsEvent, 'id'>): Promise<void>;
  getDailyStats(learnerId: LearnerId, days: number): Promise<DailyStats[]>;
  getTopicMastery(learnerId: LearnerId): Promise<Record<string, number>>;
  exportEvents(since: Date): Promise<AnalyticsEvent[]>;
}
```

### 5.10 `core/agents/*` — Multi-Agent (M08)

Os 7 agentes implementam `AgentPort` comum:

```typescript
export interface AgentContext {
  learnerId: LearnerId;
  sessionId: SessionId;
  mastery: MasterySnapshot;
  twin: DigitalTwinSnapshot | null;
  packManifest: KnowledgePackManifest;
}

export interface AgentPort {
  readonly name: AgentName;
  readonly role: string;
  canHandle(phase: SessionPhase): boolean;
  execute(input: AgentInput, ctx: AgentContext): Promise<AgentOutput>;
}

export type AgentName =
  | 'teacher'
  | 'planner'
  | 'examiner'
  | 'reflection'
  | 'memory'
  | 'motivation'
  | 'analytics';

export interface AgentRegistry {
  get(name: AgentName): AgentPort;
  resolveForPhase(phase: SessionPhase): AgentPort[];
}
```

| Agente | Fase típica | Dependências |
|--------|-------------|--------------|
| Teacher | content, tutor Q&A | ai-runtime, rag-engine |
| Planner | intro, dashboard | planner, memory-engine |
| Examiner | exercise | ai-runtime |
| Reflection | reflection, summary | memory-engine |
| Memory | pós-sessão | memory-engine |
| Motivation | streak, badges | analytics |
| Analytics | agregação interna | analytics |

---

## 6. Camada SDK

### 6.1 Propósito

O SDK **compõe** instâncias core, injecta adapters de plataforma (SQLite nativo, FileSystem, llama.cpp JNI) e expõe API ergonómica para apps.

```mermaid
flowchart LR
    App[apps/mobile] --> Provider[CogniLearnProvider]
    Provider --> Hooks[useCogniLearn hooks]
    Hooks --> Facade[CogniLearnFacade]
    Facade --> Core[core/* engines]
    Facade --> Platform[Platform Adapters]
    Platform --> SQLite[expo-sqlite]
    Platform --> FS[expo-file-system]
    Platform --> LLM[llama.cpp native]
```

### 6.2 `sdk/react-native` — API Pública

```typescript
// sdk/react-native/src/index.ts

export interface CogniLearnConfig {
  dbPath: string;
  modelsDir: string;
  packsDir: string;
  defaultModelId: string;
  encryptionKey?: Uint8Array;
  onBootstrapProgress?: (phase: BootstrapPhase) => void;
}

export type BootstrapPhase =
  | 'migrations'
  | 'stores'
  | 'model_check'
  | 'ready';

export interface CogniLearnFacade {
  learning: LearningEnginePort;
  memory: MemoryEnginePort;
  content: ContentEnginePort;
  rag: RagEnginePort;
  analytics: AnalyticsPort;
  ai: AiRuntimePort;
  twin: DigitalTwinPort;
  bootstrap(): Promise<Result<void>>;
  shutdown(): Promise<void>;
}

export function createCogniLearn(config: CogniLearnConfig): CogniLearnFacade;

// React bindings
export interface CogniLearnProviderProps {
  config: CogniLearnConfig;
  children: React.ReactNode;
}

export function CogniLearnProvider(props: CogniLearnProviderProps): JSX.Element;
export function useCogniLearn(): CogniLearnFacade;
export function useSession(lessonId?: string): UseSessionResult;
export function useDueReviews(): UseQueryResult<MemoryRecord[]>;
export function useDailyStats(days?: number): UseQueryResult<DailyStats[]>;
```

### 6.3 `sdk/node` — API Pública

```typescript
export interface CogniLearnCliConfig extends CogniLearnConfig {
  headless: boolean;
}

export function createCogniLearnCli(config: CogniLearnCliConfig): CogniLearnFacade;

// Comandos CLI (futuro)
export interface PackCommands {
  validate(path: string): Promise<Result<KnowledgePackManifest>>;
  install(path: string): Promise<InstallResult>;
  list(): Promise<InstalledPack[]>;
}
```

### 6.4 Regra de Importação

```typescript
// ✅ Permitido em apps/mobile
import { CogniLearnProvider, useSession } from '@cognilearn/sdk-react-native';
import { colors } from '@cognilearn/ui-tokens';

// ❌ Proibido
import { MemoryEnginePort } from '@cognilearn/memory-engine';
import { drizzle } from 'drizzle-orm';
```

---

## 7. Knowledge Packs

### 7.1 Anatomia de um Pack

```
knowledge-packs/english/
├── manifest.json           # Metadados + curriculum
├── content/
│   ├── lessons/
│   │   ├── L001-intro.md
│   │   └── L002-past-simple.md
│   ├── exercises/
│   │   └── L002-exercises.json
│   └── glossary.json
├── media/
│   └── illustrations/
├── indices/                # Gerado na instalação
│   └── .gitkeep
└── package.json            # @cognilearn/pack-english
```

### 7.2 Manifest (Schema v1)

```typescript
export interface PackManifestV1 {
  schemaVersion: 1;
  id: 'english' | 'aws' | 'nodejs' | 'ai' | 'architecture';
  version: string;
  name: string;
  description: string;
  locale: string;
  level: string;
  estimatedSizeMb: number;
  prerequisites: PackId[];
  curriculum: {
    units: Unit[];
  };
  assets: {
    path: string;
    sha256: string;
  }[];
}
```

### 7.3 Ciclo de Vida do Pack

```mermaid
stateDiagram-v2
    [*] --> Available: pack no bundle/CDN
    Available --> Downloading: utilizador selecciona
    Downloading --> Validating: download completo
    Validating --> Installing: checksum OK
    Validating --> Error: checksum fail
    Installing --> Indexing: ficheiros copiados
    Indexing --> Ready: RAG index built
    Ready --> Active: seleccionado pelo planner
    Active --> Ready: desactivado
    Ready --> Uninstalled: utilizador remove
    Uninstalled --> [*]
```

### 7.4 Extensão: Novo Pack

1. Criar pasta `knowledge-packs/<domain>/`
2. Authoring conforme `knowledge-packs/_schema/`
3. Registar em `content-engine` allowed packs
4. Adicionar card UI em SCR-006 / SCR-017
5. Testes de integração M11 com fixtures do pack

**Invariante F2-03**: Packs nunca contêm código executável — apenas assets + JSON + MD.

---

## 8. Camada Apps

### 8.1 `apps/mobile` — Responsabilidades

| Responsabilidade | Onde |
|------------------|------|
| Renderização UI | `screens/`, `components/` |
| Navegação | `navigation/` ou Expo Router |
| Tema | `theme/` ← tokens M09 |
| Estado UI local | Zustand (settings, onboarding) |
| Estado servidor local | TanStack Query + SDK |
| Platform specifics | `platform/` (biometrics, notifications) |

### 8.2 O que Apps **não** fazem

- SQL directo ou Drizzle
- Chamadas llama.cpp
- Lógica de mastery ou SM-2
- Chunking ou embeddings
- Orquestração multi-agent

### 8.3 Composição Root

```typescript
// apps/mobile/src/App.tsx (conceptual)

export function App() {
  return (
    <SafeAreaProvider>
      <ThemeProvider>
        <QueryProvider>
          <CogniLearnProvider config={cogniLearnConfig}>
            <AuthProvider>
              <RootNavigator />
            </AuthProvider>
          </CogniLearnProvider>
        </QueryProvider>
      </ThemeProvider>
    </SafeAreaProvider>
  );
}
```

---

## 9. Pontos de Extensão

### 9.1 Tabela de Extension Points

| ID | Ponto | Interface | Caso de uso |
|----|-------|-----------|-------------|
| EP-01 | Runtime IA | `AiRuntimePort` | Trocar llama.cpp por CoreML |
| EP-02 | Embeddings | `EmbeddingProvider` | Modelo embedding local alternativo |
| EP-03 | Agentes | `AgentPort` | Agente custom de domínio |
| EP-04 | Planner | `PlannerStrategy` | Algoritmo de scheduling alternativo |
| EP-05 | Analytics sink | `AnalyticsSink` | Export CSV custom |
| EP-06 | Auth | `AuthAdapter` | PIN, biometria, futuro SSO |
| EP-07 | Pack format | `PackValidator` | Novo schema v2 |
| EP-08 | UI theme | `ThemeExtension` | White-label por produto |

### 9.2 Registo de Plugins (Futuro)

```typescript
export interface CogniLearnPlugin {
  id: string;
  version: string;
  register(container: DIContainer): void;
}

export interface DIContainer {
  registerAgent(agent: AgentPort): void;
  registerPlannerStrategy(strategy: PlannerStrategy): void;
  override<T>(token: symbol, impl: T): void;
}
```

### 9.3 White-Label de Produto

Novo produto = combinação de:

1. Shell app (`apps/<product>/`) com branding
2. Subset de packs autorizados
3. Config SDK (`defaultModelId`, `packsDir`)
4. Tokens UI override via `ThemeExtension`

---

## 10. Persistência e Infraestrutura Local

### 10.1 Stores

| Store | Tecnologia | Conteúdo |
|-------|------------|----------|
| Relacional | SQLite + Drizzle | learners, sessions, memories, analytics |
| Vector | sqlite-vec / custom | embeddings RAG |
| Key-value | MMKV | settings, onboarding flags, download state |
| Ficheiros | expo-file-system | GGUF, packs, backups |

### 10.2 Diagrama de Persistência

```mermaid
erDiagram
    LEARNERS ||--o{ SESSIONS : has
    SESSIONS ||--o{ EXERCISE_ATTEMPTS : contains
    LEARNERS ||--o{ MEMORIES : owns
    LEARNERS ||--|| DIGITAL_TWINS : has
    PACKS ||--o{ LESSONS : contains
    LESSONS ||--o{ EXERCISES : contains
    LEARNERS ||--o{ ANALYTICS_EVENTS : generates
```

Ver M02 para DDL completo.

---

## 11. Build, CI e Qualidade

### 11.1 Pipeline Turborepo

```json
{
  "tasks": {
    "build": { "dependsOn": ["^build"], "outputs": ["dist/**"] },
    "test": { "dependsOn": ["^build"] },
    "typecheck": { "dependsOn": ["^build"] },
    "lint": {},
    "validate:deps": { "cache": false }
  }
}
```

### 11.2 Gates de CI

| Gate | Ferramenta | Falha se |
|------|------------|----------|
| Dependências | dependency-cruiser | import ilegal |
| Tipos | tsc --noEmit | any em navigation/types |
| Testes core | vitest | coverage domínio < 80% |
| Tokens | validate-tokens | JSON inválido |
| Packs | pack-lint | manifest inválido |

---

## 12. Segurança e Privacidade (Resumo)

| Aspecto | Decisão |
|---------|---------|
| Dados | 100% local |
| Encriptação | SQLCipher opcional (M13) |
| PIN | bcrypt no MMKV encriptado |
| Backups | Export encriptado AES-256 |
| Rede | Apenas download modelo/pack |

---

## 13. NFRs do Framework

| ID | Requisito | Target |
|----|-----------|--------|
| NFR-FW-01 | Bootstrap cold | < 3s sem LLM |
| NFR-FW-02 | Load LLM | < 15s dispositivo médio |
| NFR-FW-03 | Inferência first token | < 1s |
| NFR-FW-04 | Index pack 50MB | < 60s |
| NFR-FW-05 | RAM peak com Qwen3 4B | < 4GB |
| NFR-FW-06 | Tamanho core bundle (sem modelo) | < 15MB |

---

## 14. Ordem de Implementação

```mermaid
graph TD
    S[core/shared] --> DB[SQLite + Drizzle M02]
    DB --> MEM[memory-engine]
    DB --> AN[analytics]
    S --> AIR[ai-runtime M07]
    S --> CE[content-engine]
    CE --> RAG[rag-engine M06]
    MEM --> DT[digital-twin]
    MEM --> PL[planner]
    PL --> LE[learning-engine M05]
    RAG --> AG[agents M08]
    AIR --> AG
    LE --> AG
    LE --> SDK[sdk/react-native]
    SDK --> APP[apps/mobile M09]
    CE --> KP[knowledge-packs M10]
```

Ver também `CogniLearnOS_Part2_Architecture/10_Implementation_Order.md`.

---

## 15. Critérios de Aceite

| ID | Critério | Verificação |
|----|----------|-------------|
| AC-FW-00-01 | Grafo de dependências documentado e validado em CI | dependency-cruiser |
| AC-FW-00-02 | Cada pacote core tem secção API pública neste doc | Revisão |
| AC-FW-00-03 | Apps não importam core directamente | dependency-cruiser |
| AC-FW-00-04 | SDK expõe `CogniLearnFacade` unificado | tsc + testes integração |
| AC-FW-00-05 | Novo pack instalável sem alterar learning-engine | teste E2E pack |
| AC-FW-00-06 | 7 agentes registados em `AgentRegistry` | unit test registry |
| AC-FW-00-07 | Extension points EP-01 a EP-08 documentados | Revisão doc |
| AC-FW-00-08 | Diagramas Mermaid renderizam em GitLab | CI markdown lint |

---

## 16. Referências Cruzadas

| Documento | Relação |
|-----------|---------|
| `CogniLearnOS_Part2_Architecture/01_Architecture_Overview.md` | Visão Fase 1 |
| `CogniLearnOS_Part2_Architecture/02_Monorepo.md` | Estrutura packages Fase 1 |
| `CogniLearnOS_Part2_Architecture/07_Dependency_Rules.md` | Regras detalhadas |
| `phase2/M01_Domain_Model/` | Entidades e agregados |
| `phase2/M02_SQLite_Design/` | Schema |
| `phase2/M07_AI_Runtime/` | ai-runtime detalhe |
| `phase2/M08_Multi_Agent/` | Agentes |
| `phase2/M09_UI_Specification/` | UI mobile |
| `phase2/M10_Knowledge_Packs/` | Authoring packs |

---

## 17. Glossário

| Termo | Definição |
|-------|-----------|
| Engine | Pacote core com bounded context DDD |
| Pack | Pacote de conteúdo pedagógico instalável |
| Facade | API unificada do SDK |
| Agent | Componente IA especializado invocado pelo learning-engine |
| Port | Interface hexagonal para adapter |
| Twin | Representação computacional do aprendiz |

---

## 18. Histórico de Versões

| Versão | Data | Alterações |
|--------|------|------------|
| 1.0.0 | 2025-06 | Versão inicial Fase 2 |

---

*Documento fundacional — todos os módulos M01–M15 assumem esta arquitetura.*
