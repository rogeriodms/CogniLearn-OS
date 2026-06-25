# Goal Management

## Objetivo

Documentar o subsistema de **gestão de metas** do Learning Engine: criação, priorização, cálculo de progresso, integração com o Knowledge Graph e influência no Lesson Planner.

## Conceito de Meta

Uma **meta** (`LearningGoal`) representa intenção explícita do aluno — ex: "Completar A1 Greetings", "Dominar 50 vocábulos de viagem", "Preparar exame B1".

Metas traduzem intenção em **conjuntos de conceitos** do grafo curricular e métricas de progresso mensuráveis.

## Tipos de Meta

| Tipo | ID | Descrição | Progresso |
|------|-----|-----------|-----------|
| Curricular | `curriculum` | Conjunto de conceitos ou nível CEFR | % conceitos ≥ 80 mastery |
| Conceito único | `concept` | Dominar um conceito específico | mastery do conceito |
| Contagem | `count` | N conceitos dominados num domínio | count / target |
| Tempo | `time` | X horas de estudo em período | minutos / target |
| Data-alvo | `deadline` | Curricular + `dueDate` | progresso + dias restantes |

## Schema — LearningGoal

```typescript
interface LearningGoal {
  id: string;
  learnerId: string;
  packId: string;
  type: GoalType;
  title: string;
  description?: string;
  status: GoalStatus;
  priority: number;              // 1 = mais alta
  targetConceptIds: string[];
  targetMastery: number;         // Default 80
  targetCount?: number;          // Para type count
  targetMinutes?: number;        // Para type time
  dueDate?: Date;
  createdAt: Date;
  updatedAt: Date;
  completedAt?: Date;
  metadata: {
    source: 'onboarding' | 'user' | 'suggested';
    cefrLevel?: string;
    domain?: string;
    icon?: string;
  };
}

type GoalType = 'curriculum' | 'concept' | 'count' | 'time' | 'deadline';
type GoalStatus = 'active' | 'paused' | 'completed' | 'abandoned';
```

## Criação de Metas

### Onboarding

Fluxo inicial sugere 1–3 metas baseadas em:

- Idioma/ pack seleccionado.
- Nível auto-declarado (A1–B2).
- Tempo disponível semanal.

```typescript
interface GoalSuggestion {
  templateId: string;
  title: string;
  targetConceptIds: string[];
  estimatedWeeks: number;
  rationale: string;
}
```

Templates em `content/goals/` do pack (opcional).

### Criação Manual

Utilizador selecciona:

1. Pack activo.
2. Tipo de meta.
3. Conceitos ou domínio (UI mostra grafo).
4. Data opcional.
5. Prioridade.

Validação: todos `targetConceptIds` devem existir no `curriculum.json`.

### Meta Curricular por Nível CEFR

```
targetConceptIds = concepts.filter(c => c.level <= goal.cefrLevel)
```

Resolvido na criação — lista materializada para performance.

## Cálculo de Progresso

### Curricular / Concept / Deadline

```
progressPct = 100 × |{ c ∈ targets : mastery(c) >= targetMastery }| / |targets|
```

### Count

```
progressPct = 100 × min(dominadosNoDomínio, targetCount) / targetCount
```

### Time

```
progressPct = 100 × min(minutosEstudadosNoPeríodo, targetMinutes) / targetMinutes
```

Período: desde `createdAt` ou início da semana/mês conforme meta.

### GoalProgress Object

```typescript
interface GoalProgress {
  goalId: string;
  progressPct: number;           // 0 – 100
  conceptsMastered: number;
  conceptsTotal: number;
  averageMastery: number;
  estimatedCompletionDate?: Date;  // Regressão linear simples
  learningPathRemaining: string[]; // Conceitos não dominados ordenados
  atRisk: boolean;                 // deadline próxima + progresso baixo
}
```

## Learning Path

Para metas curriculares, o sistema calcula caminho mínimo no grafo:

```mermaid
flowchart LR
    G[Goal concept] --> R[Reverse prerequisites]
    R --> F[Filter mastery < 80]
    F --> T[Topological sort]
    T --> P[learningPathRemaining]
```

Usado na UI ("Próximos passos") e no planner (`goalRelevance` boost).

## Priorização no Planner

Metas activas ordenadas por `priority` ascendente.

```
goalRelevance(concept) =
  1.0  se concept ∈ targets da meta priority 1
  0.7  se concept ∈ targets de meta priority 2
  0.3  se concept é pré-requisito transitivo de target
  0.0  caso contrário
```

