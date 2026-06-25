# Memória Episódica

## Objetivo

Especificar o tipo **episodic** do Memory Engine: memórias de eventos temporais ligados a sessões de estudo, conquistas e marcos do aluno.

## Definição

Memória episódica regista **o que aconteceu, quando e em que contexto** — narrativas compactas de experiências de aprendizagem. Diferente da semântica (factos atemporais), episódios têm âncora temporal e sessionId.

### Exemplos

| Episódio | Importance |
|----------|------------|
| "Completou sessão de álgebra em 45min com 80% de acertos" | 0.6 |
| "Primeira vez que resolveu equação quadrática sem hints" | 0.85 |
| "Abandonou sessão após 8 minutos na lição de física" | 0.7 |
| "Streak de 7 dias consecutivos atingido" | 0.9 |
| "Retornou após 14 dias de ausência" | 0.75 |

## Schema TypeScript

```typescript
interface EpisodicMemory extends MemoryRecordBase {
  type: 'episodic';

  /** Campos específicos episódicos */
  episode: {
    sessionId?: string;
    phase?: 'warmup' | 'lesson' | 'practice' | 'evaluation' | 'full_session';
    eventType: EpisodicEventType;
    occurredAt: Date;
    durationMin?: number;
    score?: number;              // 0.0–1.0 se aplicável
    emotionalTone?: 'positive' | 'neutral' | 'negative' | 'mixed';
    participants?: string[];     // agentes envolvidos
  };

  metadata: EpisodicMetadata;
}

type EpisodicEventType =
  | 'session_completed'
  | 'session_aborted'
  | 'breakthrough'
  | 'struggle'
  | 'streak_milestone'
  | 'comeback'
  | 'goal_progress'
  | 'review_completed'
  | 'achievement_unlocked'
  | 'custom';

interface EpisodicMetadata {
  streakDay?: number;
  goalId?: string;
  achievementId?: string;
  engagementScore?: number;
  exerciseCount?: number;
  correctRate?: number;
  [key: string]: unknown;
}
```

## Schema SQLite

```sql
-- Tabela base memories (ver doc 09)
-- Campos episódicos em metadata JSON + colunas indexadas

CREATE TABLE memories (
  id TEXT PRIMARY KEY,
  learner_id TEXT NOT NULL REFERENCES learners(id),
  type TEXT NOT NULL CHECK (type IN ('episodic', 'semantic', 'procedural', 'error')),
  content TEXT NOT NULL,
  topic_ids TEXT NOT NULL DEFAULT '[]',  -- JSON array
  importance REAL NOT NULL DEFAULT 0.5 CHECK (importance >= 0 AND importance <= 1),
  confidence REAL NOT NULL DEFAULT 0.8 CHECK (confidence >= 0 AND confidence <= 1),
  embedding BLOB,
  source TEXT NOT NULL,
  source_id TEXT,
  decay_rate REAL NOT NULL DEFAULT 0.05,
  access_count INTEGER NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'archived', 'merged')),
  metadata TEXT NOT NULL DEFAULT '{}',   -- JSON
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,
  last_accessed_at INTEGER NOT NULL
);

-- Índices para episódios
CREATE INDEX idx_memories_episodic_session
  ON memories (learner_id, type, source_id)
  WHERE type = 'episodic';

CREATE INDEX idx_memories_episodic_date
  ON memories (learner_id, type, created_at DESC)
  WHERE type = 'episodic';
```

### metadata JSON para episódicos

```json
{
  "episode": {
    "sessionId": "uuid",
    "phase": "full_session",
    "eventType": "session_completed",
    "occurredAt": "2026-06-25T14:30:00Z",
    "durationMin": 45,
    "score": 0.8,
    "emotionalTone": "positive",
    "participants": ["teacher", "examiner", "reflection"]
  },
  "engagementScore": 0.85,
  "exerciseCount": 8,
  "correctRate": 0.75
}
```

## Criação de Episódios

### Fontes automáticas

| Trigger | eventType | Campos preenchidos |
|---------|-----------|-------------------|
| `session.completed` | `session_completed` | sessionId, duration, score |
| `session.aborted` | `session_aborted` | sessionId, duration |
| Reflection breakthrough | `breakthrough` | topicIds, score |
| Reflection struggle | `struggle` | topicIds |
| Streak service | `streak_milestone` | streakDay |
| Absence > 7 days + return | `comeback` | daysAbsent |
| Goal progress ≥ 10% | `goal_progress` | goalId |
| Review SM-2 completed | `review_completed` | topicId, score |

### Criação via Memory Agent

```typescript
// Output do Memory Agent → EpisodicMemory
{
  "type": "episodic",
  "content": "Student completed algebra session with strong performance on linear equations",
  "topicIds": ["math-linear-equations"],
  "importance": 0.6,
  "confidence": 0.85,
  "metadata": {
    "episode": {
      "eventType": "session_completed",
      "occurredAt": "2026-06-25T14:30:00Z",
      "score": 0.8,
      "emotionalTone": "positive"
    }
  }
}
```

