# Session Flow

## Objetivo

Descrever o **fluxo completo de uma sessão de aprendizagem**: seis fases sequenciais, transições, dados trocados, integrações e diagramas de sequência.

## Visão Geral das Fases

| # | Fase | Duração típica | Objectivo pedagógico |
|---|------|----------------|----------------------|
| 1 | Warm-up | 5–10% | Activar conhecimento prévio |
| 2 | Lesson | 20–30% | Expor conceito novo ou reforço profundo |
| 3 | Practice | 30–40% | Consolidar com exercícios variados |
| 4 | Evaluation | 10–20% | Avaliar domínio sem apoio |
| 5 | Reflection | 5–15% | Metacognição e auto-regulação |
| 6 | Memory Update | 3–5% (background) | Persistir aprendizagem |

## Diagrama Principal

```mermaid
flowchart TB
    START([Utilizador inicia sessão]) --> PLAN[Planning]
    PLAN --> WU[Warm-up]
    WU --> LS[Lesson]
    LS --> PR[Practice]
    PR --> EV[Evaluation]
    EV --> RF[Reflection]
    RF --> MU[Memory Update]
    MU --> END([Sessão concluída])

    WU -.->|abort| ABORT([Abort])
    LS -.->|abort| ABORT
    PR -.->|abort| ABORT
    EV -.->|abort| ABORT
    RF -.->|skip| MU
```

## Fase 0 — Planning (Pré-Sessão)

**Actor:** `SessionOrchestrator` + `PlannerEngine`

### Passos

1. UI recolhe `timeBudgetMin` e metas activas.
2. `LearningService.startSession()` carrega mastery, review queue, twin.
3. `PlannerEngine.createPlan()` devolve `ActivityPlan`.
4. Estado → `Warmup`; emite `SessionStarted`.

### Output

```typescript
interface SessionStartedPayload {
  sessionId: string;
  plan: ActivityPlan;
  startedAt: Date;
}
```

## Fase 1 — Warm-up

**Objectivo:** Baixa pressão, alta taxa de sucesso, activação de schema mental.

### Comportamento

- 2–3 exercícios de conceitos com mastery 60–90.
- Tipos: `multiple_choice`, `fill_blank` simples.
- Dificuldade: `target - 0.15`.
- Erros **não** penalizam mastery fortemente (phaseWeight 0.3).
- Sem reflection por exercício.

### Transição

```
warmupComplete quando:
  currentIndex >= planned.exerciseCount
  OR elapsed >= phase.durationMin
```

→ Estado `Lesson`

### UI

Barra de progresso discreta; mensagem encorajadora; skip desactivado no MVP.

## Fase 2 — Lesson

**Objectivo:** Exposição estruturada a 1–2 conceitos novos ou em reforço.

### Comportamento

1. `TeacherEngine.explain()` com RAG context.
2. Modo conforme plano: `direct` | `interactive` | `socratic`.
3. Pode incluir `listening` introdutório se conceito auditivo.
4. Checkpoints interactivos opcionais (não avaliativos).

### Teacher Request

```typescript
interface LessonRequest {
  conceptIds: string[];
  style: TeachingStyle;
  learnerContext: TwinSummary;
  ragBudget: number;             // tokens
  maxLength: number;
}
```

### Output

```typescript
interface LessonContent {
  sections: Array<{
    heading: string;
    body: string;
    citations: RagCitation[];
    checkpoint?: MiniCheckpoint;
  }>;
  estimatedReadMin: number;
}
```

### Transição

Utilizador confirma "Continuar para prática" ou timer do plano.

→ Estado `Practice`

## Fase 3 — Practice

**Objectivo:** Repetição espaçada, reforço de erros, consolidação no ZDP.

### Comportamento

- Fila de exercícios gerada dinamicamente (`exerciseCount` do plano).
- `DifficultyController` ajusta após cada tentativa.
- Hints disponíveis conforme dificuldade.
- Mistura de tipos conforme domínio do conceito.

### Loop Interno

```mermaid
sequenceDiagram
    participant UI
    participant LE as Learning Engine
    participant EX as Examiner
    participant DC as Difficulty Controller

    loop até quota
        LE->>EX: generate(request)
        EX-->>LE: Exercise
        LE->>UI: render
        UI->>LE: submit(answer)
        LE->>EX: evaluate
        EX-->>LE: EvaluationResult
        LE->>DC: adjust
        LE->>LE: update mastery (provisional)
    end
    LE->>LE: transition to Evaluation
```

### Transição

`practiceComplete` quando exercícios feitos ou tempo esgotado.

Mínimo 3 exercícios tentados para avançar (senão sugerir prolongar).

→ Estado `Evaluation`

## Fase 4 — Evaluation

**Objectivo:** Medição fiável de domínio — sem hints, peso máximo no mastery.

### Comportamento

- 3–5 exercícios dos conceitos tocados.
- Dificuldade: `target + 0.10`.
- `maxHints = 0`.
- Self-confidence prompt (1–5) após cada exercício → sinal confidence.
- Resultados finais disparam `MasteryCalculator` completo.

### Transição

Todos exercícios submetidos ou tempo esgotado (nota parcial).

→ Estado `Reflection`

## Fase 5 — Reflection

**Objectivo:** Metacognição — o aluno articula o que aprendeu e dificuldades.

### Comportamento

1. `ReflectionEngine` gera 2–4 prompts personalizados.
2. Baseados em desempenho da sessão e error patterns.
3. Respostas em texto livre (voice pós-MVP).
4. Skip permitido — avança para Memory Update com flag `reflectionSkipped`.

