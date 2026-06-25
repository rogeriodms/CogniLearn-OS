# 05 — Mastery Score (Fórmula Completa)

> **Pacote:** `core/learning-engine/src/scoring/MasteryCalculator.ts`  
> **Escala:** 0.0 – 100.0 por conceito  
> **Relacionado:** RF-007, Fase 1 `04_Mastery_Score.md`

---

## 1. Objetivo

Definir a **fórmula de Mastery Score** com pesos explícitos, quatro sinais normalizados, decay temporal, actualização incremental e pipeline pós-exercício — implementação de referência para o framework.

---

## 2. Semântica da Escala

| Intervalo | Rótulo | Significado |
|-----------|--------|-------------|
| 0 – 39 | Novato | Domínio frágil |
| 40 – 59 | Em desenvolvimento | Compreensão parcial |
| 60 – 79 | Competente | Uso consistente |
| 80 – 100 | Dominado | Pronto para avançar |

**Threshold de domínio:** `mastery >= 80` → desbloqueio de dependentes (com pré-requisitos ≥ 70).

---

## 3. Fórmula Principal com Pesos

```mermaid
pie title Pesos Mastery Score (MVP)
    "Accuracy" : 40
    "Response Time" : 20
    "Retention" : 25
    "Confidence" : 15
```

```
mastery = 100 × (
    w_acc × accuracyNorm +
    w_time × timeNorm +
    w_ret × retentionNorm +
    w_conf × confidenceNorm
)
```

### Pesos MVP (obrigatórios)

| Sinal | Peso (`w_*`) | Variável |
|-------|--------------|----------|
| Accuracy | **0.40** | `w_acc` |
| Response Time | **0.20** | `w_time` |
| Retention | **0.25** | `w_ret` |
| Confidence | **0.15** | `w_conf` |

**Invariante:** `w_acc + w_time + w_ret + w_conf = 1.0`

```typescript
export const MASTERY_WEIGHTS: MasteryWeightsConfig = {
  accuracy: 0.40,
  responseTime: 0.20,
  retention: 0.25,
  confidence: 0.15,
  decayRate: 0.5,
  masteredThreshold: 80,
};

export interface MasteryWeightsConfig {
  accuracy: number;
  responseTime: number;
  retention: number;
  confidence: number;
  decayRate: number;
  masteredThreshold: number;
}

export interface MasteryComponents {
  accuracyNorm: number;
  timeNorm: number;
  retentionNorm: number;
  confidenceNorm: number;
}

export interface MasteryRecord {
  conceptId: string;
  learnerId: string;
  mastery: number;
  components: MasteryComponents;
  lastPracticedAt: Date;
  updatedAt: Date;
}
```

### Implementação

```typescript
function composeMastery(components: MasteryComponents, weights = MASTERY_WEIGHTS): number {
  const raw =
    weights.accuracy * components.accuracyNorm +
    weights.responseTime * components.timeNorm +
    weights.retention * components.retentionNorm +
    weights.confidence * components.confidenceNorm;

  return clamp(raw * 100, 0, 100);
}
```

---

## 4. Sinal 1 — Accuracy (w_acc = 0.40)

### Entrada

Últimas `N=20` tentativas avaliadas:

```typescript
interface AttemptRecord {
  exerciseId: string;
  correct: boolean;
  partialCredit?: number;
  difficulty: number;
  phase: 'warmup' | 'practice' | 'evaluation';
  weight: number;
  occurredAt: Date;
}
```

### Cálculo batch

```
accuracyRaw = Σ (attemptScore × difficulty × phaseWeight) / Σ (difficulty × phaseWeight)

attemptScore = correct ? 1.0 : (partialCredit ?? 0.0)
```

**Phase weights:**

| Fase | Peso |
|------|------|
| evaluation | 1.0 |
| practice | 0.7 |
| warmup | 0.3 |

### Actualização incremental (EMA)

```
accuracyNorm_new = α × attemptScore + (1 - α) × accuracyNorm_old
```

| Fase | α |
|------|---|
| evaluation | 0.15 |
| practice | 0.10 |
| warmup | 0.05 |

