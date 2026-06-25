# M03 — Digital Twin (Gêmeo Digital Cognitivo)

> **Módulo:** M03 · **Fase:** 2 — Engenharia Completa
> **Versão:** 1.0.0 · **Última actualização:** Junho 2025
> **Estado:** 🟢 Especificação de referência para implementação
> **Pacote alvo:** `core/digital-twin/`

---

## 1. Objetivo e Escopo

### 1.1 Objetivo

Este módulo especifica o **Digital Twin** do CogniLearn OS na Fase 2: uma **vista materializada** do estado cognitivo de cada aprendiz, composta por **cinco vetores matemáticos** actualizáveis incrementalmente, optimizada para consulta por agentes (M08), Learning Engine (M05) e UI (M09).

O Digital Twin **não é memória** — é uma **projeção derivada** de memórias (M04), sessões, reviews, metas e sinais comportamentais, com fórmulas explícitas, invariantes verificáveis e contratos TypeScript implementáveis em `core/digital-twin/`.

### 1.2 Escopo

| Incluído | Excluído |
|----------|----------|
| Modelo cognitivo unificado (5 vetores) | DDL SQLite completo (→ M02) |
| Algoritmos de actualização incremental | Consolidação de memória (→ M04) |
| Fórmulas de decay, EMA, calibração | Planeamento de sessão (→ M05) |
| Contratos `DigitalTwinPort` | Prompts de agentes (→ M08) |
| Critérios de aceite AC-M03-* | Wireframes (→ M09) |

### 1.3 Público-alvo

| Papel | Documentos prioritários |
|-------|------------------------|
| Backend Engineer | 02, 03, 04 — algoritmos e implementação |
| AI Engineer | 00, 01, 05 — snapshot para prompts |
| Data / Analytics | 03–07 — fórmulas e KPIs derivados |
| Cursor Agent | **Todos** — implementação `core/digital-twin/` |

## 2. Contexto — Fase 1 → Fase 2

A Fase 1 definiu o Digital Twin como dimensões agregadas em [06_Digital_Twin.md](../../CogniLearnOS_Part4_Memory_Engine/06_Digital_Twin.md). A Fase 2 **formaliza** cada dimensão como **vetor** com:

- Representação em array tipado (`Float32Array` ou `Record<ConceptId, number>`)
- Regras de actualização com pseudocódigo e TypeScript de referência
- Decaimento temporal explícito (half-life por vector)
- Critérios de aceite testáveis

| Fase 1 | Fase 2 M03 | Evolução |
|--------|------------|----------|
| `MasteryDimension` | Vetor $\mathbf{m}$ | Fórmula BKT + EMA por conceito |
| `LearningSpeedDimension` | Vetor $\mathbf{l}$ | Pace relativo, aceleração, baseline |
| `ConfidenceDimension` | Vetor $\mathbf{c}$ | Calibração Brier, gap mastery |
| `MotivationDimension` | Vetor $\mathbf{o}$ | Streak, dropout risk, triggers |
| *(novo)* | Vetor $\mathbf{i}$ | Interesse por domínio/tópico |
| `refresh()` monolítico | Pipeline por evento | Handlers isolados, idempotentes |

**Invariante M03-00**: O twin é **eventualmente consistente** com as fontes — tolerância máxima de 5s entre evento e projeção actualizada (offline, single-device).

## 3. Índice de Documentos

| # | Documento | Conteúdo | Linhas alvo |
|---|-----------|----------|-------------|
| 00 | **README** (este ficheiro) | Índice, arquitectura, API pública | 400+ |
| 01 | [01_Cognitive_Model.md](./01_Cognitive_Model.md) | Modelo unificado, espaço de estados, composição | 500+ |
| 02 | [02_Knowledge_Update.md](./02_Knowledge_Update.md) | Pipeline de actualização, handlers, idempotência | 500+ |
| 03 | [03_Mastery_Vector.md](./03_Mastery_Vector.md) | Fórmulas BKT, EMA, agregação global | 500+ |
| 04 | [04_Learning_Vector.md](./04_Learning_Vector.md) | Pace, aceleração, time-to-mastery | 500+ |
| 05 | [05_Confidence_Vector.md](./05_Confidence_Vector.md) | Calibração, over/under-confidence | 500+ |
| 06 | [06_Motivation_Vector.md](./06_Motivation_Vector.md) | Streak, engagement, dropout risk | 500+ |
| 07 | [07_Interest_Vector.md](./07_Interest_Vector.md) | Curiosidade, exploração, decay de interesse | 500+ |

## 4. Arquitectura do Pacote

```mermaid
flowchart TB
    subgraph Sources["Fontes de Verdade"]
        MEM[Memory Engine M04]
        SESS[Sessions]
        REV[Reviews SM-2]
        GOAL[Goals]
        REFL[Reflection Reports]
    end

    subgraph Core["core/digital-twin"]
        BUS[TwinEventSubscriber]
        PIPE[UpdatePipeline]
        VEC[VectorComputers]
        SNAP[SnapshotBuilder]
        REPO[TwinRepository]
    end

    subgraph Consumers["Consumidores"]
        LE[M05 Learning Engine]
        AG[M08 Agents]
        UI[M09 Dashboard]
        AN[M11 Analytics]
    end

    MEM --> BUS
    SESS --> BUS
    REV --> BUS
    GOAL --> BUS
    REFL --> BUS
    BUS --> PIPE
    PIPE --> VEC
    VEC --> REPO
    REPO --> SNAP
    SNAP --> LE
    SNAP --> AG
    SNAP --> UI
    REPO --> AN
```

### 4.1 Estrutura de pastas

