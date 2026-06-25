# Estratégia de Revisão — SM-2

## Objetivo

Especificar o sistema de **repetição espaçada** do CogniLearn OS baseado no algoritmo **SM-2** (SuperMemo-2), integrado com Error Memory, Reflection Engine e Planner.

## Contexto Pedagógico

A memória de longo prazo requer revisão ativa em intervalos crescentes. O SM-2 calcula quando cada tópico deve ser revisto com base na qualidade da resposta do aluno.

```
Aprendizagem inicial → Revisão 1d → 3d → 7d → 14d → 30d → ...
                              ↑ qualidade da resposta ajusta intervalo
```

## Algoritmo SM-2

### Parâmetros por item de revisão

```typescript
interface ReviewItem {
  id: string;
  learnerId: string;
  topicId: string;
  topicName: string;

  // SM-2 core
  easeFactor: number;          // EF: default 2.5, min 1.3
  intervalDays: number;        // intervalo atual em dias
  repetitions: number;         // nº de revisões bem-sucedidas consecutivas
  quality: number;             // última qualidade 0–5

  // Scheduling
  dueAt: Date;
  lastReviewAt?: Date;
  nextReviewAt: Date;

  // Metadata
  source: ReviewSource;
  sourceId?: string;           // error memory id, reflection, etc.
  priority: 'high' | 'medium' | 'low';
  status: 'active' | 'suspended' | 'completed';

  createdAt: Date;
  updatedAt: Date;
}

type ReviewSource =
  | 'reflection'
  | 'error_memory'
  | 'manual'
  | 'planner'
  | 'sm2_auto';
```

### Fórmula SM-2

```typescript
function sm2Update(item: ReviewItem, quality: number): ReviewItem {
  // quality: 0-5 (SM-2 scale)
  // 0-2: falha, 3-5: sucesso

  let { easeFactor, intervalDays, repetitions } = item;

  // Atualizar ease factor
  easeFactor = easeFactor + (0.1 - (5 - quality) * (0.08 + (5 - quality) * 0.02));
  easeFactor = Math.max(1.3, easeFactor);

  if (quality < 3) {
    // Falha: reiniciar
    repetitions = 0;
    intervalDays = 1;
  } else {
    // Sucesso
    if (repetitions === 0) {
      intervalDays = 1;
    } else if (repetitions === 1) {
      intervalDays = 6;
    } else {
      intervalDays = Math.round(intervalDays * easeFactor);
    }
    repetitions += 1;
  }

  const nextReviewAt = addDays(new Date(), intervalDays);

  return {
    ...item,
    easeFactor,
    intervalDays,
    repetitions,
    quality,
    lastReviewAt: new Date(),
    nextReviewAt,
    dueAt: nextReviewAt,
    updatedAt: new Date(),
  };
}
```

### Mapeamento score exercício → quality SM-2

| Score exercício | Quality SM-2 | Interpretação |
|-----------------|--------------|---------------|
| 0.0 – 0.2 | 0 – 1 | Resposta completamente errada |
| 0.2 – 0.4 | 2 | Errado mas com algum conhecimento |
| 0.4 – 0.6 | 3 | Correto com dificuldade |
| 0.6 – 0.8 | 4 | Correto com hesitação |
| 0.8 – 1.0 | 5 | Resposta perfeita e rápida |

```typescript
function scoreToQuality(score: number, timeSpentSec: number, hintsUsed: number): number {
  let quality: number;

  if (score >= 0.9 && hintsUsed === 0) quality = 5;
  else if (score >= 0.8) quality = 4;
  else if (score >= 0.6) quality = 3;
  else if (score >= 0.4) quality = 2;
  else quality = score >= 0.2 ? 1 : 0;

  // Penalizar tempo excessivo
  if (timeSpentSec > 120 && quality >= 3) quality -= 1;
  // Penalizar hints
  if (hintsUsed > 0 && quality >= 3) quality = Math.max(3, quality - hintsUsed);

  return clamp(quality, 0, 5);
}
```

## Schema SQLite

