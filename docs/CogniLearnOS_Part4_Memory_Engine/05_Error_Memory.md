# Memória de Erros

## Objetivo

Especificar o tipo **error** do Memory Engine: registo de erros, misconceptions e padrões de falha que orientam revisão, dificuldade adaptativa e personalização do Examiner.

## Definição

Memória de erro captura **o que o aluno faz incorretamente de forma repetida ou significativa** — não um único lapso, mas misconceptions estáveis que requerem intervenção pedagógica.

### Exemplos

| Erro | Severity |
|------|----------|
| "Confunde mitose com meiose — descreve divisão reducionada como mitose" | high |
| "Esquece de inverter o sinal ao transpor termos em equações" | medium |
| "Acredita que plantas não respiram" | high |
| "Erro de sinal em multiplicação de negativos (ocasional)" | low |
| "Aplica fórmula de área do retângulo a círculos" | medium |

## Schema TypeScript

```typescript
interface ErrorMemory extends MemoryRecordBase {
  type: 'error';

  error: {
    misconception: string;       // descrição normalizada do erro
    topicId: string;
    conceptId?: string;
    severity: ErrorSeverity;
    frequency: number;           // ocorrências registadas
    firstOccurredAt: Date;
    lastOccurredAt: Date;
    isRecurring: boolean;        // frequency >= 2 em sessões distintas
    resolved: boolean;           // não observado em N sessões + score ok
    resolvedAt?: Date;
    evidence: ErrorEvidence[];
    suggestedRemediation: string[];
    relatedErrorIds: string[];   // erros correlacionados
  };

  metadata: ErrorMetadata;
}

type ErrorSeverity = 'low' | 'medium' | 'high' | 'critical';

interface ErrorEvidence {
  sessionId: string;
  exerciseId?: string;
  userAnswer: string;
  correctAnswer: string;
  timestamp: Date;
  context?: string;              // trecho da pergunta
}

interface ErrorMetadata {
  examinerFeedback?: string;
  reflectionNote?: string;
  autoResolved?: boolean;
  sm2ReviewId?: string;
  [key: string]: unknown;
}
```

## Schema SQLite

Tabela `memories` com `type = 'error'`.

### metadata JSON

```json
{
  "error": {
    "misconception": "Confuses mitosis with meiosis",
    "topicId": "bio-cell-division",
    "conceptId": "bio-mitosis-meiosis",
    "severity": "high",
    "frequency": 3,
    "firstOccurredAt": "2026-06-10T10:00:00Z",
    "lastOccurredAt": "2026-06-25T14:30:00Z",
    "isRecurring": true,
    "resolved": false,
    "evidence": [
      {
        "sessionId": "uuid",
        "exerciseId": "ex-1",
        "userAnswer": "Mitosis produces haploid cells",
        "correctAnswer": "Meiosis produces haploid cells",
        "timestamp": "2026-06-25T14:30:00Z"
      }
    ],
    "suggestedRemediation": [
      "Compare mitosis vs meiosis side-by-side diagram",
      "Practice identifying stages of each process"
    ],
    "relatedErrorIds": []
  }
}
```

### Índices

```sql
CREATE INDEX idx_memories_error_topic
  ON memories (learner_id, type, json_extract(metadata, '$.error.topicId'))
  WHERE type = 'error';

CREATE INDEX idx_memories_error_unresolved
  ON memories (learner_id, type, json_extract(metadata, '$.error.resolved'))
  WHERE type = 'error' AND json_extract(metadata, '$.error.resolved') = 0;

CREATE INDEX idx_memories_error_severity
  ON memories (learner_id, type, json_extract(metadata, '$.error.severity'))
  WHERE type = 'error';
```

## Criação

### Fontes

| Fonte | Condição |
|-------|----------|
| Examiner evaluation | score < 0.5 e misconception identificada |
| Reflection Engine | `misconceptions[]` no report |
| Memory Agent | type: error no extraction |
| Error consolidation | merge de erros similares |

### Fluxo Examiner → Error Memory