```
core/digital-twin/
├── src/
│   ├── domain/
│   │   ├── DigitalTwin.ts           # Agregado read-model
│   │   ├── vectors/
│   │   │   ├── MasteryVector.ts
│   │   │   ├── LearningVector.ts
│   │   │   ├── ConfidenceVector.ts
│   │   │   ├── MotivationVector.ts
│   │   │   └── InterestVector.ts
│   │   ├── events/
│   │   │   └── TwinDomainEvents.ts
│   │   └── invariants/
│   │       └── TwinInvariants.ts
│   ├── application/
│   │   ├── DigitalTwinService.ts
│   │   ├── UpdatePipeline.ts
│   │   ├── handlers/
│   │   │   ├── SessionCompletedHandler.ts
│   │   │   ├── AttemptHandler.ts
│   │   │   └── ...
│   │   └── SnapshotBuilder.ts
│   ├── infrastructure/
│   │   ├── SqliteTwinRepository.ts
│   │   └── TwinSummaryCompressor.ts
│   └── ports/
│       └── DigitalTwinPort.ts
└── tests/
    ├── unit/vectors/
    └── integration/pipeline/
```

## 5. Os Cinco Vetores Cognitivos

| Vetor | Símbolo | Dimensão | Intervalo | Documento |
|-------|---------|----------|-----------|-----------|
| **Mastery** | $\mathbf{m}$ | $|C|$ conceitos | $[0,1]^{|C|}$ | [03_Mastery_Vector.md](./03_Mastery_Vector.md) |
| **Learning** | $\mathbf{l}$ | escalar + derivados | pace $\in \mathbb{R}^+$ | [04_Learning_Vector.md](./04_Learning_Vector.md) |
| **Confidence** | $\mathbf{c}$ | $|C|$ + calibração | $[0,1]^{|C|}$ | [05_Confidence_Vector.md](./05_Confidence_Vector.md) |
| **Motivation** | $\mathbf{o}$ | escalar + triggers | $[0,1]$ | [06_Motivation_Vector.md](./06_Motivation_Vector.md) |
| **Interest** | $\mathbf{i}$ | $|D|$ domínios + tópicos | $[0,1]^{|D|}$ | [07_Interest_Vector.md](./07_Interest_Vector.md) |

O conjunto unificado forma o **estado cognitivo** $\mathbf{s}_t$:

$$
\mathbf{s}_t = \langle \mathbf{m}_t, \mathbf{l}_t, \mathbf{c}_t, \mathbf{o}_t, \mathbf{i}_t \rangle
$$

Persistido em `digital_twins.data` (JSON) conforme [M02](../M02_SQLite_Design/00_README.md).

## 6. Contrato Principal — DigitalTwinPort

```typescript
import type { LearnerId, ConceptId, PackId } from '@cognilearn/shared';

/** API pública do pacote — consumida via SDK */
export interface DigitalTwinPort {
  /** Obtém twin completo (deserializado de SQLite) */
  getTwin(learnerId: LearnerId): Promise<DigitalTwin>;

  /** Snapshot compacto para injecção em prompts (<800 tokens) */
  getSnapshot(learnerId: LearnerId): Promise<DigitalTwinSnapshot>;

  /** Processa evento de domínio e actualiza vetores afectados */
  applyEvent(event: TwinUpdateEvent): Promise<DigitalTwin>;

  /** Refresh completo (recomputação a partir de fontes) */
  refresh(learnerId: LearnerId, trigger: TwinRefreshTrigger): Promise<DigitalTwin>;

  /** Inicialização pós-diagnóstico */
  createFromDiagnostic(
    learnerId: LearnerId,
    result: DiagnosticResult,
  ): Promise<DigitalTwin>;
}

export interface DigitalTwin {
  readonly learnerId: LearnerId;
  readonly version: number;
  readonly updatedAt: string;

  readonly vectors: CognitiveVectorBundle;
  readonly knowledgeMap: KnowledgeMapSnapshot;
  readonly meta: TwinMetadata;

  /** Resumo pré-computado para LLM */
  readonly summary: string;
}

export interface CognitiveVectorBundle {
  mastery: MasteryVectorState;
  learning: LearningVectorState;
  confidence: ConfidenceVectorState;
  motivation: MotivationVectorState;
  interest: InterestVectorState;
}

export type TwinRefreshTrigger =
  | 'session.completed'
  | 'reflection.completed'
  | 'consolidation.complete'
  | 'manual'
  | 'scheduled.nightly';

export type TwinUpdateEvent =
  | { type: 'session.completed'; payload: SessionCompletedPayload }
  | { type: 'exercise.attempted'; payload: AttemptPayload }
  | { type: 'review.completed'; payload: ReviewCompletedPayload }
  | { type: 'reflection.completed'; payload: ReflectionPayload }
  | { type: 'streak.updated'; payload: StreakPayload }
  | { type: 'goal.updated'; payload: GoalUpdatedPayload };
```

## 7. Pipeline de Actualização (visão geral)

```mermaid
sequenceDiagram
    participant EB as EventBus
    participant SUB as TwinEventSubscriber
    participant PIPE as UpdatePipeline
    participant H as Handlers
    participant V as VectorComputers
    participant R as TwinRepository

    EB->>SUB: DomainEventEnvelope
    SUB->>PIPE: TwinUpdateEvent (normalizado)
    PIPE->>PIPE: dedupe by eventId
    PIPE->>H: dispatch por type
    H->>V: computeDelta / applyDecay
    V-->>H: VectorDelta
    H->>PIPE: merge deltas
    PIPE->>PIPE: enforce invariants
    PIPE->>R: upsert(version+1)
    R-->>EB: twin.updated
```

Detalhe completo: [02_Knowledge_Update.md](./02_Knowledge_Update.md).