## Importance e Confidence

### Cálculo de importance

```typescript
function computeEpisodicImportance(event: EpisodicEventType, context: EpisodicContext): number {
  const base: Record<EpisodicEventType, number> = {
    session_completed: 0.5,
    session_aborted: 0.6,
    breakthrough: 0.85,
    struggle: 0.7,
    streak_milestone: 0.9,
    comeback: 0.75,
    goal_progress: 0.7,
    review_completed: 0.55,
    achievement_unlocked: 0.8,
    custom: 0.5,
  };

  let score = base[event];

  if (context.score !== undefined && context.score >= 0.9) score += 0.1;
  if (context.engagementScore !== undefined && context.engagementScore < 0.3) score += 0.15;
  if (context.isFirstOccurrence) score += 0.1;

  return Math.min(1.0, score);
}
```

### Confidence

- Automático (session events): 0.9–0.95
- Memory Agent extraction: valor do LLM, clamped 0.5–0.95
- User-reported: 0.7

## Decay e Retenção

| Parâmetro | Valor default |
|-----------|---------------|
| decayRate | 0.05 / dia |
| Half-life | ~14 dias |
| Min importance antes de archive | 0.1 |

Episódios de alta importance (`streak_milestone`, `breakthrough`) têm decayRate reduzido (0.02).

### Boost por acesso

```typescript
function onEpisodicAccess(memory: EpisodicMemory): void {
  memory.accessCount += 1;
  memory.lastAccessedAt = new Date();
  memory.importance = Math.min(1.0, memory.importance + 0.02);
}
```

## Consultas

### Por sessão

```typescript
async function getEpisodesBySession(
  learnerId: string,
  sessionId: string
): Promise<EpisodicMemory[]> {
  return memoryRepo.find({
    learnerId,
    type: 'episodic',
    sourceId: sessionId,
    status: 'active',
  });
}
```

### Timeline recente

```typescript
async function getRecentEpisodes(
  learnerId: string,
  limit: number = 20
): Promise<EpisodicMemory[]> {
  return memoryRepo.find({
    learnerId,
    type: 'episodic',
    status: 'active',
    orderBy: { createdAt: 'desc' },
    limit,
  });
}
```

### Para Motivation Agent

```typescript
async function getCelebrationEpisodes(
  learnerId: string,
  since: Date
): Promise<EpisodicMemory[]> {
  return memoryRepo.find({
    learnerId,
    type: 'episodic',
    status: 'active',
    metadataFilter: {
      'episode.eventType': ['breakthrough', 'streak_milestone', 'achievement_unlocked'],
      'episode.occurredAt': { gte: since },
    },
  });
}
```

## Consolidação

### Deduplicação

Dois episódios são duplicados se:
- Mesmo `sessionId` + `eventType`
- Cosine similarity do content > 0.95

Ação: manter o de maior confidence; arquivar o outro.

### Merge

Episódios da mesma sessão podem ser fundidos em narrativa única:

```
Antes: "Completed warmup" + "Completed lesson" + "Scored 80%"
Depois: "Sessão completa: warmup, lição e avaliação com 80% acertos"
```

Importance: `max` dos fundidos. Apenas em batch noturno.

## Uso em Prompts

Formato para injeção no contexto do Teacher/Planner:

```
RECENT EPISODES:
- [2026-06-25] Completed algebra session (80% score, 45min)
- [2026-06-24] Breakthrough: solved quadratic without hints
- [2026-06-20] Struggled with fractions (aborted session)
```

Máximo 5 episódios no contexto; selecionados por recency × importance.

## Relação com Digital Twin

Episódios alimentam:
- `engagementHistory.recentSessions`
- `motivation` (streaks, comebacks)
- `sessions.last`, `sessions.averageScore`

Ver [06_Digital_Twin.md](./06_Digital_Twin.md).

## Validação

```typescript
import { z } from 'zod';

const EpisodicMemorySchema = z.object({
  type: z.literal('episodic'),
  content: z.string().min(10).max(2000),
  topicIds: z.array(z.string()).min(0).max(10),
  importance: z.number().min(0).max(1),
  confidence: z.number().min(0).max(1),
  episode: z.object({
    eventType: z.enum([
      'session_completed', 'session_aborted', 'breakthrough', 'struggle',
      'streak_milestone', 'comeback', 'goal_progress', 'review_completed',
      'achievement_unlocked', 'custom',
    ]),
    occurredAt: z.coerce.date(),
    sessionId: z.string().uuid().optional(),
    score: z.number().min(0).max(1).optional(),
  }),
});
```

## Testes

| Caso | Assert |
|------|--------|
| `session_complete_creates_episode` | 1 episódio com eventType correto |
| `duplicate_session_ignored` | Segunda escrita deduplicada |
| `breakthrough_high_importance` | importance ≥ 0.85 |
| `decay_after_14_days` | importance reduzida ~50% |
| `motivation_query` | Retorna streak milestones |

## Próximo Documento

[03_Semantic_Memory.md](./03_Semantic_Memory.md) — factos e conceitos.
