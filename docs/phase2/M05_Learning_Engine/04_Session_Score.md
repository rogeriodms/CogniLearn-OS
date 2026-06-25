# 04 — Session Score

> **Pacote:** `core/learning-engine/src/scoring/SessionScoreCalculator.ts`  
> **Trigger:** `endSession(sessionId)`

---

## 1. Objetivo

Definir o **score agregado de sessão** — métrica 0–100 que resume desempenho, engagement e progresso numa sessão completa. Alimenta analytics, gamificação e decisões do Reflection Agent.

---

## 2. Visão Geral

```mermaid
flowchart LR
  ATT[AttemptRecords] --> SSC[SessionScoreCalculator]
  META[SessionMetadata] --> SSC
  PLAN[ActivityPlan] --> SSC
  SSC --> SS[SessionScore 0-100]
  SSC --> COMP[SessionScoreComponents]
  SS --> AN[Analytics M09]
  SS --> RF[Reflection M08]
```

O Session Score **não substitui** Mastery Score — mede a sessão, não o domínio de longo prazo.

---

## 3. Componentes e Pesos

```mermaid
pie title Pesos Session Score (MVP)
    "Performance" : 45
    "Engagement" : 20
    "Progress" : 25
    "Consistency" : 10
```

| Componente | Peso | Descrição |
|------------|------|-----------|
| **Performance** | 45% | Acurácia ponderada por fase e dificuldade |
| **Engagement** | 20% | Completude, tempo activo, aborts |
| **Progress** | 25% | Delta mastery, conceitos novos tocados |
| **Consistency** | 10% | Variância de desempenho intra-sessão |

### Fórmula Principal

```
sessionScore = 100 × (
    w_perf × performanceNorm +
    w_eng × engagementNorm +
    w_prog × progressNorm +
    w_cons × consistencyNorm
)
```

**Pesos:** `w_perf=0.45`, `w_eng=0.20`, `w_prog=0.25`, `w_cons=0.10`

```typescript
export interface SessionScore {
  sessionId: string;
  score: number;                    // 0–100
  components: SessionScoreComponents;
  grade: SessionGrade;
  computedAt: Date;
}

export interface SessionScoreComponents {
  performance: number;
  engagement: number;
  progress: number;
  consistency: number;
}

export type SessionGrade = 'A' | 'B' | 'C' | 'D' | 'F';

const SESSION_SCORE_WEIGHTS = {
  performance: 0.45,
  engagement: 0.20,
  progress: 0.25,
  consistency: 0.10,
} as const;
```

---

## 4. Sinal 1 — Performance

### Dados

```typescript
interface SessionAttemptSummary {
  attempts: AttemptRecord[];
  phaseWeights: Record<SessionPhaseType, number>;
}
```

### Cálculo

```
performanceRaw = Σ (attemptScore × difficulty × phaseWeight) / Σ (difficulty × phaseWeight)

attemptScore = correct ? 1.0 : (partialCredit ?? 0.0)
```

**Phase weights (avaliação):**

| Fase | Peso |
|------|------|
| evaluation | 1.0 |
| practice | 0.7 |
| warmup | 0.3 |
| lesson | 0.0 (excluído) |

```typescript
function computePerformance(attempts: AttemptRecord[]): number {
  const evaluative = attempts.filter(a => a.phase !== 'lesson');
  if (evaluative.length === 0) return 0.5;

  let numerator = 0;
  let denominator = 0;

  for (const a of evaluative) {
    const phaseW = PHASE_WEIGHTS[a.phase] ?? 0.7;
    const score = a.correct ? 1.0 : (a.partialCredit ?? 0);
    numerator += score * a.difficulty * phaseW;
    denominator += a.difficulty * phaseW;
  }

  return denominator > 0 ? numerator / denominator : 0.5;
}
```

---

## 5. Sinal 2 — Engagement

```
engagementNorm = 0.4 × completionRate + 0.3 × activeTimeRatio + 0.3 × (1 - abortRate)
```

| Métrica | Cálculo |
|---------|---------|
| `completionRate` | fases completadas / fases planeadas |
| `activeTimeRatio` | tempo activo / tempo total sessão |
| `abortRate` | exercícios abortados / total exercícios |

```typescript
function computeEngagement(meta: SessionMetadata): number {
  const completionRate = meta.phasesCompleted / meta.phasesPlanned;
  const activeTimeRatio = clamp(
    meta.activeDurationMs / meta.totalDurationMs,
    0, 1,
  );
  const abortRate = meta.abortedExercises / Math.max(meta.totalExercises, 1);

  return clamp(
    0.4 * completionRate +
    0.3 * activeTimeRatio +
    0.3 * (1 - abortRate),
    0, 1,
  );
}
```