```typescript
async function recordExerciseError(
  evaluation: EvaluationResult,
  sessionId: string
): Promise<ErrorMemory | null> {
  if (evaluation.isCorrect || evaluation.score >= 0.5) return null;
  if (!evaluation.misconception) return null;

  const existing = await findSimilarError(
    evaluation.learnerId,
    evaluation.misconception,
    evaluation.topicId
  );

  if (existing) {
    return incrementErrorFrequency(existing, {
      sessionId,
      exerciseId: evaluation.exerciseId,
      userAnswer: evaluation.userAnswer,
      correctAnswer: evaluation.correctAnswer,
      timestamp: new Date(),
    });
  }

  return createErrorMemory({
    learnerId: evaluation.learnerId,
    misconception: evaluation.misconception,
    topicId: evaluation.topicId,
    severity: classifySeverity(evaluation),
    evidence: [{ sessionId, ... }],
  });
}
```

### Classificação de severity

```typescript
function classifySeverity(evaluation: EvaluationResult): ErrorSeverity {
  if (evaluation.score === 0 && evaluation.hintsUsed === 0) return 'high';
  if (evaluation.misconception?.includes('fundamental')) return 'critical';
  if (evaluation.hintsUsed >= 2) return 'low';  // struggled but tried
  return 'medium';
}
```

## Frequency e Recurring

```typescript
function incrementErrorFrequency(
  memory: ErrorMemory,
  evidence: ErrorEvidence
): ErrorMemory {
  memory.error.frequency += 1;
  memory.error.lastOccurredAt = new Date();
  memory.error.evidence.push(evidence);

  // Manter max 10 evidências (mais recentes)
  if (memory.error.evidence.length > 10) {
    memory.error.evidence = memory.error.evidence.slice(-10);
  }

  const uniqueSessions = new Set(memory.error.evidence.map(e => e.sessionId));
  memory.error.isRecurring = uniqueSessions.size >= 2;

  if (memory.error.isRecurring) {
    memory.importance = Math.min(1.0, memory.importance + 0.1);
    memory.error.severity = escalateSeverity(memory.error.severity);
  }

  memory.error.resolved = false;
  return memory;
}

function escalateSeverity(current: ErrorSeverity): ErrorSeverity {
  const order: ErrorSeverity[] = ['low', 'medium', 'high', 'critical'];
  const idx = order.indexOf(current);
  return order[Math.min(idx + 1, order.length - 1)];
}
```

## Resolução

Erro marcado `resolved: true` quando:

```typescript
function checkErrorResolution(
  memory: ErrorMemory,
  recentSessions: SessionData[]
): ErrorMemory {
  const sessionsSinceError = recentSessions.filter(
    s => s.startedAt > memory.error.lastOccurredAt
  );

  const topicExercises = sessionsSinceError.flatMap(s =>
    s.exercises.filter(e => e.topicId === memory.error.topicId)
  );

  if (topicExercises.length >= 3) {
    const avgScore = mean(topicExercises.map(e => e.score));
    if (avgScore >= 0.8) {
      memory.error.resolved = true;
      memory.error.resolvedAt = new Date();
      memory.importance *= 0.5;  // reduzir mas não arquivar imediatamente
      memory.metadata.autoResolved = true;
    }
  }

  return memory;
}
```

## Integração SM-2

Erros não resolvidos com `severity >= medium` geram entrada na fila de revisão:

```typescript
async function enqueueErrorForReview(error: ErrorMemory): Promise<void> {
  if (error.error.resolved) return;
  if (error.error.severity === 'low' && !error.error.isRecurring) return;

  await reviewService.enqueue({
    learnerId: error.learnerId,
    topicId: error.error.topicId,
    source: 'error_memory',
    sourceId: error.id,
    priority: error.error.severity === 'critical' ? 'high' : 'medium',
    initialIntervalDays: error.error.severity === 'high' ? 1 : 3,
  });
}
```

Ver [08_Review_Strategy.md](./08_Review_Strategy.md).

## Decay

| Parâmetro | Valor |
|-----------|-------|
| decayRate (unresolved) | 0.03 / dia |
| decayRate (resolved) | 0.08 / dia (arquiva mais rápido) |
| Half-life unresolved | ~23 dias |

