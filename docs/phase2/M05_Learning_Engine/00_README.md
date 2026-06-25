# M05 — Learning Engine

> **Módulo:** `core/learning-engine/`  
> **Fase 2 · Engenharia implementável**  
> **Dependências:** M01 (Domain), M03 (Digital Twin), M04 (Memory Engine)  
> **Consumidores:** M08 (Multi-Agent), M09 (UI), SDK

---

## 1. Objetivo e Escopo

O **Learning Engine** é o núcleo pedagógico do CogniLearn OS. Transforma sinais sobre o aluno (mastery, memória, metas, twin) em **planos de sessão executáveis**, regula **dificuldade adaptativa**, calcula **scores multidimensionais** e orquestra o ciclo lição → prática → avaliação → reflexão.

### Dentro do escopo

| Capacidade | Documento |
|------------|-----------|
| Planeamento determinístico + refinamento LLM | [01_Planning.md](./01_Planning.md) |
| Algoritmo adaptativo (ZDP, feedback loop) | [02_Adaptive_Algorithm.md](./02_Adaptive_Algorithm.md) |
| Fórmula de dificuldade por conceito | [03_Difficulty_Score.md](./03_Difficulty_Score.md) |
| Score agregado de sessão | [04_Session_Score.md](./04_Session_Score.md) |
| Mastery Score 0–100 com pesos | [05_Mastery_Score.md](./05_Mastery_Score.md) |
| Seleção de objetivos e conceitos | [06_Objective_Selection.md](./06_Objective_Selection.md) |

### Fora do escopo

- Geração de exercícios via LLM → M08 Examiner
- Persistência SQLite → M02
- RAG e contexto → M06
- UI de sessão → M09

---

## 2. Contexto (Fase 1 → Fase 2)

A Fase 1 (`docs/CogniLearnOS_Part5_Learning_Engine/`) definiu visão, fluxo de sessão e fórmulas de alto nível. A Fase 2 desce ao nível de **código implementável**:

| Fase 1 | Fase 2 | Evolução |
|--------|--------|----------|
| `02_Lesson_Planner.md` | `01_Planning.md` | Pseudocódigo completo, 5 fases internas, validação |
| `05_Adaptive_Difficulty.md` | `02_Adaptive_Algorithm.md` + `03_Difficulty_Score.md` | Controlador formal, fórmulas separadas |
| `04_Mastery_Score.md` | `05_Mastery_Score.md` | Pesos explícitos, decay, pipeline TS |
| `09_Session_Flow.md` | `04_Session_Score.md` | Métricas de sessão agregadas |
| `08_Goal_Management.md` | `06_Objective_Selection.md` | Algoritmo de priorização de metas |

---

## 3. Arquitetura do Módulo

```mermaid
flowchart TB
    subgraph Inputs
        DT[Digital Twin M03]
        ME[Memory Engine M04]
        KG[Knowledge Graph]
        GOALS[Goals Service]
    end

    subgraph LearningEngine["core/learning-engine"]
        PE[PlannerEngine]
        OS[ObjectiveSelector]
        DC[DifficultyController]
        MC[MasteryCalculator]
        SC[SessionScoreCalculator]
        SO[SessionOrchestrator]
    end

    subgraph Outputs
        PLAN[ActivityPlan]
        DIFF[DifficultyAdjustment]
        MAST[MasterySnapshot]
        SESS[SessionScore]
        EVT[Domain Events]
    end

    DT --> PE
    ME --> PE
    KG --> OS
    GOALS --> OS
    OS --> PE
    PE --> SO
    SO --> DC
    DC --> DIFF
    SO --> MC
    MC --> MAST
    SO --> SC
    SC --> SESS
    MC --> EVT
    SC --> EVT
```

### Estrutura de pastas