Múltiplas metas: usa **máximo** dos relevances.

Metas `paused` ignoradas. Metas `completed` arquivadas.

## Marcos e Eventos

| Marco | Acção |
|-------|-------|
| 25% | XP + notificação local; `goal_milestone` event |
| 50% | XP + sugestão ajuste dificuldade |
| 75% | XP + badge progresso |
| 100% | `status = completed`; XP grande; episodic memory |

### Meta `atRisk`

```
atRisk = dueDate exists
      AND daysRemaining < 14
      AND progressPct < (100 × daysElapsed / totalDays) × 0.8
```

UI mostra alerta suave; planner aumenta `w_goal` temporariamente (+0.10).

## Gestão de Estado

```mermaid
stateDiagram-v2
    [*] --> active: create
    active --> paused: user pause
    paused --> active: user resume
    active --> completed: progress >= 100
    active --> abandoned: user abandon
    paused --> abandoned: user abandon
    completed --> [*]
    abandoned --> [*]
```

Metas `abandoned` mantidas para histórico — não contam no planner.

## Limites MVP

| Limite | Valor |
|--------|-------|
| Metas activas simultâneas | 5 |
| Metas totais | 50 |
| Targets por meta curricular | 200 conceitos |

## Persistência SQLite

```sql
CREATE TABLE learning_goals (
  id TEXT PRIMARY KEY,
  learner_id TEXT NOT NULL,
  pack_id TEXT NOT NULL,
  type TEXT NOT NULL,
  title TEXT NOT NULL,
  description TEXT,
  status TEXT NOT NULL DEFAULT 'active',
  priority INTEGER NOT NULL DEFAULT 1,
  target_concept_ids TEXT NOT NULL,  -- JSON array
  target_mastery REAL DEFAULT 80,
  target_count INTEGER,
  target_minutes INTEGER,
  due_date INTEGER,
  metadata TEXT,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,
  completed_at INTEGER
);

CREATE INDEX idx_goals_learner_status ON learning_goals(learner_id, status);
```

## GoalService API

```typescript
interface GoalService {
  create(input: CreateGoalInput): Promise<LearningGoal>;
  update(id: string, patch: UpdateGoalInput): Promise<LearningGoal>;
  pause(id: string): Promise<void>;
  resume(id: string): Promise<void>;
  abandon(id: string): Promise<void>;
  getActive(learnerId: string): Promise<LearningGoal[]>;
  getProgress(goalId: string): Promise<GoalProgress>;
  suggest(learnerId: string, packId: string): Promise<GoalSuggestion[]>;
  reorderPriorities(orderedIds: string[]): Promise<void>;
}
```

## Integração com Outros Subsistemas

| Subsistema | Integração |
|------------|------------|
| Lesson Planner | `goalIds` no PlanRequest; `goalRelevance` |
| Gamification | Marcos XP e badge `goal_complete` |
| Memory Engine | Episodic `goal_progress` |
| Analytics | `goal_progress_snapshot` diário |
| Digital Twin | `activeGoalsSummary` no twin |
| UI (Parte 7) | Ecrã Goals, widget Home |

## Exemplo Completo

**Meta:** "A1 — Cumprimentos e Introduções"

```json
{
  "type": "curriculum",
  "title": "A1 — Cumprimentos",
  "targetConceptIds": ["greet-hello", "greet-goodbye", "intro-name", "intro-age"],
  "targetMastery": 80,
  "priority": 1,
  "dueDate": "2026-08-01"
}
```

**Progresso após 2 sessões:**

```json
{
  "progressPct": 50,
  "conceptsMastered": 2,
  "conceptsTotal": 4,
  "averageMastery": 71,
  "learningPathRemaining": ["intro-name", "intro-age"],
  "atRisk": false
}
```

## Boas Práticas para Autores

- Metas pequenas (4–12 conceitos) têm melhor engagement.
- Incluir mix de domínios evita fadiga.
- `dueDate` realista: ~1.5× `estimatedMinutes` sum / minutosSemanais.

## Referências

- Conceitos e unlock: **03_Knowledge_Graph**
- Mastery threshold: **04_Mastery_Score**
- Planner: **02_Lesson_Planner**
- API completa: **10_Learning_API**

---

*As metas traduzem intenção em progresso mensurável — orientando o planner e motivando o aluno com marcos claros.*