Erros `critical` nunca decaem abaixo de importance 0.5 enquanto unresolved.

## Consolidação

### Merge de erros similares

```typescript
function areErrorsSimilar(a: ErrorMemory, b: ErrorMemory): boolean {
  if (a.error.topicId !== b.error.topicId) return false;
  if (a.error.conceptId && b.error.conceptId && a.error.conceptId === b.error.conceptId) return true;
  return cosineSimilarity(embed(a.error.misconception), embed(b.error.misconception)) > 0.88;
}

function mergeErrors(a: ErrorMemory, b: ErrorMemory): ErrorMemory {
  return {
    ...a,
    content: a.error.misconception,  // prefer normalized misconception
    importance: Math.max(a.importance, b.importance),
    error: {
      ...a.error,
      frequency: a.error.frequency + b.error.frequency,
      severity: maxSeverity(a.error.severity, b.error.severity),
      evidence: [...a.error.evidence, ...b.error.evidence].slice(-10),
      isRecurring: true,
      suggestedRemediation: [
        ...new Set([...a.error.suggestedRemediation, ...b.error.suggestedRemediation]),
      ],
      relatedErrorIds: [...a.error.relatedErrorIds, b.id],
    },
  };
}
```

## Consultas

### Para Examiner

```typescript
async function getErrorsForTopic(
  learnerId: string,
  topicId: string,
  unresolvedOnly: boolean = true
): Promise<ErrorMemory[]> {
  return memoryRepo.find({
    learnerId,
    type: 'error',
    metadataFilter: {
      'error.topicId': topicId,
      ...(unresolvedOnly ? { 'error.resolved': false } : {}),
    },
    orderBy: { 'error.frequency': 'desc' },
  });
}
```

Examiner usa erros para:
- Gerar distractors plausíveis em MCQ
- Evitar repetir exatamente a mesma pergunta
- Calibrar dificuldade (erros frequentes → mais prática)

### Para Planner

```typescript
async function getPriorityErrorTopics(learnerId: string): Promise<string[]> {
  const errors = await memoryRepo.find({
    learnerId,
    type: 'error',
    metadataFilter: { 'error.resolved': false },
    orderBy: { importance: 'desc' },
    limit: 10,
  });
  return [...new Set(errors.map(e => e.error.topicId))];
}
```

## Uso em Prompts

```
COMMON ERRORS (unresolved):
- [HIGH ×3] Confuses mitosis with meiosis (bio-cell-division)
- [MED ×2] Sign error when transposing terms (math-equations)
REMEDIATION: Address mitosis/meiosis before advancing to genetics
```

## Relação com Digital Twin

Alimenta:
- `mastery.weakTopics`
- `confidence.byTopic` (reduz em tópicos com erros high)
- `errorProfile.activeCount`
- `errorProfile.topMisconceptions`

## Validação

```typescript
const ErrorMemorySchema = z.object({
  type: z.literal('error'),
  content: z.string().min(10).max(2000),
  topicIds: z.array(z.string()).min(1).max(5),
  importance: z.number().min(0).max(1),
  confidence: z.number().min(0).max(1),
  error: z.object({
    misconception: z.string().min(5).max(500),
    topicId: z.string(),
    severity: z.enum(['low', 'medium', 'high', 'critical']),
    frequency: z.number().int().min(1),
    isRecurring: z.boolean(),
    resolved: z.boolean(),
    evidence: z.array(z.object({
      sessionId: z.string().uuid(),
      userAnswer: z.string(),
      correctAnswer: z.string(),
      timestamp: z.coerce.date(),
    })).min(1),
    suggestedRemediation: z.array(z.string()).default([]),
  }),
});
```

## Testes

| Caso | Assert |
|------|--------|
| `wrong_answer_creates_error` | frequency=1, resolved=false |
| `same_misconception_increments` | frequency=2, isRecurring=true |
| `resolution_after_3_good_scores` | resolved=true |
| `high_severity_enqueues_review` | review item criado |
| `merge_similar_errors` | frequency somada |

## Próximo Documento

[06_Digital_Twin.md](./06_Digital_Twin.md) — modelo completo do Digital Twin.