```
core/learning-engine/
├── src/
│   ├── planner/
│   │   ├── PlannerEngine.ts
│   │   ├── CandidateBuilder.ts
│   │   ├── ScoringEngine.ts
│   │   ├── BudgetAllocator.ts
│   │   └── PhaseAssembler.ts
│   ├── adaptive/
│   │   ├── DifficultyController.ts
│   │   ├── ZdpMapper.ts
│   │   └── ScaffoldingEngine.ts
│   ├── scoring/
│   │   ├── MasteryCalculator.ts
│   │   ├── SessionScoreCalculator.ts
│   │   └── DecayEngine.ts
│   ├── objectives/
│   │   └── ObjectiveSelector.ts
│   ├── orchestration/
│   │   └── SessionOrchestrator.ts
│   ├── ports/
│   │   ├── PlannerPort.ts
│   │   ├── MasteryPort.ts
│   │   └── LearningEnginePort.ts
│   └── index.ts
└── tests/
```

---

## 4. Contratos Principais (TypeScript)

### LearningEnginePort — API pública

```typescript
/** Porta principal exposta ao SDK e apps */
export interface LearningEnginePort {
  /** Inicia sessão: planeia e retorna plano + sessionId */
  startSession(request: StartSessionRequest): Promise<StartSessionResult>;

  /** Regista tentativa de exercício e actualiza scores */
  recordAttempt(event: AttemptRecordedEvent): Promise<AttemptResult>;

  /** Finaliza sessão e calcula session score */
  endSession(sessionId: string): Promise<SessionSummary>;

  /** Snapshot actual de mastery por conceito */
  getMasterySnapshot(learnerId: string, packId: string): Promise<MasterySnapshot>;

  /** Recalcula plano mid-session (opcional) */
  replanSession(sessionId: string, reason: ReplanReason): Promise<ActivityPlan>;
}

export interface StartSessionRequest {
  learnerId: string;
  packId: string;
  goalIds?: string[];
  timeBudgetMin: number;          // 15–120
  sessionType?: SessionType;
  difficultyBias?: number;        // -1..+1
}

export type SessionType = 'standard' | 'review_only' | 'exam_prep';

export interface StartSessionResult {
  sessionId: string;
  plan: ActivityPlan;
  initialDifficulty: number;
  selectedObjectives: ObjectiveSelection;
}
```

### ActivityPlan

```typescript
export interface ActivityPlan {
  planId: string;
  sessionId: string;
  packId: string;
  estimatedDurationMin: number;
  difficultyLevel: number;        // 0.0 – 1.0
  targetConceptIds: string[];
  phases: PlannedPhase[];
  rationale: string;
  metadata: ActivityPlanMetadata;
}

export interface PlannedPhase {
  type: SessionPhaseType;
  durationMin: number;
  conceptIds: string[];
  exerciseCount?: number;
  style?: TeachingStyle;
  format?: ExerciseFormat;
  priority: number;
}

export type SessionPhaseType =
  | 'warmup'
  | 'lesson'
  | 'practice'
  | 'evaluation'
  | 'reflection'
  | 'memory_update';

export type TeachingStyle = 'socratic' | 'direct' | 'interactive';
export type ExerciseFormat = 'quiz' | 'freeform' | 'mixed';

export interface ActivityPlanMetadata {
  reviewCount: number;
  newConceptCount: number;
  reinforcementCount: number;
  algorithmVersion: string;
  plannerMode: 'deterministic' | 'llm_refined';
}
```

### Eventos de domínio

```typescript
export type LearningDomainEvent =
  | { type: 'SessionStarted'; payload: SessionStartedPayload }
  | { type: 'MasteryUpdated'; payload: MasteryUpdatedPayload }
  | { type: 'ConceptUnlocked'; payload: ConceptUnlockedPayload }
  | { type: 'DifficultyAdjusted'; payload: DifficultyAdjustedPayload }
  | { type: 'SessionCompleted'; payload: SessionCompletedPayload };

export interface MasteryUpdatedPayload {
  learnerId: string;
  conceptId: string;
  previousMastery: number;
  newMastery: number;
  components: MasteryComponents;
  trigger: 'exercise' | 'decay' | 'consolidation';
  sessionId?: string;
}
```

