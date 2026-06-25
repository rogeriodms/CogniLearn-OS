# 06 — Selecção de Objectivos

> **Pacote:** `core/learning-engine/src/objectives/ObjectiveSelector.ts`  
> **Input:** Goals + Knowledge Graph + Twin  
> **Output:** `ObjectiveSelection`

---

## 1. Objetivo

Documentar o algoritmo que **prioriza metas activas e conceitos** antes do planeamento. Transforma múltiplos objectivos possíveis num conjunto focado para a sessão actual.

---

## 2. Posição no Pipeline

```mermaid
flowchart LR
  GOALS[Goals Service] --> OS[ObjectiveSelector]
  KG[Knowledge Graph] --> OS
  TWIN[Digital Twin] --> OS
  MAST[Mastery Snapshot] --> OS
  OS --> OBJ[ObjectiveSelection]
  OBJ --> PE[PlannerEngine]
```

---

## 3. Contratos

```typescript
export interface ObjectiveSelector {
  select(context: ObjectiveSelectionContext): ObjectiveSelection;
}

export interface ObjectiveSelectionContext {
  learnerId: string;
  packId: string;
  sessionId: string;
  activeGoals: Goal[];
  masterySnapshot: ReadonlyMap<string, number>;
  twin: TwinSummary;
  curriculum: CurriculumGraph;
  maxConcepts?: number;
}

export interface Goal {
  id: string;
  title: string;
  targetConceptIds: string[];
  priority: number;           // 1–10
  deadline?: Date;
  progress: number;           // 0–1
  status: 'active' | 'paused' | 'completed';
}

export interface ObjectiveSelection {
  sessionId: string;
  primaryGoalId: string | null;
  activeGoalIds: string[];
  priorityConceptIds: string[];
  ancestorWeight: number;
  rationale: string;
  scores: ConceptObjectiveScore[];
}

export interface ConceptObjectiveScore {
  conceptId: string;
  score: number;
  sources: string[];          // goal IDs que contribuíram
}
```

---

## 4. Algoritmo

### 4.1 Visão geral

```
1. Filtrar goals activos (status = active, progress < 1)
2. Ordenar goals por score composto
3. Seleccionar top maxActiveGoals (default 3)
4. Expandir targetConceptIds com ancestrais relevantes
5. Pontuar cada conceito candidato
6. Retornar top maxConcepts (default 20)
```

### 4.2 Pseudocódigo

```typescript
function select(context: ObjectiveSelectionContext): ObjectiveSelection {
  const maxGoals = config.objectives.maxActiveGoals;
  const maxConcepts = context.maxConcepts ?? 20;

  // ── Passo 1: Goals activos ──
  const activeGoals = context.activeGoals
    .filter(g => g.status === 'active' && g.progress < 1);

  if (activeGoals.length === 0) {
    return fallbackPackDefault(context);
  }

  // ── Passo 2: Score de goals ──
  const scoredGoals = activeGoals.map(goal => ({
    goal,
    score: scoreGoal(goal, context),
  })).sort((a, b) => b.score - a.score);

  const selectedGoals = scoredGoals.slice(0, maxGoals).map(s => s.goal);
  const primaryGoal = selectedGoals[0] ?? null;

  // ── Passo 3: Conceitos candidatos ──
  const conceptScores = new Map<string, ConceptObjectiveScore>();

  for (const goal of selectedGoals) {
  for (const conceptId of goal.targetConceptIds) {
      addConceptScore(conceptScores, conceptId, goal, 1.0);
      // Ancestrais com peso reduzido
      const ancestors = getAncestors(context.curriculum, conceptId);
      for (const ancId of ancestors) {
        addConceptScore(
          conceptScores,
          ancId,
          goal,
          config.objectives.goalRelevanceAncestorWeight,
        );
      }
    }
  }

  // ── Passo 4: Boost por mastery gap ──
  for (const [id, entry] of conceptScores) {
    const mastery = context.masterySnapshot.get(id) ?? 0;
    const gapBoost = mastery < 80 ? (80 - mastery) / 80 * 0.2 : 0;
    entry.score += gapBoost;
  }

  // ── Passo 5: Ordenar e truncar ──
  const sorted = [...conceptScores.values()]
    .sort((a, b) => b.score - a.score)
    .slice(0, maxConcepts);

  return {
    sessionId: context.sessionId,
    primaryGoalId: primaryGoal?.id ?? null,
    activeGoalIds: selectedGoals.map(g => g.id),
    priorityConceptIds: sorted.map(s => s.conceptId),
    ancestorWeight: config.objectives.goalRelevanceAncestorWeight,
    rationale: buildObjectiveRationale(selectedGoals, sorted),
    scores: sorted,
  };
}
```