```sql
CREATE TABLE reviews (
  id TEXT PRIMARY KEY,
  learner_id TEXT NOT NULL REFERENCES learners(id),
  topic_id TEXT NOT NULL,
  topic_name TEXT NOT NULL,

  ease_factor REAL NOT NULL DEFAULT 2.5,
  interval_days INTEGER NOT NULL DEFAULT 1,
  repetitions INTEGER NOT NULL DEFAULT 0,
  quality INTEGER NOT NULL DEFAULT 0,

  due_at INTEGER NOT NULL,
  last_review_at INTEGER,
  next_review_at INTEGER NOT NULL,

  source TEXT NOT NULL,
  source_id TEXT,
  priority TEXT NOT NULL DEFAULT 'medium' CHECK (priority IN ('high', 'medium', 'low')),
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'suspended', 'completed')),

  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);

CREATE INDEX idx_reviews_due
  ON reviews (learner_id, due_at)
  WHERE status = 'active';

CREATE INDEX idx_reviews_topic
  ON reviews (learner_id, topic_id);

CREATE INDEX idx_reviews_overdue
  ON reviews (learner_id, due_at)
  WHERE status = 'active' AND due_at < unixepoch() * 1000;
```

## Fontes de Itens de Revisão

### 1. Reflection Engine

```typescript
// ReflectionReport.reviewItems → reviews table
for (const item of report.reviewItems) {
  await reviewService.enqueue({
    learnerId: report.learnerId,
    topicId: item.topicId,
    source: 'reflection',
    sourceId: report.sessionId,
    priority: item.priority,
    initialIntervalDays: item.suggestedIntervalDays,
  });
}
```

### 2. Error Memory

Erros unresolved com severity ≥ medium:

```typescript
await reviewService.enqueue({
  learnerId: error.learnerId,
  topicId: error.error.topicId,
  source: 'error_memory',
  sourceId: error.id,
  priority: error.error.severity === 'high' ? 'high' : 'medium',
  initialIntervalDays: 1,  // revisão imediata
});
```

### 3. Planner

Tópicos com mastery decrescente:

```typescript
if (twin.mastery.byTopic[topicId].level < previousLevel - 0.1) {
  await reviewService.enqueue({ source: 'planner', priority: 'medium', initialIntervalDays: 2 });
}
```

### 4. Manual

Utilizador marca tópico para revisão.

## Review Service

```typescript
class ReviewService {
  async enqueue(params: EnqueueReviewParams): Promise<ReviewItem> {
    const existing = await this.repo.findByTopic(params.learnerId, params.topicId);

    if (existing && existing.status === 'active') {
      // Atualizar prioridade se maior
      if (PRIORITY_RANK[params.priority] > PRIORITY_RANK[existing.priority]) {
        return this.repo.update(existing.id, { priority: params.priority });
      }
      return existing;
    }

    const item: ReviewItem = {
      id: uuid(),
      learnerId: params.learnerId,
      topicId: params.topicId,
      topicName: await topicService.getName(params.topicId),
      easeFactor: 2.5,
      intervalDays: params.initialIntervalDays ?? 1,
      repetitions: 0,
      quality: 0,
      dueAt: addDays(new Date(), params.initialIntervalDays ?? 1),
      nextReviewAt: addDays(new Date(), params.initialIntervalDays ?? 1),
      source: params.source,
      sourceId: params.sourceId,
      priority: params.priority ?? 'medium',
      status: 'active',
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    return this.repo.insert(item);
  }

  async getDue(learnerId: string, date: Date = new Date()): Promise<ReviewItem[]> {
    return this.repo.find({
      learnerId,
      status: 'active',
      dueAtLte: date,
      orderBy: [
        { priority: 'desc' },
        { dueAt: 'asc' },
      ],
    });
  }

  async completeReview(
    reviewId: string,
    exerciseResult: ExerciseAttempt
  ): Promise<ReviewItem> {
    const item = await this.repo.get(reviewId);
    const quality = scoreToQuality(
      exerciseResult.score,
      exerciseResult.timeSpentSec,
      exerciseResult.hintsUsed
    );

    const updated = sm2Update(item, quality);
    await this.repo.update(reviewId, updated);

    // Atualizar retention no Twin
    await twinService.updateRetention(item.learnerId, item.topicId, quality);

    // Se quality >= 4, verificar resolução de error memory
    if (quality >= 4) {
      await errorMemoryService.checkResolution(item.learnerId, item.topicId);
    }

    return updated;
  }
}
```

## Integração com Planner

O Planner inclui revisões na sessão:

