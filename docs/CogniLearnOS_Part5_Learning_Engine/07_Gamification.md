# Gamification

## Objetivo

Especificar o subsistema de **gamificação local** do CogniLearn OS: streaks, XP, badges e regras de atribuição. Todos os dados permanecem **no dispositivo** — sem leaderboards cloud, sincronização social ou compras no MVP.

## Princípios

| Princípio | Descrição |
|-----------|-----------|
| **Motivação intrínseca primeiro** | Gamificação reforça hábito, não substitui pedagogia |
| **Local-only** | SQLite no dispositivo; zero endpoints de gamificação |
| **Transparente** | Regras de XP visíveis nas definições |
| **Não punitivo** | Streak pausa com freeze; sem perda de progresso curricular |
| **Privacidade** | Badges e streaks não saem do telemóvel |

## Arquitectura

```
┌─────────────────────────────────────────┐
│  GamificationService (learning-engine)   │
│  ├── StreakTracker                       │
│  ├── XPCalculator                        │
│  └── BadgeEngine                         │
└─────────────────┬───────────────────────┘
                  │
                  ▼
┌─────────────────────────────────────────┐
│  SQLite: gamification_profile            │
│           gamification_events            │
│           badges_earned                  │
└─────────────────────────────────────────┘
```

Eventos consumidos de `SessionCompleted`, `ExerciseSubmitted`, `GoalProgressUpdated`.

## Streaks (Sequências)

### Definição

**Streak** = número de dias consecutivos com pelo menos uma sessão completada (`SessionCompleted` com `durationMin >= 5`).

### Regras

| Regra | Valor |
|-------|-------|
| Mínimo para contar dia | 5 min de estudo |
| Timezone | Locale do dispositivo |
| Reset | Meia-noite local sem sessão qualificada |
| Streak freeze | 1/semana automático se notificação activa |
| Streak repair | Não disponível no MVP |

### Estados

```typescript
interface StreakState {
  currentStreak: number;
  longestStreak: number;
  lastQualifiedDate: string;     // ISO date YYYY-MM-DD
  freezesRemaining: number;      // Reset semanal a 1
  freezeUsedThisWeek: boolean;
}
```

### Lógica de Actualização

```mermaid
flowchart TD
    A[SessionCompleted] --> B{duration >= 5min?}
    B -->|Não| Z[No streak change]
    B -->|Sim| C{lastQualifiedDate}
    C -->|Hoje| Z
    C -->|Ontem| D[currentStreak++]
    C -->|>1 dia gap| E{freeze available?}
    E -->|Sim| F[Use freeze, maintain streak]
    E -->|Não| G[Reset streak to 1]
    D --> H[Update longestStreak]
    F --> H
    G --> H
```

### Milestones de Streak

| Dias | XP bónus | Badge |
|------|----------|-------|
| 3 | +25 | `streak_3` |
| 7 | +50 | `streak_7` |
| 14 | +100 | `streak_14` |
| 30 | +250 | `streak_30` |
| 100 | +1000 | `streak_100` |

## XP (Experience Points)

### Filosofia

XP mede **esforço de estudo qualificado**, não apenas acertos. Incentiva completar sessões e tentar exercícios difíceis.

### Tabela de Atribuição

| Evento | XP base | Modificadores |
|--------|---------|---------------|
| Sessão completada | 50 | +10 por 15 min adicionais |
| Exercício correcto (Practice) | 10 | × difficulty |
| Exercício correcto (Evaluation) | 20 | × difficulty |
| Exercício parcial | 5 | × partialCredit × difficulty |
| Conceito novo iniciado | 15 | Uma vez por conceito |
| Conceito dominado (≥80) | 40 | Uma vez por conceito |
| Revisão SM-2 correcta | 25 | +5 se intervalo > 7d |
| Reflection completada | 10 | — |
| Meta 25/50/75/100% | 30/60/100/200 | Por marco |

### Fórmula por Exercício

```
xpEarned = floor(baseXP × (0.5 + 0.5 × difficulty) × streakMultiplier)
```

**streakMultiplier:**

| currentStreak | Mult |
|---------------|------|
| 0–2 | 1.0 |
| 3–6 | 1.05 |
| 7–13 | 1.10 |
| 14–29 | 1.15 |
| 30+ | 1.20 |

### Cap Diário

```
maxXPPerDay = 500   // Evita farming; configurável
```

XP excedente não é atribuído; evento `xp_capped` para analytics local.

### Níveis (Opcional UI)

```
level = floor(sqrt(totalXP / 100))
xpToNextLevel = (level + 1)^2 × 100 - totalXP
```

Níveis são cosméticos — não desbloqueiam conteúdo curricular (isso é mastery + grafo).

## Badges (Conquistas Locais)

### Schema

