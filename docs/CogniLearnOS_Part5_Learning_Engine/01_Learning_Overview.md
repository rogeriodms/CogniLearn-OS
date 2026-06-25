# Learning Overview

## Objetivo

Este documento descreve a **arquitectura interna do Learning Engine**: responsabilidades, fronteiras, máquina de estados da sessão e integração com os restantes pacotes do CogniLearn OS.

## Missão do Learning Engine

Transformar **intenção de estudo** (meta + tempo disponível) numa **sessão executável** que:

1. Selecciona conceitos adequados ao nível actual do aluno.
2. Entrega conteúdo explicativo contextualizado (RAG + Teacher).
3. Gera e avalia exercícios calibrados (Examiner + dificuldade adaptativa).
4. Reflecte sobre o desempenho (Reflection Engine).
5. Persiste aprendizagem na memória e actualiza gamificação local.

O Learning Engine é **stateful** durante a sessão e **stateless** entre sessões — todo o estado longo prazo vive no memory-engine e SQLite.

## Arquitectura em Camadas

```
┌─────────────────────────────────────────────────────────────┐
│  Presentation (apps/mobile)                                  │
│  Screens: Session, Exercise, Reflection, Goals               │
└────────────────────────────┬────────────────────────────────┘
                             │
┌────────────────────────────▼────────────────────────────────┐
│  Application — learning-engine                               │
│  LearningService · SessionOrchestrator · GoalService         │
│  GamificationService · MasteryCalculator (facade)            │
└────────────────────────────┬────────────────────────────────┘
                             │
        ┌────────────────────┼────────────────────┐
        ▼                    ▼                    ▼
┌───────────────┐   ┌───────────────┐   ┌───────────────┐
│ planner-engine│   │ teacher-engine│   │examiner-engine│
└───────────────┘   └───────────────┘   └───────────────┘
        │                    │                    │
        └────────────────────┼────────────────────┘
                             ▼
┌─────────────────────────────────────────────────────────────┐
│  Infrastructure                                              │
│  memory-engine · rag-engine · content-engine · analytics     │
│  SQLite (Drizzle) · EventBus · LLM Runtime                   │
└─────────────────────────────────────────────────────────────┘
```

## Componentes Principais

### SessionOrchestrator

Coordena o ciclo de vida da sessão. Mantém `SessionState` em memória (ou persistido em `sessions` table para recovery).

| Responsabilidade | Detalhe |
|------------------|---------|
| Transições de fase | Warm-up → Lesson → Practice → Evaluation → Reflection → Memory Update |
| Timeboxing | Pausa fase se budget excedido; delega re-planeamento ao planner |
| Recovery | Retoma sessão interrompida nos últimos 24h |
| Cancelamento | Emite `SessionAborted` com snapshot parcial |

### LessonPlannerClient

Wrapper sobre `planner-engine` que injecta contexto do Learning Engine:

- Metas activas ordenadas por prioridade.
- Mastery snapshot filtrado por pack activo.
- Fila de revisão SM-2 do memory-engine.
- Lacunas do Digital Twin (error memory + conceitos bloqueados).

### ExercisePipeline

Encadeia geração → apresentação → submissão → avaliação:

```
Planner topic → RAG query → Examiner.generate()
    → UI render → learner submit → Examiner.evaluate()
    → MasteryCalculator.update() → next exercise or phase end
```

### MasteryCalculator (facade)

Não duplica lógica do memory-engine. Orquestra:

1. Calcula delta local com fórmula documentada em **04_Mastery_Score**.
2. Delega persistência via `MemoryPort.updateMastery()`.
3. Verifica unlock de conceitos dependentes no Knowledge Graph.
4. Emite `MasteryUpdated` e `ConceptUnlocked`.

### GamificationService

Gestão de XP, streaks e badges — **apenas SQLite local**. Sem chamadas de rede no MVP.

### GoalService

CRUD de metas, cálculo de progresso baseado em conceitos dominados vs. alvo da meta.

## Máquina de Estados da Sessão

```mermaid
stateDiagram-v2
    [*] --> Idle
    Idle --> Planning: startSession()
    Planning --> Warmup: plan ready
    Planning --> Idle: plan failed / cancel
    Warmup --> Lesson: warmup complete
    Warmup --> Aborted: user abort
    Lesson --> Practice: lesson complete
    Lesson --> Aborted: user abort
    Practice --> Evaluation: practice quota met
    Practice --> Aborted: user abort
    Evaluation --> Reflection: evaluation complete
    Evaluation --> Aborted: user abort
    Reflection --> MemoryUpdate: reflection submitted
    Reflection --> MemoryUpdate: reflection skipped
    MemoryUpdate --> Completed: persistence ok
    MemoryUpdate --> Completed: partial persist
    Completed --> Idle
    Aborted --> Idle
```