| Evento de domínio | Handler | Vetores afectados | Prioridade |
|-------------------|---------|-------------------|------------|
| `session.completed` | `SessionCompletedHandler` | m, l, c, o | Alta |
| `exercise.attempted` | `AttemptHandler` | m, c | Alta |
| `review.completed` | `ReviewCompletedHandler` | m, l | Média |
| `reflection.completed` | `ReflectionHandler` | m, o, i | Média |
| `memory.consolidated` | `ConsolidationHandler` | m, i | Baixa |
| `goal.updated` | `GoalHandler` | o, i | Baixa |
| `streak.updated` | `StreakHandler` | o | Média |
| `pack.explored` | `ExplorationHandler` | i | Baixa |

## 8. Utilitários Matemáticos Partilhados

```typescript
/** Restringe valor ao intervalo unitário fechado */
export function clamp01(x: number): number {
  if (Number.isNaN(x)) return 0;
  return Math.min(1, Math.max(0, x));
}

/** Média ponderada com protecção contra divisão por zero */
export function weightedMean(
  values: number[],
  weights: number[],
): number {
  if (values.length === 0) return 0;
  let num = 0;
  let den = 0;
  for (let k = 0; k < values.length; k++) {
    const w = Math.max(0, weights[k] ?? 0);
    num += values[k] * w;
    den += w;
  }
  return den === 0 ? 0 : num / den;
}

/** Decaimento exponencial temporal */
export function expDecay(
  value: number,
  daysSince: number,
  halfLifeDays: number,
): number {
  const lambda = Math.LN2 / Math.max(1e-6, halfLifeDays);
  return value * Math.exp(-lambda * Math.max(0, daysSince));
}
```

## 9. Persistência (M02)

```sql
-- Tabela principal (ver M02 para DDL completo)
CREATE TABLE digital_twins (
  learner_id TEXT PRIMARY KEY,
  version INTEGER NOT NULL DEFAULT 1,
  data TEXT NOT NULL,        -- JSON: DigitalTwin serializado
  summary TEXT NOT NULL,     -- texto compacto <800 tokens
  updated_at INTEGER NOT NULL
);
```

Serialização JSON:

```typescript
export interface SerializedTwin {
  schemaVersion: '2.0.0';
  learnerId: string;
  version: number;
  vectors: {
    mastery: { byConcept: Record<string, number>; global: number; meta: object };
    learning: LearningVectorState;
    confidence: { byConcept: Record<string, number>; global: number; calibration: number };
    motivation: MotivationVectorState;
    interest: { byDomain: Record<string, number>; byTopic: Record<string, number> };
  };
  knowledgeMap: KnowledgeMapSnapshot;
  meta: TwinMetadata;
}
```

**Invariante M03-P01**: `version` incrementa monotonicamente (trigger SQLite INV-DB-04).

## 10. Snapshot para Agentes

```typescript
export interface DigitalTwinSnapshot {
  learnerId: LearnerId;
  summary: string;
  mastery: {
    global: number;
    weakestConcepts: ConceptId[];
    strongestConcepts: ConceptId[];
    trend: TrendDirection;
  };
  learning: {
    relativePace: number;
    paceTrend: PaceTrend;
  };
  confidence: {
    global: number;
    calibration: number;
    miscalibratedConcepts: ConceptId[];
  };
  motivation: {
    score: number;
    streakDays: number;
    riskOfDropout: number;
  };
  interest: {
    topDomains: string[];
    explorationAppetite: number;
  };
  operational: {
    reviewsDue: number;
    activeErrors: number;
    activeGoal: string | null;
  };
}
```

O `SnapshotBuilder` selecciona subconjunto mínimo para prompts Teacher/Planner (M08).

## 11. Tabelas de Decisão

### 11.1 Incremental vs refresh completo

| Situação | Estratégia | Latência alvo |
|----------|------------|---------------|
| `exercise.attempted` | Incremental (handler) | < 50ms |
| `session.completed` | Incremental + decay batch | < 200ms |
| `consolidation.complete` | Refresh parcial (m, i) | < 500ms |
| Corrupção detectada | Refresh completo | < 2s |
| Migração schema | Refresh completo todos learners | offline job |

### 11.2 Representação interna do vetor

| Critério | `Record<ConceptId, number>` | `Float32Array` indexado |
|----------|------------------------------|-------------------------|
| Packs pequenos (<500 conceitos) | ✅ Preferido | Opcional |
| Packs grandes (>2000) | Memória alta | ✅ Preferido |
| Serialização JSON | Nativa | Requer índice sidecar |
| Lookup O(1) | Sim | Sim |

**Decisão Fase 2**: `Record` para MVP English pack; interface abstracta permite swap.

## 12. Invariantes do Módulo

| ID | Invariante | Verificação |
|----|------------|-------------|
| INV-M03-01 | $\forall k: \mathbf{m}_k, \mathbf{c}_k, \mathbf{i}_k \in [0,1]$ | `clamp01` em cada update |
| INV-M03-02 | `version` estritamente crescente | DB trigger + test |
| INV-M03-03 | `summary` regenerado a cada write | SnapshotBuilder |
| INV-M03-04 | Eventos processados idempotentemente | `eventId` dedup store |
| INV-M03-05 | Decay nunca aumenta mastery sem evidência | Unit test |
| INV-M03-06 | `global` = agregação documentada, não média simples | Fórmula §03 |
| INV-M03-07 | Twin não muta fontes (memória/sessão) | Arch test |
| INV-M03-08 | `dataQualityScore` ∈ [0,1] reflecte cobertura | `assessDataQuality()` |
| INV-M03-09 | Offline: zero chamadas rede no pipeline | Lint import |
| INV-M03-10 | Schema semver em `SerializedTwin` | Migration test |

