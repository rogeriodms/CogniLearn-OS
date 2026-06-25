# Mastery Score

## Objetivo

Definir a **fórmula de Mastery Score** (0–100) por conceito: sinais de entrada, pesos, normalização, decay temporal e regras de actualização após cada exercício e sessão.

## Visão Geral

O Mastery Score quantifica o **domínio estimado** de um conceito. É a principal variável para:

- Desbloqueio de conceitos dependentes (**03_Knowledge_Graph**).
- Calibração de dificuldade (**05_Adaptive_Difficulty**).
- Priorização no planner (**02_Lesson_Planner**).
- Visualização no Dashboard (Parte 9).

Persistência: tabela `mastery_records` via memory-engine (Parte 4).

## Escala e Semântica

| Intervalo | Rótulo | Significado pedagógico |
|-----------|--------|------------------------|
| 0 – 39 | Novato | Exposição inicial ou domínio frágil |
| 40 – 59 | Em desenvolvimento | Compreensão parcial, erros frequentes |
| 60 – 79 | Competente | Uso consistente com lapsos ocasionais |
| 80 – 100 | Dominado | Pronto para avançar; filhos desbloqueáveis |

**Threshold de domínio:** `mastery >= 80` (RF-007).

## Componentes do Score

O score composto combina **quatro sinais** normalizados para [0, 1]:

```mermaid
pie title Pesos do Mastery Score (MVP)
    "Accuracy (acurácia)" : 40
    "Response Time (tempo)" : 20
    "Retention (retenção)" : 25
    "Confidence (confiança)" : 15
```

| Sinal | Peso | Descrição |
|-------|------|-----------|
| **Accuracy** | 40% | Taxa de acertos ponderada por dificuldade |
| **Response Time** | 20% | Rapidez vs. baseline do conceito |
| **Retention** | 25% | Desempenho em revisões espaçadas |
| **Confidence** | 15% | Auto-avaliação e consistência |

### Fórmula Principal

```
mastery = 100 × (
    w_acc × accuracyNorm +
    w_time × timeNorm +
    w_ret × retentionNorm +
    w_conf × confidenceNorm
)
```

**Pesos MVP:** `w_acc=0.40`, `w_time=0.20`, `w_ret=0.25`, `w_conf=0.15`.

Resultado clamped: `mastery = clamp(mastery, 0, 100)`.

## Sinal 1 — Accuracy (Acurácia)

### Dados de entrada

Lista das últimas `N` tentativas avaliadas (default `N=20`) para o conceito:

```typescript
interface AttemptRecord {
  exerciseId: string;
  correct: boolean;
  partialCredit?: number;    // 0.0 – 1.0 para respostas parciais
  difficulty: number;          // 0.0 – 1.0
  phase: 'warmup' | 'practice' | 'evaluation';
  weight: number;              // evaluation > practice > warmup
  occurredAt: Date;
}
```

### Cálculo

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

### Normalização

```
accuracyNorm = accuracyRaw    // já em [0, 1]
```

### Actualização incremental (após cada exercício)

```
accuracyNorm_new = α × attemptScore_new + (1 - α) × accuracyNorm_old
```

`α = 0.15` para evaluation, `0.10` para practice, `0.05` para warmup.

## Sinal 2 — Response Time (Tempo de Resposta)

Mede fluência — respostas rápidas e correctas indicam maior domínio.

### Baseline por conceito

```
expectedTimeMs = concept.estimatedMinutes × 60 × 1000 / 10
```

~10 "unidades de resposta" por conceito; calibrado com analytics.

### Normalização

```
timeRatio = median(last 10 correct attempts latencyMs) / expectedTimeMs

timeNorm = clamp(1.0 - (timeRatio - 0.5) / 1.5, 0, 1)
```

| timeRatio | timeNorm | Interpretação |
|-----------|----------|---------------|
| ≤ 0.5 | 1.0 | Muito rápido |
| 1.0 | 0.67 | Na média |
| ≥ 2.0 | 0.0 | Lento demais |

Respostas incorrectas não entram no cálculo de mediana.

### Penalização por hesitação extrema

Se `latencyMs > 3 × expectedTimeMs` em evaluation:

```
timeNorm -= 0.1   // hesitação forte
```

## Sinal 3 — Retention (Retenção)

Captura desempenho em **revisões espaçadas** (SM-2) — combate a ilusão de competência.