### Estados e Dados Associados

| Estado | Dados em `SessionState` |
|--------|-------------------------|
| `Planning` | `planRequest`, `plannerJobId` |
| `Warmup` | `warmupExercises[]`, `currentIndex` |
| `Lesson` | `lessonContent`, `ragCitations[]` |
| `Practice` | `exerciseQueue[]`, `attempts[]` |
| `Evaluation` | `evalExercises[]`, `scores[]` |
| `Reflection` | `reflectionPrompts[]`, `responses[]` |
| `MemoryUpdate` | `consolidationBatch` |
| `Completed` | `SessionSummary` |

## Inputs do Sistema

| Input | Origem | Uso |
|-------|--------|-----|
| `learnerId` | Auth local | Escopo de todos os dados |
| `activePackId` | Preferência / último usado | Curriculum graph |
| `goals[]` | GoalService | Priorização no planner |
| `masteryMap` | memory-engine | Dificuldade e seleção de tópicos |
| `reviewQueue` | memory-engine SM-2 | Injeção obrigatória no plano |
| `twinSummary` | digital-twin | Personalização de estilo |
| `timeBudgetMin` | UI / preferência | Limites por fase |
| `difficultyPreference` | Perfil | Offset na curva adaptativa |

## Outputs do Sistema

| Output | Destino | Formato |
|--------|---------|---------|
| `ActivityPlan` | UI + orchestrator | JSON — ver **02_Lesson_Planner** |
| `Exercise` | UI | Tipado por `ExerciseType` |
| `EvaluationResult` | UI + analytics | Score, feedback, mastery delta |
| `SessionSummary` | UI, analytics | XP, tempo, conceitos tocados |
| `MemoryConsolidationBatch` | memory-engine | Episódica + mastery + errors |
| `AnalyticsEvents` | analytics-engine | Append-only |

## Integração com Agentes (Parte 3)

O Learning Engine invoca agentes via ports — nunca importa prompts directamente:

| Agente | Fase | Port |
|--------|------|------|
| Planner | Planning | `PlannerPort.createPlan()` |
| Teacher | Lesson | `TeacherPort.explain()` |
| Examiner | Practice, Evaluation | `ExaminerPort.generate/evaluate()` |
| Reflection | Reflection | `ReflectionPort.prompt()` |

Cada invocação inclui `ContextBundle` montado pelo rag-engine (Parte 6) e metadados do twin.

## Políticas de Erro

| Cenário | Comportamento |
|---------|---------------|
| Planner timeout (>15s) | Fallback: plano determinístico com fila de revisão + 1 conceito novo |
| LLM indisponível | Exercícios do banco estático do pack; lição em modo leitura |
| RAG sem resultados | Teacher usa apenas curriculum.json do conceito |
| Avaliação ambígua | Examiner pede clarificação ou marca `needs_review` |
| Crash mid-session | Recovery a partir de `sessions` + último checkpoint de fase |

## Métricas Internas (Observabilidade)

| Métrica | Descrição |
|---------|-----------|
| `session.planning_latency_ms` | Tempo até plano válido |
| `session.phase_duration_ms` | Por fase e sessão |
| `session.exercises_per_phase` | Volume pedagógico |
| `session.mastery_delta_sum` | Soma de deltas na sessão |
| `session.abort_rate` | Sessões abortadas / iniciadas |

Métricas expostas ao analytics-engine como eventos — não enviadas a servidores externos no MVP.

## Limites e Quotas (MVP)

| Limite | Valor default | Configurável |
|--------|---------------|--------------|
| Sessões simultâneas | 1 | Não |
| Exercícios por fase Practice | 5–12 | Sim (planner) |
| Exercícios Evaluation | 3–5 | Sim |
| Duração máxima sessão | 90 min | Sim (perfil) |
| Warm-up exercises | 2–3 | Sim |
| Retry por exercício | 2 | Sim (settings) |

## Extensibilidade

Novos tipos de exercício exigem:

1. Extensão de `ExerciseType` na API (**10_Learning_API**).
2. Renderer na UI (Parte 7).
3. Rubrica no examiner-engine.
4. Peso opcional no mastery (accuracy vs. fluency).

Novas fases de sessão exigem extensão da máquina de estados e migração de `SessionPhase` enum.

## Referências Cruzadas

- Algoritmo de planeamento: **02_Lesson_Planner**
- Desbloqueio curricular: **03_Knowledge_Graph**
- Fórmula de domínio: **04_Mastery_Score**
- Fluxo utilizador: **09_Session_Flow**
- Contratos TypeScript: **10_Learning_API**

---

*O Learning Engine é o coração pedagógico do CogniLearn OS — onde dados, IA local e design instrucional convergem numa sessão coerente.*