## 13. Critérios de Aceite — M03 README

| ID | Critério | Verificação |
|----|----------|-------------|
| AC-M03-00-01 | README lista 7 documentos e 5 vetores | Review doc |
| AC-M03-00-02 | `DigitalTwinPort` exportado em `core/digital-twin` | `tsc --noEmit` |
| AC-M03-00-03 | Diagrama Mermaid cobre fontes e consumidores | Visual review |
| AC-M03-00-04 | Eventos mapeados a handlers e vetores | Tabela §7 |
| AC-M03-00-05 | Invariantes INV-M03-01 a INV-M03-10 documentadas | Constraint tests |
| AC-M03-00-06 | Cross-ref Fase 1 `06_Digital_Twin.md` presente | Link check |
| AC-M03-00-07 | Cross-ref M02 persistência alinhada | Schema diff |
| AC-M03-00-08 | Snapshot < 800 tokens em fixture típico | Token count test |
| AC-M03-00-09 | Pipeline idempotente com mesmo `eventId` | Integration test |
| AC-M03-00-10 | `createFromDiagnostic` produz twin válido | Onboarding E2E |

## 14. Rastreabilidade RF

| Requisito Fase 1 | Implementação M03 |
|------------------|-------------------|
| RF-008 Digital Twin | 5 vetores + snapshot |
| RF-007 Mastery tracking | Vetor $\mathbf{m}$ |
| RF-012 Adaptação | Vetores $\mathbf{l}$, $\mathbf{c}$ para ZDP |
| RF-015 Motivação | Vetor $\mathbf{o}$ |
| RF-018 Personalização | Vetor $\mathbf{i}$ + preferências derivadas |

## 15. Testes

```bash
# Unit — vetores
pnpm --filter @cognilearn/digital-twin test -- --grep "vector"

# Integration — pipeline
pnpm --filter @cognilearn/digital-twin test:integration -- --grep "pipeline"

# Property-based — invariantes
pnpm --filter @cognilearn/digital-twin test -- --grep "invariant"
```

| Fixture | Descrição |
|---------|-----------|
| `twin-empty.json` | Pós-onboarding sem sessões |
| `twin-active.json` | 30 sessões, todos vetores preenchidos |
| `twin-stale.json` | 14 dias sem actividade (decay) |
| `twin-corrupt.json` | Valores fora de [0,1] para teste recovery |

## 16. Glossário

| Termo PT | Termo EN | Definição |
|----------|----------|-----------|
| Gêmeo digital | Digital Twin | Projeção materializada do estado cognitivo |
| Vetor de domínio | Domain vector | Array de scores por conceito/domínio |
| Decaimento | Decay | Redução temporal sem reforço |
| EMA | Exponential Moving Average | Média móvel exponencial |
| BKT | Bayesian Knowledge Tracing | Modelo probabilístico de mastery |
| Calibração | Calibration | Alinhamento confiança vs performance |
| Snapshot | Snapshot | Subconjunto serializado para LLM |
| Projeção | Projection | Read-model derivado de eventos |

## 17. Referências Cruzadas

| Documento | Relação |
|-----------|---------|
| [06_Digital_Twin.md (Fase 1)](../../CogniLearnOS_Part4_Memory_Engine/06_Digital_Twin.md) | Baseline conceptual |
| [M01 Domain Model](../M01_Domain_Model/00_README.md) | Entidades `Learner`, eventos |
| [M02 SQLite Design](../M02_SQLite_Design/00_README.md) | Tabela `digital_twins` |
| [M04 Memory Engine](../M04_Memory_Engine/00_README.md) | Fonte episódica/semântica |
| [M05 Learning Engine](../M05_Learning_Engine/00_README.md) | Consumidor principal |
| [M08 Multi-Agent](../M08_Multi_Agent/00_README.md) | Snapshot em prompts |
| [M11 Testing](../M11_Testing/00_README.md) | Fixtures e benchmarks |

## 18. Changelog

| Versão | Data | Alterações |
|--------|------|------------|
| 1.0.0 | 2025-06 | Versão inicial Fase 2 — 5 vetores formalizados |
| 0.9.0 | 2025-05 | Rascunho interno baseado em Fase 1 |

## 19.1. Notas de implementação — Sprint 1

Durante a implementação do sprint 1 em `core/digital-twin/`, validar:

1. Handlers registados no `UpdatePipeline` correspondem à tabela de eventos (§7).
2. Testes unitários cobrem `clamp01`, `weightedMean`, `expDecay` com edge cases (NaN, pesos zero).
3. Integração com `EventBus` de `core/shared` — envelope `schemaVersion >= 1`.
4. Repository usa transacção SQLite: read → compute → write atómico.
5. `TwinSummaryCompressor` produz texto legível em PT ou EN conforme `learner.locale`.

```typescript
// Exemplo: registo de handler no bootstrap
export function registerTwinHandlers(
  pipeline: UpdatePipeline,
  deps: TwinHandlerDeps,
): void {
  pipeline.on('session.completed', new SessionCompletedHandler(deps));
  pipeline.on('exercise.attempted', new AttemptHandler(deps));
  pipeline.on('review.completed', new ReviewCompletedHandler(deps));
  pipeline.on('reflection.completed', new ReflectionHandler(deps));
  pipeline.on('streak.updated', new StreakHandler(deps));
  pipeline.on('goal.updated', new GoalHandler(deps));
}
```

**Checklist Cursor Agent (sprint 1)**:

- [ ] `pnpm test` verde no pacote `digital-twin`
- [ ] Nenhum import de `apps/*` ou `sdk/*` em `core/digital-twin`
- [ ] Cobertura ≥ 85% em `src/domain/vectors/`
- [ ] Documentação AC-M03-* referenciada nos testes via `describe('AC-M03-...')`


## 19.2. Notas de implementação — Sprint 2

Durante a implementação do sprint 2 em `core/digital-twin/`, validar:

1. Handlers registados no `UpdatePipeline` correspondem à tabela de eventos (§7).
2. Testes unitários cobrem `clamp01`, `weightedMean`, `expDecay` com edge cases (NaN, pesos zero).
3. Integração com `EventBus` de `core/shared` — envelope `schemaVersion >= 1`.
4. Repository usa transacção SQLite: read → compute → write atómico.
5. `TwinSummaryCompressor` produz texto legível em PT ou EN conforme `learner.locale`.

```typescript
// Exemplo: registo de handler no bootstrap
export function registerTwinHandlers(
  pipeline: UpdatePipeline,
  deps: TwinHandlerDeps,
): void {
  pipeline.on('session.completed', new SessionCompletedHandler(deps));
  pipeline.on('exercise.attempted', new AttemptHandler(deps));
  pipeline.on('review.completed', new ReviewCompletedHandler(deps));
  pipeline.on('reflection.completed', new ReflectionHandler(deps));
  pipeline.on('streak.updated', new StreakHandler(deps));
  pipeline.on('goal.updated', new GoalHandler(deps));
}
```

**Checklist Cursor Agent (sprint 2)**:

- [ ] `pnpm test` verde no pacote `digital-twin`
- [ ] Nenhum import de `apps/*` ou `sdk/*` em `core/digital-twin`
- [ ] Cobertura ≥ 85% em `src/domain/vectors/`
- [ ] Documentação AC-M03-* referenciada nos testes via `describe('AC-M03-...')`


## 19.3. Notas de implementação — Sprint 3

Durante a implementação do sprint 3 em `core/digital-twin/`, validar:

1. Handlers registados no `UpdatePipeline` correspondem à tabela de eventos (§7).
2. Testes unitários cobrem `clamp01`, `weightedMean`, `expDecay` com edge cases (NaN, pesos zero).
3. Integração com `EventBus` de `core/shared` — envelope `schemaVersion >= 1`.
4. Repository usa transacção SQLite: read → compute → write atómico.
5. `TwinSummaryCompressor` produz texto legível em PT ou EN conforme `learner.locale`.

```typescript
// Exemplo: registo de handler no bootstrap
export function registerTwinHandlers(
  pipeline: UpdatePipeline,
  deps: TwinHandlerDeps,
): void {
  pipeline.on('session.completed', new SessionCompletedHandler(deps));
  pipeline.on('exercise.attempted', new AttemptHandler(deps));
  pipeline.on('review.completed', new ReviewCompletedHandler(deps));
  pipeline.on('reflection.completed', new ReflectionHandler(deps));
  pipeline.on('streak.updated', new StreakHandler(deps));
  pipeline.on('goal.updated', new GoalHandler(deps));
}
```

**Checklist Cursor Agent (sprint 3)**:

- [ ] `pnpm test` verde no pacote `digital-twin`
- [ ] Nenhum import de `apps/*` ou `sdk/*` em `core/digital-twin`
- [ ] Cobertura ≥ 85% em `src/domain/vectors/`
- [ ] Documentação AC-M03-* referenciada nos testes via `describe('AC-M03-...')`


## 19.4. Notas de implementação — Sprint 4

Durante a implementação do sprint 4 em `core/digital-twin/`, validar:

1. Handlers registados no `UpdatePipeline` correspondem à tabela de eventos (§7).
2. Testes unitários cobrem `clamp01`, `weightedMean`, `expDecay` com edge cases (NaN, pesos zero).
3. Integração com `EventBus` de `core/shared` — envelope `schemaVersion >= 1`.
4. Repository usa transacção SQLite: read → compute → write atómico.
5. `TwinSummaryCompressor` produz texto legível em PT ou EN conforme `learner.locale`.

```typescript
// Exemplo: registo de handler no bootstrap
export function registerTwinHandlers(
  pipeline: UpdatePipeline,
  deps: TwinHandlerDeps,
): void {
  pipeline.on('session.completed', new SessionCompletedHandler(deps));
  pipeline.on('exercise.attempted', new AttemptHandler(deps));
  pipeline.on('review.completed', new ReviewCompletedHandler(deps));
  pipeline.on('reflection.completed', new ReflectionHandler(deps));
  pipeline.on('streak.updated', new StreakHandler(deps));
  pipeline.on('goal.updated', new GoalHandler(deps));
}
```

**Checklist Cursor Agent (sprint 4)**:

- [ ] `pnpm test` verde no pacote `digital-twin`
- [ ] Nenhum import de `apps/*` ou `sdk/*` em `core/digital-twin`
- [ ] Cobertura ≥ 85% em `src/domain/vectors/`
- [ ] Documentação AC-M03-* referenciada nos testes via `describe('AC-M03-...')`


## 19.5. Notas de implementação — Sprint 5

Durante a implementação do sprint 5 em `core/digital-twin/`, validar:

1. Handlers registados no `UpdatePipeline` correspondem à tabela de eventos (§7).
2. Testes unitários cobrem `clamp01`, `weightedMean`, `expDecay` com edge cases (NaN, pesos zero).
3. Integração com `EventBus` de `core/shared` — envelope `schemaVersion >= 1`.
4. Repository usa transacção SQLite: read → compute → write atómico.
5. `TwinSummaryCompressor` produz texto legível em PT ou EN conforme `learner.locale`.