```typescript
interface BadgeDefinition {
  id: string;
  title: string;
  description: string;
  icon: string;                  // Asset local
  category: BadgeCategory;
  criteria: BadgeCriteria;
  xpReward: number;
  hidden?: boolean;              // Surpresa até desbloquear
}

type BadgeCategory =
  | 'streak'
  | 'mastery'
  | 'session'
  | 'exploration'
  | 'challenge'
  | 'reflection';

interface BadgeEarned {
  badgeId: string;
  earnedAt: Date;
  sessionId?: string;
  metadata?: Record<string, unknown>;
}
```

### Catálogo MVP

| ID | Título | Critério |
|----|--------|----------|
| `first_session` | Primeiro Passo | Completar 1ª sessão |
| `streak_7` | Semana de Fogo | Streak 7 dias |
| `streak_30` | Mês Dedicado | Streak 30 dias |
| `master_10` | Dez Dominados | 10 conceitos ≥ 80 mastery |
| `perfect_eval` | Avaliação Perfeita | 100% em Evaluation |
| `early_bird` | Madrugador | Sessão antes das 7h |
| `night_owl` | Coruja | Sessão após 22h |
| `polyglot_path` | Explorador | 3 domínios diferentes numa semana |
| `comeback` | Regresso | Sessão após 14d inactivo |
| `reflection_master` | Metacognitivo | 10 reflections completas |
| `no_hints` | Autónomo | 5 exercícios dif. > 0.7 sem hints |
| `goal_complete` | Meta Alcançada | Completar qualquer meta |

Badges definidos em `packages/learning-engine/assets/badges.json` — extensível por pack.

### BadgeEngine

```typescript
interface BadgeEngine {
  evaluate(event: GamificationEvent): BadgeEarned[];
  getEarned(learnerId: string): BadgeEarned[];
  getDefinitions(): BadgeDefinition[];
}
```

Avaliação **idempotente** — cada badge uma vez por learner.

## Perfil de Gamificação

```typescript
interface GamificationProfile {
  learnerId: string;
  totalXP: number;
  level: number;
  streak: StreakState;
  badgesEarned: BadgeEarned[];
  todayXP: number;
  todayDate: string;
  updatedAt: Date;
}
```

## Eventos Internos

```typescript
type GamificationEvent =
  | { type: 'session_completed'; session: SessionSummary }
  | { type: 'exercise_evaluated'; result: EvaluationResult; difficulty: number }
  | { type: 'mastery_threshold'; conceptId: string; mastery: number }
  | { type: 'goal_milestone'; goalId: string; pct: number }
  | { type: 'reflection_done'; sessionId: string };
```

## UI (Parte 7)

| Ecrã | Elementos |
|------|-----------|
| Home | Streak flame, XP bar, nível |
| Pós-sessão | XP ganho animado, badges novos |
| Perfil | Lista badges, longest streak |
| Definições | Explicação regras, opt-out parcial |

### Opt-Out

Utilizador pode desactivar:

- Notificações de streak
- Animações XP
- Badges ocultos

Streak e XP continuam calculados internamente para analytics — apenas UI suprimida.

## Persistência SQLite

```sql
-- gamification_profile (1 row per learner)
CREATE TABLE gamification_profile (
  learner_id TEXT PRIMARY KEY,
  total_xp INTEGER NOT NULL DEFAULT 0,
  level INTEGER NOT NULL DEFAULT 0,
  current_streak INTEGER NOT NULL DEFAULT 0,
  longest_streak INTEGER NOT NULL DEFAULT 0,
  last_qualified_date TEXT,
  freezes_remaining INTEGER DEFAULT 1,
  today_xp INTEGER DEFAULT 0,
  today_date TEXT,
  updated_at INTEGER NOT NULL
);

-- badges_earned
CREATE TABLE badges_earned (
  id TEXT PRIMARY KEY,
  learner_id TEXT NOT NULL,
  badge_id TEXT NOT NULL,
  earned_at INTEGER NOT NULL,
  session_id TEXT,
  metadata TEXT,
  UNIQUE(learner_id, badge_id)
);
```

## Integração com Memory Engine

Sessões com breakthrough (`mastery delta > 15` num conceito):

→ Episodic memory `breakthrough` + badge `hidden` opcional.

Streak milestone:

→ Episodic memory `streak_milestone`.

## O Que NÃO Fazemos (MVP)

| Feature | Estado |
|---------|--------|
| Leaderboard global | Não |
| Sync cloud de XP | Não |
| Compra de streak freeze | Não |
| Competição entre utilizadores | Não |
| NFTs / partilha social | Não |

## Referências

- Eventos de sessão: **09_Session_Flow**
- Metas e marcos XP: **08_Goal_Management**
- API: **10_Learning_API** (`GamificationPort`)

---

*A gamificação local reforça consistência e celebra progresso — sem comprometer privacidade nem substituir métricas pedagógicas reais como o Mastery Score.*