```typescript
function updateAccuracy(
  prev: number,
  attempt: AttemptRecord,
): number {
  const score = attempt.correct ? 1.0 : (attempt.partialCredit ?? 0);
  const alpha = ACCURACY_ALPHA[attempt.phase];
  return alpha * score + (1 - alpha) * prev;
}
```

---

## 5. Sinal 2 — Response Time (w_time = 0.20)

### Baseline

```
expectedTimeMs = concept.estimatedMinutes × 60 × 1000 / 10
```

### Normalização

```
timeRatio = median(latencyMs dos últimos 10 acertos) / expectedTimeMs

timeNorm = clamp(1.0 - (timeRatio - 0.5) / 1.5, 0, 1)
```

| timeRatio | timeNorm |
|-----------|----------|
| ≤ 0.5 | 1.0 |
| 1.0 | 0.67 |
| ≥ 2.0 | 0.0 |

### Penalização hesitação

Se `latencyMs > 3 × expectedTimeMs` em evaluation: `timeNorm -= 0.1`

```typescript
function computeTimeNorm(
  correctAttempts: AttemptRecord[],
  expectedTimeMs: number,
): number {
  const latencies = correctAttempts
    .slice(-10)
    .map(a => a.latencyMs)
    .sort((a, b) => a - b);

  if (latencies.length === 0) return 0.5;

  const median = latencies[Math.floor(latencies.length / 2)];
  const timeRatio = median / expectedTimeMs;
  let norm = clamp(1.0 - (timeRatio - 0.5) / 1.5, 0, 1);

  const lastEval = correctAttempts.find(a => a.phase === 'evaluation');
  if (lastEval && lastEval.latencyMs > 3 * expectedTimeMs) {
    norm -= 0.1;
  }

  return clamp(norm, 0, 1);
}
```

---

## 6. Sinal 3 — Retention (w_ret = 0.25)

Captura desempenho em **revisões espaçadas** (SM-2).

```typescript
interface RetentionEvent {
  reviewGeneration: number;
  correct: boolean;
  daysSinceLastPractice: number;
  occurredAt: Date;
}
```

### Cálculo

```
retentionScore = Σ (reviewValue × recencyDecay) / count(reviews)

reviewValue = correct ? 1.0 : 0.0
recencyDecay = 0.9^daysSinceEvent
```

Bónus retenção longo prazo:

```
if correct AND daysSinceLastPractice >= scheduledInterval:
    reviewValue += 0.2
```

```typescript
function computeRetentionNorm(events: RetentionEvent[]): number {
  if (events.length === 0) return -1; // sinal proxy

  let sum = 0;
  for (const e of events) {
    const daysSince = daysBetween(e.occurredAt, clock.now());
    let value = e.correct ? 1.0 : 0.0;
    if (e.correct && e.daysSinceLastPractice >= getScheduledInterval(e.reviewGeneration)) {
      value += 0.2;
    }
    sum += value * Math.pow(0.9, daysSince);
  }

  return clamp(sum / events.length, 0, 1);
}
```

**Proxy sem histórico:** `retentionNorm = accuracyNorm × 0.8`

---

## 7. Sinal 4 — Confidence (w_conf = 0.15)

### Auto-avaliação (1–5)

```
selfReportNorm = (rating - 1) / 4
```

### Consistência

```
variance = var(last 5 attemptScores)
consistencyNorm = 1.0 - clamp(variance × 2, 0, 1)
```

### Calibração (overconfidence)

```
if selfReportNorm > accuracyNorm + 0.3:
    calibrationPenalty = 0.15
else:
    calibrationPenalty = 0
```

### Combinação

```
confidenceNorm = clamp(
    0.6 × selfReportNorm + 0.4 × consistencyNorm - calibrationPenalty,
    0, 1
)
```

Default sem self-report: `confidenceNorm = consistencyNorm`

---

## 8. Decay Temporal

```
mastery_decayed = mastery - (decayRate × daysSinceLastPractice × (1 - retentionNorm))
```

| Parâmetro | Default |
|-----------|---------|
| `decayRate` | 0.5 pts/dia |
| Início decay | Após 3 dias sem prática |
| Máximo por evento | 5 pontos |

Aplicado em:
1. Job diário ao abrir app
2. Antes de `createPlan()` se `daysSinceLastPractice > 3`

Decay afecta score composto final — **não** os componentes individuais directamente.

