# Memória Procedimental

## Objetivo

Especificar o tipo **procedural** do Memory Engine: hábitos de estudo, estratégias de aprendizagem preferidas e padrões comportamentais do aluno.

## Definição

Memória procedimental regista **como o aluno aprende melhor** — não factos sobre o mundo, mas procedimentos e preferências metacognitivas. Alimenta o Planner e o Teacher na escolha de estilo pedagógico.

### Exemplos

| Procedimento | Categoria |
|--------------|-----------|
| "Aprende melhor com diagramas e mapas visuais" | learning_style |
| "Prefere sessões curtas (20–30 min) com pausas" | session_preference |
| "Responde bem ao método socrático em matemática" | teaching_response |
| "Usa hints rapidamente quando frustrado" | help_seeking |
| "Estuda mais produtivamente de manhã" | schedule_preference |
| "Revisa melhor com flashcards do que com re-leitura" | review_strategy |

## Schema TypeScript

```typescript
interface ProceduralMemory extends MemoryRecordBase {
  type: 'procedural';

  procedural: {
    category: ProceduralCategory;
    strength: number;            // 0.0–1.0 quão estabelecido é o padrão
    evidenceCount: number;       // observações que suportam
    firstObservedAt: Date;
    lastObservedAt: Date;
    context?: string;            // "em matemática", "sessões longas"
    actionable: boolean;         // Planner pode agir diretamente
    suggestedActions?: string[];
  };

  metadata: ProceduralMetadata;
}

type ProceduralCategory =
  | 'learning_style'        // visual, auditory, kinesthetic, reading
  | 'teaching_response'     // resposta a estilos pedagógicos
  | 'session_preference'    // duração, horário, frequência
  | 'help_seeking'          // uso de hints, pedidos de ajuda
  | 'review_strategy'       // como prefere rever
  | 'pacing'                // ritmo de estudo
  | 'motivation_trigger'    // o que motiva (streaks, badges, progress)
  | 'attention_pattern'     // foco, distração
  | 'custom';

interface ProceduralMetadata {
  observationSessions?: string[];
  correlatedTopics?: string[];
  confidenceTrend?: 'increasing' | 'stable' | 'decreasing';
  [key: string]: unknown;
}
```

## Schema SQLite

Tabela `memories` com `type = 'procedural'`.

### metadata JSON

```json
{
  "procedural": {
    "category": "teaching_response",
    "strength": 0.75,
    "evidenceCount": 4,
    "firstObservedAt": "2026-06-10T09:00:00Z",
    "lastObservedAt": "2026-06-25T14:30:00Z",
    "context": "mathematics",
    "actionable": true,
    "suggestedActions": ["Use Socratic questioning for algebra topics"]
  },
  "observationSessions": ["session-uuid-1", "session-uuid-2"]
}
```

### Índices

```sql
CREATE INDEX idx_memories_procedural_category
  ON memories (learner_id, type, json_extract(metadata, '$.procedural.category'))
  WHERE type = 'procedural';

CREATE INDEX idx_memories_procedural_strength
  ON memories (learner_id, type, json_extract(metadata, '$.procedural.strength') DESC)
  WHERE type = 'procedural';
```

## Criação

### Fontes

| Fonte | category típica |
|-------|-----------------|
| Onboarding questionnaire | learning_style, session_preference |
| Reflection effectiveTeachingStyle | teaching_response |
| Analytics patterns | pacing, attention_pattern |
| Memory Agent | any |
| User settings change | session_preference, review_strategy |

### Inferência automática

```typescript
function inferProceduralFromSession(session: SessionData): ProceduralMemory[] {
  const inferred: ProceduralMemory[] = [];

  // Hint usage pattern
  const hintRate = session.totalHints / session.totalExercises;
  if (hintRate > 0.5 && session.averageScore < 0.6) {
    inferred.push({
      type: 'procedural',
      content: 'Tends to use hints frequently when struggling, with limited score improvement',
      topicIds: session.topicIds,
      importance: 0.65,
      confidence: 0.7,
      procedural: {
        category: 'help_seeking',
        strength: 0.6,
        evidenceCount: 1,
        firstObservedAt: new Date(),
        lastObservedAt: new Date(),
        actionable: true,
        suggestedActions: ['Offer scaffolded explanations before hints'],
      },
      // ...base fields
    });
  }

  // Session duration preference
  if (session.durationMin < 25 && session.engagementScore > 0.8) {
    inferred.push({
      type: 'procedural',
      content: 'High engagement in sessions under 25 minutes',
      procedural: {
        category: 'session_preference',
        strength: 0.7,
        evidenceCount: 1,
        context: 'short sessions',
        actionable: true,
        suggestedActions: ['Plan sessions of 20-30 minutes'],
      },
      // ...
    });
  }

  return inferred;
}
```

## Strength e Evidence

### Atualização bayesiana simplificada

```typescript
function reinforceProcedural(
  memory: ProceduralMemory,
  observationSupports: boolean
): ProceduralMemory {
  memory.procedural.evidenceCount += 1;
  memory.procedural.lastObservedAt = new Date();

  const delta = observationSupports ? 0.1 : -0.15;
  memory.procedural.strength = Math.max(0, Math.min(1, memory.procedural.strength + delta));

  if (memory.procedural.evidenceCount >= 3 && memory.procedural.strength >= 0.7) {
    memory.confidence = Math.min(0.95, memory.confidence + 0.1);
    memory.importance = Math.min(0.9, memory.importance + 0.05);
  }

  return memory;
}
```