### 4.3 Score de Goal

```
goalScore =
    w_priority × (goal.priority / 10)
  + w_deadline × deadlineUrgency(goal.deadline)
  + w_gap × (1 - goal.progress)
  + w_twin × twinAlignment(goal, twin)
```

| Peso | Valor |
|------|-------|
| `w_priority` | 0.35 |
| `w_deadline` | 0.25 |
| `w_gap` | 0.25 |
| `w_twin` | 0.15 |

```typescript
function scoreGoal(goal: Goal, ctx: ObjectiveSelectionContext): number {
  const priorityNorm = goal.priority / 10;
  const deadlineUrgency = goal.deadline
    ? clamp(1 - daysBetween(clock.now(), goal.deadline) / 30, 0, 1)
    : 0.3;
  const gap = 1 - goal.progress;
  const twinAlign = computeTwinAlignment(goal, ctx.twin);

  return (
    0.35 * priorityNorm +
    0.25 * deadlineUrgency +
    0.25 * gap +
    0.15 * twinAlign
  );
}
```

### 4.4 deadlineUrgency

| Dias até deadline | Urgency |
|-------------------|---------|
| < 0 (vencido) | 1.0 |
| 0–7 | 0.9 |
| 8–14 | 0.7 |
| 15–30 | 0.5 |
| > 30 ou sem deadline | 0.3 |

### 4.5 twinAlignment

```typescript
function computeTwinAlignment(goal: Goal, twin: TwinSummary): number {
  const overlap = goal.targetConceptIds.filter(id =>
    twin.weakConceptIds?.includes(id),
  ).length;
  if (goal.targetConceptIds.length === 0) return 0.5;
  return overlap / goal.targetConceptIds.length;
}
```

---

## 5. Fallback sem Goals

Quando não há metas activas:

```typescript
function fallbackPackDefault(ctx: ObjectiveSelectionContext): ObjectiveSelection {
  const concepts = [...ctx.curriculum.concepts.values()]
    .filter(c => {
      const m = ctx.masterySnapshot.get(c.id) ?? 0;
      return m < 80;
    })
    .sort((a, b) => b.importance - a.importance)
    .slice(0, 20);

  return {
    sessionId: ctx.sessionId,
    primaryGoalId: null,
    activeGoalIds: [],
    priorityConceptIds: concepts.map(c => c.id),
    ancestorWeight: 0.3,
    rationale: 'Sem metas activas — priorizado por importance do curriculum.',
    scores: concepts.map(c => ({
      conceptId: c.id,
      score: c.importance,
      sources: ['pack_default'],
    })),
  };
}
```

---

## 6. Tabelas de Decisão

| Condição | Acção |
|----------|-------|
| 1 goal activo | Primary = esse goal |
| 3+ goals, deadlines próximos | Priorizar urgency |
| Goal 100% progress | Excluir |
| Conceito bloqueado | Excluir da priority list |
| Twin weakConceptIds ∩ goal | Boost twinAlignment |

---

## 7. Exemplo

**Goals:**
- G1: "A1 Greetings" (priority 8, progress 0.4, deadline 5 dias)
- G2: "A1 Numbers" (priority 5, progress 0.7, sem deadline)

**Output:**
```json
{
  "primaryGoalId": "g1",
  "activeGoalIds": ["g1", "g2"],
  "priorityConceptIds": ["greet-hello", "greet-goodbye", "intro-name", "num-1-10"],
  "rationale": "G1 com deadline em 5 dias e maior gap de progresso."
}
```

---

## 8. Critérios de Aceite

| ID | Critério | Verificação |
|----|----------|-------------|
| AC-M05-06-01 | Sem goals → fallback pack default | Unit |
| AC-M05-06-02 | Max 3 goals activos | Unit |
| AC-M05-06-03 | Deadline vencido → urgency 1.0 | Unit |
| AC-M05-06-04 | Ancestrais com ancestorWeight | Unit |
| AC-M05-06-05 | Conceitos bloqueados excluídos | Integration |
| AC-M05-06-06 | Output alimenta PlanRequest | Integration |

---

## 9. Referências

- [01_Planning.md](./01_Planning.md)
- M01 Goal entity
- Fase 1 `08_Goal_Management.md`

---

*A selecção de objectivos garante que cada sessão avança deliberadamente as metas do aluno — não apenas conceitos aleatórios do pack.*