Penalização se sessão < 50% do budget planeado sem abort explícito: `-0.15`.

---

## 6. Sinal 3 — Progress

```
progressNorm = 0.5 × masteryDeltaNorm + 0.3 × newConceptsRatio + 0.2 × reviewSuccessRate
```

| Métrica | Cálculo |
|---------|---------|
| `masteryDeltaNorm` | `clamp(avgDeltaMastery / 10, 0, 1)` |
| `newConceptsRatio` | conceitos novos praticados / conceitos novos planeados |
| `reviewSuccessRate` | acertos em reviews / total reviews |

```typescript
function computeProgress(
  masteryDeltas: Map<string, number>,
  plan: ActivityPlan,
  attempts: AttemptRecord[],
): number {
  const deltas = [...masteryDeltas.values()];
  const avgDelta = deltas.length > 0
    ? deltas.reduce((a, b) => a + b, 0) / deltas.length
    : 0;
  const masteryDeltaNorm = clamp(avgDelta / 10, 0, 1);

  const newPlanned = plan.metadata.newConceptCount;
  const newTouched = countNewConceptsTouched(attempts, plan);
  const newConceptsRatio = newPlanned > 0 ? newTouched / newPlanned : 1;

  const reviewAttempts = attempts.filter(a => a.isReview);
  const reviewSuccess = reviewAttempts.filter(a => a.correct).length;
  const reviewSuccessRate = reviewAttempts.length > 0
    ? reviewSuccess / reviewAttempts.length
    : 1;

  return clamp(
    0.5 * masteryDeltaNorm +
    0.3 * newConceptsRatio +
    0.2 * reviewSuccessRate,
    0, 1,
  );
}
```

---

## 7. Sinal 4 — Consistency

```
consistencyNorm = 1 - clamp(variance(attemptScores) × 2, 0, 1)
```

Baixa variância = desempenho estável = score mais alto.

Excepção: se `performanceNorm > 0.9`, bónus `+0.05` (excelência sustentada).

---

## 8. Grades

| Score | Grade | Mensagem tipo |
|-------|-------|---------------|
| 90–100 | A | Excelente sessão |
| 80–89 | B | Muito bom |
| 70–79 | C | Bom progresso |
| 60–69 | D | Pode melhorar |
| 0–59 | F | Sessão difícil |

---

## 9. Pipeline

```typescript
class SessionScoreCalculator {
  compute(input: SessionScoreInput): SessionScore {
    const performance = computePerformance(input.attempts);
    const engagement = computeEngagement(input.metadata);
    const progress = computeProgress(
      input.masteryDeltas,
      input.plan,
      input.attempts,
    );
    const consistency = computeConsistency(input.attempts);

    const score = clamp(
      100 * (
        SESSION_SCORE_WEIGHTS.performance * performance +
        SESSION_SCORE_WEIGHTS.engagement * engagement +
        SESSION_SCORE_WEIGHTS.progress * progress +
        SESSION_SCORE_WEIGHTS.consistency * consistency
      ),
      0, 100,
    );

    return {
      sessionId: input.sessionId,
      score,
      components: { performance, engagement, progress, consistency },
      grade: scoreToGrade(score),
      computedAt: new Date(),
    };
  }
}
```

---

## 10. Persistência

```sql
CREATE TABLE session_scores (
  session_id TEXT PRIMARY KEY,
  learner_id TEXT NOT NULL,
  score REAL NOT NULL,
  performance REAL NOT NULL,
  engagement REAL NOT NULL,
  progress REAL NOT NULL,
  consistency REAL NOT NULL,
  grade TEXT NOT NULL,
  computed_at INTEGER NOT NULL
);
```

---

## 11. Critérios de Aceite

| ID | Critério | Verificação |
|----|----------|-------------|
| AC-M05-04-01 | Score ∈ [0, 100] | Unit |
| AC-M05-04-02 | Pesos somam 1.0 | Unit |
| AC-M05-04-03 | Sessão 100% acertos evaluation → score > 85 | Unit |
| AC-M05-04-04 | Alta taxa abort → engagement baixo | Unit |
| AC-M05-04-05 | Delta mastery positivo aumenta progress | Unit |
| AC-M05-04-06 | Persistido em `session_scores` | Integration |
| AC-M05-04-07 | Emitido em `SessionCompleted` event | Integration |

---

## 12. Referências

- [05_Mastery_Score.md](./05_Mastery_Score.md)
- [01_Planning.md](./01_Planning.md)
- M08 [04_Reflection.md](../M08_Multi_Agent/04_Reflection.md)
- M09 Analytics

---

*O Session Score resume num único número a qualidade da experiência de aprendizagem — sem substituir o domínio de longo prazo.*