### Thresholds

| strength | Interpretação |
|----------|---------------|
| < 0.3 | Hipótese fraca; não usar no Planner |
| 0.3–0.6 | Tendência emergente |
| 0.6–0.8 | Padrão estabelecido |
| > 0.8 | Forte preferência confirmada |

## Decay

| Parâmetro | Valor |
|-----------|-------|
| decayRate default | 0.008 / dia |
| Half-life | ~87 dias |
| learning_style (onboarding) | decayRate × 0.3 (estável) |
| evidenceCount ≥ 5 | decayRate × 0.5 |

Procedimentos com `strength` que cai abaixo de 0.2 são arquivados.

## Consolidação

### Merge por categoria + contexto

Dois procedimentos merge se:
- Mesma `category`
- Mesmo `context` (ou ambos null)
- Content similarity > 0.85

```typescript
function mergeProcedural(a: ProceduralMemory, b: ProceduralMemory): ProceduralMemory {
  return {
    ...a,
    content: combineProceduralContent(a, b),
    procedural: {
      ...a.procedural,
      strength: (a.procedural.strength * a.procedural.evidenceCount +
                 b.procedural.strength * b.procedural.evidenceCount) /
                (a.procedural.evidenceCount + b.procedural.evidenceCount),
      evidenceCount: a.procedural.evidenceCount + b.procedural.evidenceCount,
      lastObservedAt: new Date(Math.max(
        a.procedural.lastObservedAt.getTime(),
        b.procedural.lastObservedAt.getTime()
      )),
      suggestedActions: [
        ...new Set([...(a.procedural.suggestedActions ?? []), ...(b.procedural.suggestedActions ?? [])]),
      ],
    },
  };
}
```

### Conflito

"Prefere sessões curtas" vs "Engaja bem em sessões de 60min":
- Manter ambos com contextos diferentes
- Se mesmo context: reduzir strength do menos suportado por evidence

## Consultas

### Para Planner

```typescript
async function getActionableProcedures(
  learnerId: string,
  minStrength: number = 0.6
): Promise<ProceduralMemory[]> {
  return memoryRepo.find({
    learnerId,
    type: 'procedural',
    status: 'active',
    metadataFilter: {
      'procedural.actionable': true,
      'procedural.strength': { gte: minStrength },
    },
    orderBy: { importance: 'desc' },
  });
}
```

### Por categoria

```typescript
async function getLearningStyle(learnerId: string): Promise<ProceduralMemory | null> {
  const results = await memoryRepo.find({
    learnerId,
    type: 'procedural',
    metadataFilter: { 'procedural.category': 'learning_style' },
    orderBy: { 'procedural.strength': 'desc' },
    limit: 1,
  });
  return results[0] ?? null;
}
```

## Uso em Prompts

### Planner

```
STUDY PREFERENCES (procedural):
- [0.82] Prefers 20-30 min sessions (evidence: 5 sessions)
- [0.75] Responds well to Socratic method in math
- [0.68] Reviews better with practice than re-reading
ACTION: Plan 25min session with Socratic algebra lesson
```

### Teacher

```
LEARNING STYLE: visual (strength 0.8)
Use diagrams and visual examples when explaining photosynthesis.
```

## Relação com Digital Twin

Alimenta diretamente:
- `preferences.learningStyle`
- `preferences.sessionDurationMin`
- `preferences.teachingStyle`
- `preferences.reviewModality`
- `cognitiveProfile.helpSeekingTendency`

Ver [06_Digital_Twin.md](./06_Digital_Twin.md).

## Relação com Onboarding

Questionário inicial cria procedimentos com:
- `strength: 0.5` (self-reported, não observado)
- `evidenceCount: 1`
- `confidence: 0.6`
- Reforçados ou contraditos por sessões subsequentes

## Validação

```typescript
const ProceduralMemorySchema = z.object({
  type: z.literal('procedural'),
  content: z.string().min(10).max(2000),
  topicIds: z.array(z.string()).max(10),
  importance: z.number().min(0).max(1),
  confidence: z.number().min(0).max(1),
  procedural: z.object({
    category: z.enum([
      'learning_style', 'teaching_response', 'session_preference',
      'help_seeking', 'review_strategy', 'pacing',
      'motivation_trigger', 'attention_pattern', 'custom',
    ]),
    strength: z.number().min(0).max(1),
    evidenceCount: z.number().int().min(1),
    actionable: z.boolean(),
    context: z.string().optional(),
  }),
});
```

## Testes

| Caso | Assert |
|------|--------|
| `onboarding_creates_learning_style` | category=learning_style |
| `reinforce_increases_strength` | +0.1 após observação positiva |
| `merge_same_category` | evidenceCount somado |
| `low_strength_excluded_from_planner` | strength<0.3 não retornado |
| `conflicting_procedures_coexist` | contextos diferentes preservados |

## Próximo Documento

[05_Error_Memory.md](./05_Error_Memory.md) — erros e misconceptions.