---

## 5. Pipeline de Sessão

```mermaid
sequenceDiagram
    participant UI
    participant LE as Learning Engine
    participant OS as ObjectiveSelector
    participant PE as PlannerEngine
    participant SO as SessionOrchestrator
    participant DC as DifficultyController
    participant MC as MasteryCalculator

    UI->>LE: startSession(request)
    LE->>OS: selectObjectives(context)
    OS-->>LE: ObjectiveSelection
    LE->>PE: createPlan(planRequest)
    PE-->>LE: ActivityPlan
    LE->>SO: initialize(plan)
    LE-->>UI: StartSessionResult

    loop Cada exercício
        UI->>LE: recordAttempt(event)
        LE->>DC: adjustAfterAttempt(attempt)
        DC-->>LE: DifficultyAdjustment
        LE->>MC: update(conceptId, attempt)
        MC-->>LE: MasteryUpdate
        LE-->>UI: AttemptResult
    end

    UI->>LE: endSession(sessionId)
    LE->>LE: SessionScoreCalculator.compute()
    LE-->>UI: SessionSummary
```

---

## 6. Invariantes de Domínio

| ID | Invariante | Verificação |
|----|------------|-------------|
| INV-LE-01 | `mastery ∈ [0, 100]` para todo conceito | Clamp após cálculo |
| INV-LE-02 | `difficultyLevel ∈ [0, 1]` no plano | Validação pós-planner |
| INV-LE-03 | Soma das fases ≤ `timeBudgetMin + 5` | BudgetAllocator |
| INV-LE-04 | Conceitos no plano ⊆ desbloqueados | Knowledge Graph |
| INV-LE-05 | Review vencida → ≥1 conceito em Practice/Evaluation | Regra obrigatória |
| INV-LE-06 | Pesos de mastery somam 1.0 | Config validation |
| INV-LE-07 | Session difficulty não varia ±0.25 vs inicial | DifficultyController |
| INV-LE-08 | Planner é stateless entre invocações | Sem estado global |

---

## 7. Tabela de Decisão — Modo de Planeamento

| Condição | Modo | Fallback |
|----------|------|----------|
| `LLM_PLANNER_ENABLED=false` | 100% determinístico | — |
| `LLM_PLANNER_ENABLED=true` + LLM OK | Determinístico + refinamento | JSON inválido → determinístico |
| `sessionType=review_only` | Sem bucket New | — |
| `sessionType=exam_prep` | Inclui mastery ≥80 | Dificuldade mín 0.6 |
| Nenhum conceito desbloqueado | Erro `NO_UNLOCKED_CONCEPTS` | UI sugere pack/meta |
| Budget < 15 min | Fases mínimas comprimidas | Warmup opcional skip |

---

## 8. Performance (NFR)

| Operação | Target | Plataforma |
|----------|--------|------------|
| `createPlan()` determinístico | < 200 ms | Mobile |
| `recordAttempt()` + mastery update | < 50 ms | Mobile |
| `getMasterySnapshot()` | < 100 ms | 500 conceitos |
| `endSession()` score aggregation | < 150 ms | — |
| Planner com LLM | < 15 s (timeout) | Desktop |

---

## 9. Critérios de Aceite do Módulo

| ID | Critério | Verificação |
|----|----------|-------------|
| AC-M05-00-01 | Módulo exporta `LearningEnginePort` via `core/learning-engine` | Integration test |
| AC-M05-00-02 | Ciclo startSession → recordAttempt → endSession funcional offline | E2E |
| AC-M05-00-03 | Eventos de domínio emitidos para cada transição crítica | Unit + spy |
| AC-M05-00-04 | Invariantes INV-LE-01 a INV-LE-08 validadas em runtime | Property tests |
| AC-M05-00-05 | Performance targets respeitados em pack MVP (≤500 conceitos) | Benchmark |
| AC-M05-00-06 | Documentação cruzada com M04, M06, M08 sem contradições | Review |