### Prompts Típicos

| Prompt | Quando |
|--------|--------|
| "O que foi mais difícil hoje?" | accuracy < 70% |
| "Como aplicaria X numa conversa real?" | conceito novo dominado |
| "Que estratégia usou para Y?" | exercício com hints |
| "O que gostaria de rever na próxima sessão?" | sempre (default) |

### Output

```typescript
interface ReflectionSubmission {
  sessionId: string;
  responses: Array<{
    promptId: string;
    prompt: string;
    answer: string;
  }>;
  skipped: boolean;
  submittedAt: Date;
}
```

### Transição

Submissão ou skip → `MemoryUpdate`

## Fase 6 — Memory Update

**Objectivo:** Consolidar sessão em memória de longo prazo — **background**, UX mostra summary.

### Pipeline

```mermaid
flowchart LR
    subgraph Inputs
        SR[Session results]
        RF[Reflection]
        MS[Mastery deltas]
    end

    subgraph MemoryUpdate
        EP[Episodic memories]
        ER[Error memories]
        SM[Semantic updates]
        RV[Review queue SM-2]
        TW[Twin refresh]
    end

    SR --> EP
    SR --> ER
    MS --> SM
    MS --> RV
    EP --> TW
    ER --> TW
    SM --> TW
    RF --> EP
```

### Acções

| Acção | Destino |
|-------|---------|
| Episódio `session_completed` | memory-engine |
| Mastery records finais | memory-engine |
| Novos/atualizados error memories | memory-engine |
| Entradas SM-2 para conceitos praticados | review queue |
| Reflection → episódica + semantic hints | memory-engine |
| Twin recompute | digital-twin service |
| Gamification XP/badges | gamification service |
| Analytics events batch | analytics-engine |

### Transição

Persistência completa ou parcial (retry queue).

→ Estado `Completed` → `SessionSummary` na UI

## Session Summary

```typescript
interface SessionSummary {
  sessionId: string;
  durationMin: number;
  phasesCompleted: SessionPhaseType[];
  conceptsTouched: string[];
  masteryDeltas: Record<string, number>;
  exercisesTotal: number;
  exercisesCorrect: number;
  accuracyPct: number;
  xpEarned: number;
  badgesEarned: string[];
  streakAfter: number;
  reflectionSkipped: boolean;
  completedAt: Date;
}
```

## Abort e Recovery

### Abort

Utilizador cancela em qualquer fase:

- Estado `Aborted`.
- Episódica `session_aborted` com fase e progresso parcial.
- Mastery das avaliações já feitas **mantém-se**.
- Sem XP de sessão completa; partial XP por exercícios.

### Recovery

Sessão em `sessions` table com `status = in_progress` e `updatedAt < 24h`:

- UI oferece "Continuar" na fase guardada.
- Plano original preservado; timer ajustado.

## Timeboxing

| Evento | Comportamento |
|--------|---------------|
| Fase excede `durationMin + 2` | Sugestão avançar; não forçar |
| Sessão excede `timeBudget + 10%` | Evaluation abreviada; skip reflection se necessário |
| Background kill | Recovery na próxima abertura |

## Eventos Emitidos

| Evento | Fase |
|--------|------|
| `SessionStarted` | Planning |
| `PhaseStarted` | Cada fase |
| `PhaseCompleted` | Cada fase |
| `ExerciseSubmitted` | Warm-up, Practice, Evaluation |
| `MasteryUpdated` | Practice, Evaluation |
| `ReflectionSubmitted` | Reflection |
| `MemoryConsolidated` | Memory Update |
| `SessionCompleted` | Fim |
| `SessionAborted` | Abort |

## Sequência Completa (Mermaid)

```mermaid
sequenceDiagram
    autonumber
    actor U as Utilizador
    participant UI
    participant LE as Learning Engine
    participant PL as Planner
    participant TE as Teacher
    participant EX as Examiner
    participant RF as Reflection
    participant ME as Memory

    U->>UI: Iniciar sessão
    UI->>LE: startSession()
    LE->>PL: createPlan()
    PL-->>LE: ActivityPlan
    LE-->>UI: SessionStarted

  rect rgb(240,248,255)
    Note over U,EX: Warm-up
    loop warmup exercises
        LE->>EX: generate + evaluate
        EX-->>UI: feedback
    end
  end

  rect rgb(255,248,240)
    Note over U,TE: Lesson
    LE->>TE: explain()
    TE-->>UI: LessonContent
  end

  rect rgb(240,255,240)
    Note over U,EX: Practice
    loop practice exercises
        LE->>EX: generate + evaluate
    end
  end

  rect rgb(255,240,245)
    Note over U,EX: Evaluation
    loop eval exercises
        LE->>EX: generate + evaluate
        LE->>LE: mastery update
    end
  end

  rect rgb(248,240,255)
    Note over U,RF: Reflection
    LE->>RF: prompts
    U->>UI: respostas
    UI->>LE: reflection submit
  end

  rect rgb(245,245,245)
    Note over LE,ME: Memory Update
    LE->>ME: consolidate
    ME-->>LE: ok
  end

    LE-->>UI: SessionSummary
    U->>UI: Ver resultados
```

## Referências

- Planner define fases: **02_Lesson_Planner**
- Mastery na Evaluation: **04_Mastery_Score**
- Gamification pós-sessão: **07_Gamification**
- Memory consolidation: Parte 4 **07_Memory_Consolidation**
- API: **10_Learning_API**

---

*O Session Flow é a experiência núcleo do CogniLearn OS — seis fases que transformam tempo de estudo em aprendizagem duradoura.*