```typescript
// Exemplo: registo de handler no bootstrap
export function registerTwinHandlers(
  pipeline: UpdatePipeline,
  deps: TwinHandlerDeps,
): void {
  pipeline.on('session.completed', new SessionCompletedHandler(deps));
  pipeline.on('exercise.attempted', new AttemptHandler(deps));
  pipeline.on('review.completed', new ReviewCompletedHandler(deps));
  pipeline.on('reflection.completed', new ReflectionHandler(deps));
  pipeline.on('streak.updated', new StreakHandler(deps));
  pipeline.on('goal.updated', new GoalHandler(deps));
}
```

**Checklist Cursor Agent (sprint 5)**:

- [ ] `pnpm test` verde no pacote `digital-twin`
- [ ] Nenhum import de `apps/*` ou `sdk/*` em `core/digital-twin`
- [ ] Cobertura ≥ 85% em `src/domain/vectors/`
- [ ] Documentação AC-M03-* referenciada nos testes via `describe('AC-M03-...')`


## 19.6. Notas de implementação — Sprint 6

Durante a implementação do sprint 6 em `core/digital-twin/`, validar:

1. Handlers registados no `UpdatePipeline` correspondem à tabela de eventos (§7).
2. Testes unitários cobrem `clamp01`, `weightedMean`, `expDecay` com edge cases (NaN, pesos zero).
3. Integração com `EventBus` de `core/shared` — envelope `schemaVersion >= 1`.
4. Repository usa transacção SQLite: read → compute → write atómico.
5. `TwinSummaryCompressor` produz texto legível em PT ou EN conforme `learner.locale`.

```typescript
// Exemplo: registo de handler no bootstrap
export function registerTwinHandlers(
  pipeline: UpdatePipeline,
  deps: TwinHandlerDeps,
): void {
  pipeline.on('session.completed', new SessionCompletedHandler(deps));
  pipeline.on('exercise.attempted', new AttemptHandler(deps));
  pipeline.on('review.completed', new ReviewCompletedHandler(deps));
  pipeline.on('reflection.completed', new ReflectionHandler(deps));
  pipeline.on('streak.updated', new StreakHandler(deps));
  pipeline.on('goal.updated', new GoalHandler(deps));
}
```

**Checklist Cursor Agent (sprint 6)**:

- [ ] `pnpm test` verde no pacote `digital-twin`
- [ ] Nenhum import de `apps/*` ou `sdk/*` em `core/digital-twin`
- [ ] Cobertura ≥ 85% em `src/domain/vectors/`
- [ ] Documentação AC-M03-* referenciada nos testes via `describe('AC-M03-...')`


## 19.7. Notas de implementação — Sprint 7

Durante a implementação do sprint 7 em `core/digital-twin/`, validar:

1. Handlers registados no `UpdatePipeline` correspondem à tabela de eventos (§7).
2. Testes unitários cobrem `clamp01`, `weightedMean`, `expDecay` com edge cases (NaN, pesos zero).
3. Integração com `EventBus` de `core/shared` — envelope `schemaVersion >= 1`.
4. Repository usa transacção SQLite: read → compute → write atómico.
5. `TwinSummaryCompressor` produz texto legível em PT ou EN conforme `learner.locale`.

```typescript
// Exemplo: registo de handler no bootstrap
export function registerTwinHandlers(
  pipeline: UpdatePipeline,
  deps: TwinHandlerDeps,
): void {
  pipeline.on('session.completed', new SessionCompletedHandler(deps));
  pipeline.on('exercise.attempted', new AttemptHandler(deps));
  pipeline.on('review.completed', new ReviewCompletedHandler(deps));
  pipeline.on('reflection.completed', new ReflectionHandler(deps));
  pipeline.on('streak.updated', new StreakHandler(deps));
  pipeline.on('goal.updated', new GoalHandler(deps));
}
```

**Checklist Cursor Agent (sprint 7)**:

- [ ] `pnpm test` verde no pacote `digital-twin`
- [ ] Nenhum import de `apps/*` ou `sdk/*` em `core/digital-twin`
- [ ] Cobertura ≥ 85% em `src/domain/vectors/`
- [ ] Documentação AC-M03-* referenciada nos testes via `describe('AC-M03-...')`


## 19.8. Notas de implementação — Sprint 8

Durante a implementação do sprint 8 em `core/digital-twin/`, validar:

1. Handlers registados no `UpdatePipeline` correspondem à tabela de eventos (§7).
2. Testes unitários cobrem `clamp01`, `weightedMean`, `expDecay` com edge cases (NaN, pesos zero).
3. Integração com `EventBus` de `core/shared` — envelope `schemaVersion >= 1`.
4. Repository usa transacção SQLite: read → compute → write atómico.
5. `TwinSummaryCompressor` produz texto legível em PT ou EN conforme `learner.locale`.

```typescript
// Exemplo: registo de handler no bootstrap
export function registerTwinHandlers(
  pipeline: UpdatePipeline,
  deps: TwinHandlerDeps,
): void {
  pipeline.on('session.completed', new SessionCompletedHandler(deps));
  pipeline.on('exercise.attempted', new AttemptHandler(deps));
  pipeline.on('review.completed', new ReviewCompletedHandler(deps));
  pipeline.on('reflection.completed', new ReflectionHandler(deps));
  pipeline.on('streak.updated', new StreakHandler(deps));
  pipeline.on('goal.updated', new GoalHandler(deps));
}
```

**Checklist Cursor Agent (sprint 8)**:

- [ ] `pnpm test` verde no pacote `digital-twin`
- [ ] Nenhum import de `apps/*` ou `sdk/*` em `core/digital-twin`
- [ ] Cobertura ≥ 85% em `src/domain/vectors/`
- [ ] Documentação AC-M03-* referenciada nos testes via `describe('AC-M03-...')`