```typescript
async function buildSessionPlan(learnerId: string): Promise<SessionPlan> {
  const dueReviews = await reviewService.getDue(learnerId);
  const maxReviewsInSession = 3;

  const reviewPhase = dueReviews.slice(0, maxReviewsInSession).map(r => ({
    type: 'practice' as const,
    topicId: r.topicId,
    isReview: true,
    reviewId: r.id,
    priority: r.priority,
  }));

  return {
    phases: [
      ...reviewPhase,
      // ... outras fases
    ],
  };
}
```

### Regras de alocação

| Regra | Descrição |
|-------|-----------|
| R1 | Max 3 reviews por sessão (não sobrecarregar) |
| R2 | Reviews `high` priority sempre incluídas |
| R3 | Reviews overdue têm precedência |
| R4 | Warmup pode incluir 1 review leve |
| R5 | Não agendar review se sessão < 15 min planeada |

## Intervalos Típicos

Com EF = 2.5 e quality sempre ≥ 4:

| Repetição | Intervalo |
|-----------|-----------|
| 1 | 1 dia |
| 2 | 6 dias |
| 3 | 15 dias |
| 4 | 37 dias |
| 5 | 93 dias |
| 6 | 233 dias |

Com quality = 3 (dificuldade), EF desce e intervalos crescem mais devagar.

## Overdue e Recuperação

```typescript
async function handleOverdue(item: ReviewItem): Promise<ReviewItem> {
  const daysOverdue = daysBetween(item.dueAt, new Date());

  if (daysOverdue > 7) {
    // Reset parcial — tópico possivelmente esquecido
    return {
      ...item,
      repetitions: Math.max(0, item.repetitions - 2),
      intervalDays: 1,
      easeFactor: Math.max(1.3, item.easeFactor - 0.2),
      priority: 'high',
    };
  }

  if (daysOverdue > 3) {
    item.priority = 'high';
  }

  return item;
}
```

## Suspensão e Conclusão

| Status | Quando |
|--------|--------|
| `suspended` | Utilizador pausa tópico; goal changed |
| `completed` | repetitions ≥ 6 e quality média ≥ 4 (domínio estável) |
| `active` | Default |

```typescript
function shouldComplete(item: ReviewItem, history: ReviewHistory[]): boolean {
  if (item.repetitions < 6) return false;
  const recentQualities = history.slice(-6).map(h => h.quality);
  return mean(recentQualities) >= 4;
}
```

## Fluxo Completo

```mermaid
sequenceDiagram
    participant RE as Reflection
    participant RS as ReviewService
    participant PL as Planner
    participant EX as Examiner
    participant TW as Digital Twin

    RE->>RS: enqueue(reviewItems)
    RS->>RS: SM-2 schedule

    Note over RS: due_at chega

    PL->>RS: getDue()
    RS-->>PL: ReviewItem[]
    PL->>PL: inclui na sessão

    EX->>EX: gera exercício de revisão
    EX->>RS: completeReview(score)
    RS->>RS: sm2Update(quality)
    RS->>TW: update retention
```

## Métricas

| Métrica | Alvo |
|---------|------|
| `review_compliance` | > 80% feitas no prazo |
| `average_ease_factor` | 2.3–2.8 |
| `overdue_rate` | < 15% |
| `retention_after_30d` | > 70% para tópicos com repetitions ≥ 3 |
| `reviews_per_session` | 1–3 |

## Configuração

```typescript
const REVIEW_CONFIG = {
  defaultEaseFactor: 2.5,
  minEaseFactor: 1.3,
  maxReviewsPerSession: 3,
  overdueHighPriorityDays: 3,
  overdueResetDays: 7,
  completionMinRepetitions: 6,
  completionMinAvgQuality: 4,
};
```

## Testes

| Caso | Assert |
|------|--------|
| `first_review_interval_1d` | repetitions=0 → interval=1 |
| `success_progression` | 1d → 6d → ~15d |
| `failure_resets` | quality<3 → repetitions=0 |
| `score_to_quality_mapping` | score 0.9 → quality 5 |
| `overdue_escalates_priority` | priority=high após 3 dias |
| `planner_includes_due` | review phase presente |
| `completion_after_6_reps` | status=completed |

## Próximo Documento

[09_Local_Storage_Model.md](./09_Local_Storage_Model.md) — modelo de armazenamento SQLite.