Critérios detalhados por documento: `AC-M05-01-xx` … `AC-M05-06-xx`.

---

## 10. Mapa de Documentos

| # | Documento | Linhas alvo | Foco |
|---|-----------|-------------|------|
| 00 | README (este) | ~250 | Visão, contratos, invariantes |
| 01 | [Planning](./01_Planning.md) | 400–700+ | Algoritmo completo do planner |
| 02 | [Adaptive Algorithm](./02_Adaptive_Algorithm.md) | ~350 | ZDP, controlador, scaffolding |
| 03 | [Difficulty Score](./03_Difficulty_Score.md) | ~300 | Fórmula numérica de dificuldade |
| 04 | [Session Score](./04_Session_Score.md) | ~300 | Agregação pós-sessão |
| 05 | [Mastery Score](./05_Mastery_Score.md) | ~400 | Fórmula com pesos completos |
| 06 | [Objective Selection](./06_Objective_Selection.md) | ~350 | Metas e conceitos prioritários |

---

## 11. Ordem de Implementação (Cursor)

```mermaid
graph LR
    A[05_Mastery_Score] --> B[03_Difficulty_Score]
    B --> C[02_Adaptive_Algorithm]
    A --> D[06_Objective_Selection]
    D --> E[01_Planning]
    E --> F[04_Session_Score]
    F --> G[SessionOrchestrator]
    G --> H[LearningEnginePort]
```

1. **MasteryCalculator** — base para tudo
2. **DifficultyController** — depende de mastery
3. **ObjectiveSelector** — alimenta planner
4. **PlannerEngine** — núcleo pedagógico
5. **SessionScoreCalculator** — fecha o ciclo
6. **SessionOrchestrator** — integra com M08

---

## 12. Referências Cruzadas

| Módulo | Ligação |
|--------|---------|
| M01 | Entidades `Session`, `Concept`, `Goal`, VOs `MasteryScore` |
| M02 | Tabelas `mastery_records`, `session_analytics`, `activity_plans` |
| M03 | `TwinPlanningHints`, `frustrationTolerance` |
| M04 | `ReviewItem[]`, error memory, consolidação |
| M06 | RAG context para Lesson (indirecto) |
| M08 | Teacher, Examiner, Planner agents |
| M11 | Fixtures de mastery, planos golden |

---

## 13. Configuração

```typescript
export interface LearningEngineConfig {
  planner: {
    algorithmVersion: string;
    llmPlannerEnabled: boolean;
    llmPlannerTimeoutMs: number;
    defaultSessionType: SessionType;
  };
  mastery: MasteryWeightsConfig;
  difficulty: {
    maxSessionDelta: number;
    frustrationGuardEnabled: boolean;
  };
  objectives: {
    maxActiveGoals: number;
    goalRelevanceAncestorWeight: number;
  };
}

export const DEFAULT_LEARNING_ENGINE_CONFIG: LearningEngineConfig = {
  planner: {
    algorithmVersion: 'planner_v2.0.0',
    llmPlannerEnabled: false,
    llmPlannerTimeoutMs: 15000,
    defaultSessionType: 'standard',
  },
  mastery: {
    accuracy: 0.40,
    responseTime: 0.20,
    retention: 0.25,
    confidence: 0.15,
    decayRate: 0.5,
    masteredThreshold: 80,
  },
  difficulty: {
    maxSessionDelta: 0.25,
    frustrationGuardEnabled: true,
  },
  objectives: {
    maxActiveGoals: 3,
    goalRelevanceAncestorWeight: 0.3,
  },
};
```

---

*O Learning Engine é o cérebro pedagógico do framework — transforma dados do aluno em experiências de aprendizagem adaptativas, mensuráveis e offline-first.*