## 19.9. Notas de implementação — Sprint 9

Durante a implementação do sprint 9 em `core/digital-twin/`, validar:

1. Handlers registados no `UpdatePipeline` correspondem à tabela de eventos (§7).
2. Testes unitários cobrem `clamp01`, `weightedMean`, `expDecay` com edge cases (NaN, pesos zero).
3. Integração com `EventBus` de `core/shared` — envelope `schemaVersion >= 1`.
4. Repository usa transacção SQLite: read → compute → write atómico.
5. `TwinSummaryCompressor` produz texto legível em PT ou EN conforme `learner.locale`.

```typescript
// Exemplo: registo de handler no bootstrap
export function registerTwinHandlers(
  pipeline: UpdatePipeline,
  deps: TwinHandlerDeps,
): void {
  pipeline.on('session.completed', new SessionCompletedHandler(deps));
  pipeline.on('exercise.attempted', new AttemptHandler(deps));
  pipeline.on('review.completed', new ReviewCompletedHandler(deps));
  pipeline.on('reflection.completed', new ReflectionHandler(deps));
  pipeline.on('streak.updated', new StreakHandler(deps));
  pipeline.on('goal.updated', new GoalHandler(deps));
}
```

**Checklist Cursor Agent (sprint 9)**:

- [ ] `pnpm test` verde no pacote `digital-twin`
- [ ] Nenhum import de `apps/*` ou `sdk/*` em `core/digital-twin`
- [ ] Cobertura ≥ 85% em `src/domain/vectors/`
- [ ] Documentação AC-M03-* referenciada nos testes via `describe('AC-M03-...')`


## 19.10. Notas de implementação — Sprint 10

Durante a implementação do sprint 10 em `core/digital-twin/`, validar:

1. Handlers registados no `UpdatePipeline` correspondem à tabela de eventos (§7).
2. Testes unitários cobrem `clamp01`, `weightedMean`, `expDecay` com edge cases (NaN, pesos zero).
3. Integração com `EventBus` de `core/shared` — envelope `schemaVersion >= 1`.
4. Repository usa transacção SQLite: read → compute → write atómico.
5. `TwinSummaryCompressor` produz texto legível em PT ou EN conforme `learner.locale`.

```typescript
// Exemplo: registo de handler no bootstrap
export function registerTwinHandlers(
  pipeline: UpdatePipeline,
  deps: TwinHandlerDeps,
): void {
  pipeline.on('session.completed', new SessionCompletedHandler(deps));
  pipeline.on('exercise.attempted', new AttemptHandler(deps));
  pipeline.on('review.completed', new ReviewCompletedHandler(deps));
  pipeline.on('reflection.completed', new ReflectionHandler(deps));
  pipeline.on('streak.updated', new StreakHandler(deps));
  pipeline.on('goal.updated', new GoalHandler(deps));
}
```

**Checklist Cursor Agent (sprint 10)**:

- [ ] `pnpm test` verde no pacote `digital-twin`
- [ ] Nenhum import de `apps/*` ou `sdk/*` em `core/digital-twin`
- [ ] Cobertura ≥ 85% em `src/domain/vectors/`
- [ ] Documentação AC-M03-* referenciada nos testes via `describe('AC-M03-...')`


## 19.11. Notas de implementação — Sprint 11

Durante a implementação do sprint 11 em `core/digital-twin/`, validar:

1. Handlers registados no `UpdatePipeline` correspondem à tabela de eventos (§7).
2. Testes unitários cobrem `clamp01`, `weightedMean`, `expDecay` com edge cases (NaN, pesos zero).
3. Integração com `EventBus` de `core/shared` — envelope `schemaVersion >= 1`.
4. Repository usa transacção SQLite: read → compute → write atómico.
5. `TwinSummaryCompressor` produz texto legível em PT ou EN conforme `learner.locale`.

```typescript
// Exemplo: registo de handler no bootstrap
export function registerTwinHandlers(
  pipeline: UpdatePipeline,
  deps: TwinHandlerDeps,
): void {
  pipeline.on('session.completed', new SessionCompletedHandler(deps));
  pipeline.on('exercise.attempted', new AttemptHandler(deps));
  pipeline.on('review.completed', new ReviewCompletedHandler(deps));
  pipeline.on('reflection.completed', new ReflectionHandler(deps));
  pipeline.on('streak.updated', new StreakHandler(deps));
  pipeline.on('goal.updated', new GoalHandler(deps));
}
```

**Checklist Cursor Agent (sprint 11)**:

- [ ] `pnpm test` verde no pacote `digital-twin`
- [ ] Nenhum import de `apps/*` ou `sdk/*` em `core/digital-twin`
- [ ] Cobertura ≥ 85% em `src/domain/vectors/`
- [ ] Documentação AC-M03-* referenciada nos testes via `describe('AC-M03-...')`


## 19.12. Notas de implementação — Sprint 12

Durante a implementação do sprint 12 em `core/digital-twin/`, validar:

1. Handlers registados no `UpdatePipeline` correspondem à tabela de eventos (§7).
2. Testes unitários cobrem `clamp01`, `weightedMean`, `expDecay` com edge cases (NaN, pesos zero).
3. Integração com `EventBus` de `core/shared` — envelope `schemaVersion >= 1`.
4. Repository usa transacção SQLite: read → compute → write atómico.
5. `TwinSummaryCompressor` produz texto legível em PT ou EN conforme `learner.locale`.