### Dados

```typescript
interface RetentionEvent {
  reviewGeneration: number;   // 1ª, 2ª, 3ª revisão...
  correct: boolean;
  daysSinceLastPractice: number;
  occurredAt: Date;
}
```

### Cálculo

```
retentionScore = Σ (reviewValue × recencyDecay) / count(reviews)

reviewValue = correct ? 1.0 : 0.0
recencyDecay = 0.9^daysSinceEvent   // eventos recentes pesam mais
```

Bónus por revisões espaçadas bem-sucedidas:

```
if correct AND daysSinceLastPractice >= scheduledInterval:
    reviewValue += 0.2   // bónus retenção de longo prazo
```

### Normalização

```
retentionNorm = clamp(retentionScore, 0, 1)
```

Se sem histórico de revisão: `retentionNorm = accuracyNorm × 0.8` (proxy conservador).

## Sinal 4 — Confidence (Confiança)

Combina auto-avaliação pós-exercício e **consistência** do desempenho.

### Auto-avaliação

Após exercícios de evaluation, UI opcional pergunta (1–5):

> "Quão confiante se sentiu?"

```
selfReportNorm = (rating - 1) / 4
```

### Consistência

```
variance = var(last 5 attemptScores)
consistencyNorm = 1.0 - clamp(variance × 2, 0, 1)
```

### Calibração

Penaliza overconfidence:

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

Default se sem self-report: `confidenceNorm = consistencyNorm`.

## Decay Temporal (Esquecimento)

Se o conceito não é praticado, mastery decai suavemente:

```
mastery_decayed = mastery - (decayRate × daysSinceLastPractice × (1 - retentionNorm))
```

| Parâmetro | Default |
|-----------|---------|
| `decayRate` | 0.5 pontos/dia |
| Início do decay | Após 3 dias sem prática |
| Decay máximo por evento | 5 pontos |

Decay aplicado:

1. Ao abrir a app (job diário).
2. Antes de `createPlan()` se `daysSinceLastPractice > 3`.

Decay **não** reduz `accuracyNorm` directamente — apenas o score composto final.

## Actualização Após Exercício — Pipeline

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
    MC->>MC: Compose mastery 0-100
    MC->>ME: persist mastery_record
    MC->>KG: check dependents unlock
    KG-->>LE: ConceptUnlocked[]
    LE->>LE: Emit MasteryUpdated
```

## Histórico e Analytics

Cada actualização gera entrada em `mastery_history`:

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

Retenção: 90 dias no MVP; agregações mensais para analytics.

## Agregações

### Por domínio

```
domainMastery(domain) = média ponderada por importance dos conceitos do domínio
```

### Por meta

```
goalMastery(goal) = média dos conceitos alvo da meta
```

## Diferença vs. Fórmula Simplificada (RF-007)

A Parte 1 documenta fórmula incremental simplificada para comunicação com stakeholders:

```
mastery_new = mastery_old + (weight_correct × 5) - (weight_error × 3) - decay
```

A implementação real usa **score composto** com os quatro sinais. A fórmula simplificada aproxima o comportamento médio para simulações.

## Configuração Avançada (Pós-MVP)

```typescript
interface MasteryWeightsConfig {
  accuracy: number;
  responseTime: number;
  retention: number;
  confidence: number;
  decayRate: number;
  masteredThreshold: number;
}
```

Perfis por domínio (ex: speaking com peso maior em time e confidence).

## Testes Unitários Recomendados

| Caso | Expectativa |
|------|-------------|
| 5 acertos evaluation dif 0.8 | mastery > 70 |
| Acerto lento (>2× baseline) | timeNorm baixo, mastery moderado |
| Revisão SM-2 correcta após 7d | retentionNorm alto |
| Overconfidence 5/5 com 50% acertos | calibrationPenalty aplicado |
| 10 dias sem prática | decay aplicado, max 5 pts/sessão decay |

## Referências

- Unlock com mastery ≥ 70 nos pré-requisitos: **03_Knowledge_Graph**
- Dificuldade derivada de mastery: **05_Adaptive_Difficulty**
- Persistência: Parte 4 **09_Local_Storage_Model**
- API: **10_Learning_API** (`MasterySnapshot`, `MasteryCalculatorPort`)

---

*O Mastery Score é multidimensional — não mede apenas acertos, mas fluência, retenção e calibração da confiança do aluno.*