```typescript
function applyDecay(
  mastery: number,
  daysSince: number,
  retentionNorm: number,
  decayRate: number,
): number {
  if (daysSince <= 3) return mastery;
  const decay = decayRate * (daysSince - 3) * (1 - retentionNorm);
  return Math.max(mastery - Math.min(decay, 5), 0);
}
```

---

## 9. Pipeline de Actualização

```mermaid
sequenceDiagram
    participant EX as Examiner
    participant LE as Learning Engine
    participant MC as MasteryCalculator
    participant ME as Memory Engine
    participant KG as Knowledge Graph

    EX->>LE: EvaluationResult
    LE->>MC: update(conceptId, attempt)
    MC->>MC: Recalc accuracy, time, confidence
    MC->>MC: composeMastery()
    MC->>ME: persist mastery_record
    MC->>KG: check dependents unlock
    KG-->>LE: ConceptUnlocked[]
    LE->>LE: Emit MasteryUpdated
```

```typescript
class MasteryCalculator {
  update(conceptId: string, attempt: AttemptRecord): MasteryUpdate {
    const record = this.repo.get(conceptId);
    const components = { ...record.components };

    components.accuracyNorm = updateAccuracy(components.accuracyNorm, attempt);
    components.timeNorm = updateTimeNorm(components.timeNorm, attempt, conceptId);
    components.confidenceNorm = updateConfidence(components.confidenceNorm, attempt);

    if (attempt.isReview) {
      components.retentionNorm = updateRetention(components.retentionNorm, attempt);
    } else if (components.retentionNorm < 0) {
      components.retentionNorm = components.accuracyNorm * 0.8;
    }

    const mastery = composeMastery(components);

    return {
      conceptId,
      previousMastery: record.mastery,
      newMastery: mastery,
      components,
    };
  }
}
```

---

## 10. Histórico

```typescript
interface MasteryHistoryEntry {
  conceptId: string;
  mastery: number;
  accuracyNorm: number;
  timeNorm: number;
  retentionNorm: number;
  confidenceNorm: number;
  trigger: 'exercise' | 'decay' | 'consolidation' | 'manual';
  sessionId?: string;
  recordedAt: Date;
}
```

Retenção: 90 dias MVP; agregações mensais para analytics.

---

## 11. Agregações

```
domainMastery(domain) = Σ (importance × mastery) / Σ importance

goalMastery(goal) = média dos conceitos alvo
```

---

## 12. Diferença vs Fórmula Simplificada (RF-007)

Stakeholders (Fase 1):

```
mastery_new = mastery_old + (5 × correct) - (3 × error) - decay
```

Implementação real: **score composto** com quatro sinais. A simplificada aproxima comportamento médio.

---

## 13. Testes Unitários

| Caso | Expectativa |
|------|-------------|
| 5 acertos evaluation dif 0.8 | mastery > 70 |
| Acerto lento (>2× baseline) | timeNorm baixo |
| Revisão SM-2 correcta após 7d | retentionNorm alto |
| Overconfidence 5/5 com 50% acertos | calibrationPenalty |
| 10 dias sem prática | decay max 5 pts |

---

## 14. Critérios de Aceite

| ID | Critério | Verificação |
|----|----------|-------------|
| AC-M05-05-01 | Pesos 0.40/0.20/0.25/0.15 | Unit |
| AC-M05-05-02 | mastery ∈ [0, 100] sempre | Property |
| AC-M05-05-03 | Acertos aumentam, erros diminuem | Unit |
| AC-M05-05-04 | Decay após 7 dias sem prática | Unit |
| AC-M05-05-05 | Histórico 90 dias consultável | Integration |
| AC-M05-05-06 | Unlock em mastery ≥ 80 | Integration |
| AC-M05-05-07 | Componentes persistidos separadamente | Integration |
| AC-M05-05-08 | Evento `MasteryUpdated` emitido | Integration |

---

## 15. Referências

- [03_Difficulty_Score.md](./03_Difficulty_Score.md)
- [01_Planning.md](./01_Planning.md)
- M02 `mastery_records`
- M04 Memory Engine — SM-2

---

*O Mastery Score é multidimensional — mede acertos, fluência, retenção e calibração de confiança.*