```typescript
// Exemplo: registo de handler no bootstrap
export function registerTwinHandlers(
  pipeline: UpdatePipeline,
  deps: TwinHandlerDeps,
): void {
  pipeline.on('session.completed', new SessionCompletedHandler(deps));
  pipeline.on('exercise.attempted', new AttemptHandler(deps));
  pipeline.on('review.completed', new ReviewCompletedHandler(deps));
  pipeline.on('reflection.completed', new ReflectionHandler(deps));
  pipeline.on('streak.updated', new StreakHandler(deps));
  pipeline.on('goal.updated', new GoalHandler(deps));
}
```

**Checklist Cursor Agent (sprint 12)**:

- [ ] `pnpm test` verde no pacote `digital-twin`
- [ ] Nenhum import de `apps/*` ou `sdk/*` em `core/digital-twin`
- [ ] Cobertura ≥ 85% em `src/domain/vectors/`
- [ ] Documentação AC-M03-* referenciada nos testes via `describe('AC-M03-...')`


## 19.13. Notas de implementação — Sprint 13

Durante a implementação do sprint 13 em `core/digital-twin/`, validar:

1. Handlers registados no `UpdatePipeline` correspondem à tabela de eventos (§7).
2. Testes unitários cobrem `clamp01`, `weightedMean`, `expDecay` com edge cases (NaN, pesos zero).
3. Integração com `EventBus` de `core/shared` — envelope `schemaVersion >= 1`.
4. Repository usa transacção SQLite: read → compute → write atómico.
5. `TwinSummaryCompressor` produz texto legível em PT ou EN conforme `learner.locale`.

```typescript
// Exemplo: registo de handler no bootstrap
export function registerTwinHandlers(
  pipeline: UpdatePipeline,
  deps: TwinHandlerDeps,
): void {
  pipeline.on('session.completed', new SessionCompletedHandler(deps));
  pipeline.on('exercise.attempted', new AttemptHandler(deps));
  pipeline.on('review.completed', new ReviewCompletedHandler(deps));
  pipeline.on('reflection.completed', new ReflectionHandler(deps));
  pipeline.on('streak.updated', new StreakHandler(deps));
  pipeline.on('goal.updated', new GoalHandler(deps));
}
```

**Checklist Cursor Agent (sprint 13)**:

- [ ] `pnpm test` verde no pacote `digital-twin`
- [ ] Nenhum import de `apps/*` ou `sdk/*` em `core/digital-twin`
- [ ] Cobertura ≥ 85% em `src/domain/vectors/`
- [ ] Documentação AC-M03-* referenciada nos testes via `describe('AC-M03-...')`


## 19.14. Notas de implementação — Sprint 14

Durante a implementação do sprint 14 em `core/digital-twin/`, validar:

1. Handlers registados no `UpdatePipeline` correspondem à tabela de eventos (§7).
2. Testes unitários cobrem `clamp01`, `weightedMean`, `expDecay` com edge cases (NaN, pesos zero).
3. Integração com `EventBus` de `core/shared` — envelope `schemaVersion >= 1`.
4. Repository usa transacção SQLite: read → compute → write atómico.
5. `TwinSummaryCompressor` produz texto legível em PT ou EN conforme `learner.locale`.

```typescript
// Exemplo: registo de handler no bootstrap
export function registerTwinHandlers(
  pipeline: UpdatePipeline,
  deps: TwinHandlerDeps,
): void {
  pipeline.on('session.completed', new SessionCompletedHandler(deps));
  pipeline.on('exercise.attempted', new AttemptHandler(deps));
  pipeline.on('review.completed', new ReviewCompletedHandler(deps));
  pipeline.on('reflection.completed', new ReflectionHandler(deps));
  pipeline.on('streak.updated', new StreakHandler(deps));
  pipeline.on('goal.updated', new GoalHandler(deps));
}
```

**Checklist Cursor Agent (sprint 14)**:

- [ ] `pnpm test` verde no pacote `digital-twin`
- [ ] Nenhum import de `apps/*` ou `sdk/*` em `core/digital-twin`
- [ ] Cobertura ≥ 85% em `src/domain/vectors/`
- [ ] Documentação AC-M03-* referenciada nos testes via `describe('AC-M03-...')`


## 19.15. Notas de implementação — Sprint 15

Durante a implementação do sprint 15 em `core/digital-twin/`, validar:

1. Handlers registados no `UpdatePipeline` correspondem à tabela de eventos (§7).
2. Testes unitários cobrem `clamp01`, `weightedMean`, `expDecay` com edge cases (NaN, pesos zero).
3. Integração com `EventBus` de `core/shared` — envelope `schemaVersion >= 1`.
4. Repository usa transacção SQLite: read → compute → write atómico.
5. `TwinSummaryCompressor` produz texto legível em PT ou EN conforme `learner.locale`.

```typescript
// Exemplo: registo de handler no bootstrap
export function registerTwinHandlers(
  pipeline: UpdatePipeline,
  deps: TwinHandlerDeps,
): void {
  pipeline.on('session.completed', new SessionCompletedHandler(deps));
  pipeline.on('exercise.attempted', new AttemptHandler(deps));
  pipeline.on('review.completed', new ReviewCompletedHandler(deps));
  pipeline.on('reflection.completed', new ReflectionHandler(deps));
  pipeline.on('streak.updated', new StreakHandler(deps));
  pipeline.on('goal.updated', new GoalHandler(deps));
}
```

**Checklist Cursor Agent (sprint 15)**:

- [ ] `pnpm test` verde no pacote `digital-twin`
- [ ] Nenhum import de `apps/*` ou `sdk/*` em `core/digital-twin`
- [ ] Cobertura ≥ 85% em `src/domain/vectors/`
- [ ] Documentação AC-M03-* referenciada nos testes via `describe('AC-M03-...')`
