# 02 — Algoritmo Adaptativo

> **Pacote:** `core/learning-engine/src/adaptive/`  
> **Fundamento:** Zona de Desenvolvimento Proximal (Vygotsky)  
> **Relacionado:** `03_Difficulty_Score.md`, `05_Mastery_Score.md`

---

## 1. Objetivo e Escopo

Documentar o **controlador adaptativo** que regula dificuldade em tempo real durante a sessão. Mantém o aluno na ZDP — desafio elevado mas alcançável — ajustando `exerciseDifficulty` após cada tentativa com base em acertos, erros, latência e sinais de frustração.

---

## 2. Contexto Pedagógico

```
Muito fácil          ZDP (óptimo)           Muito difícil
    │                    │                      │
    ▼                    ▼                      ▼
  tédio            flow / aprendizagem         frustração
  mastery↑         mastery↑ + engagement↑      mastery↓
  difficulty↑      difficulty estável          difficulty↓
```

| Variável | Escopo | Descrição |
|----------|--------|-----------|
| `sessionDifficulty` | Sessão | Nível global do plano (output do planner) |
| `conceptDifficulty` | Conceito | Offset por mastery e error memory |
| `exerciseDifficulty` | Exercício | Valor concreto passado ao Examiner |
| `difficultyBias` | Perfil | Preferência do aluno (-1 a +1) |

---

## 3. Arquitetura

```mermaid
flowchart TB
    subgraph Inputs
        MAST[Mastery Score]
        PLAN[ActivityPlan.difficultyLevel]
        ATT[AttemptResult]
        TWIN[Twin.frustrationTolerance]
        ERR[Error Memory]
    end

    subgraph AdaptiveEngine
        ZDP[ZdpMapper]
        DC[DifficultyController]
        SC[ScaffoldingEngine]
        FG[FrustrationGuard]
    end

    subgraph Outputs
        DIFF[exerciseDifficulty]
        PARAMS[ExerciseGenerationParams]
        SCAFF[ScaffoldingLevel]
    end

    MAST --> ZDP
    PLAN --> DC
    ZDP --> DC
    ATT --> DC
    TWIN --> FG
    ERR --> DC
    DC --> FG
    FG --> DIFF
    DC --> SC
    SC --> SCAFF
    DIFF --> PARAMS
```

---

## 4. Contratos TypeScript

```typescript
export interface DifficultyController {
  getTargetDifficulty(conceptId: string, ctx: DifficultyContext): number;
  adjustAfterAttempt(attempt: AttemptResult): DifficultyAdjustment;
  getExerciseParams(difficulty: number): ExerciseGenerationParams;
  resetSession(initialDifficulty: number): void;
}

export interface DifficultyContext {
  conceptId: string;
  mastery: number;
  sessionDifficulty: number;
  phase: SessionPhaseType;
  difficultyBias: number;
  hasActiveErrorMemory: boolean;
  frustrationTolerance: number;
  streak: AttemptStreak;
}

export interface AttemptStreak {
  consecutiveCorrect: number;
  consecutiveIncorrect: number;
  lastLatencyMs: number;
  baselineLatencyMs: number;
}

export interface DifficultyAdjustment {
  previous: number;
  next: number;
  reason: AdjustmentReason;
  scaffoldingLevel?: 0 | 1 | 2 | 3;
  sessionDelta: number;
}

export type AdjustmentReason =
  | 'streak_bonus'
  | 'error_penalty'
  | 'latency_hold'
  | 'frustration_guard'
  | 'error_memory_reinforcement'
  | 'phase_offset'
  | 'session_cap';

export interface ExerciseGenerationParams {
  distractorCount: number;
  vocabularyTier: 'frequent' | 'intermediate' | 'advanced';
  promptLength: 'short' | 'medium' | 'long';
  hintsAvailable: number;
  rubricStrictness: 'lenient' | 'standard' | 'strict';
  ragChunkCount: number;
}
```

---

## 5. Mapeamento Mastery → Zona (ZdpMapper)

| Mastery | Zona | `targetDifficulty` base | Acção pedagógica |
|---------|------|---------------------------|------------------|
| 0 – 39 | Abaixo ZDP | 0.25 – 0.40 | Conteúdo guiado, hints generosos |
| 40 – 59 | Limite inferior | 0.40 – 0.55 | Prática estruturada |
| 60 – 79 | **ZDP central** | 0.55 – 0.75 | Desafio óptimo |
| 80 – 94 | Limite superior | 0.75 – 0.85 | Consolidação |
| 95 – 100 | Acima ZDP | 0.85 – 1.00 | Transferência |

Ver fórmula completa em [03_Difficulty_Score.md](./03_Difficulty_Score.md).

---

## 6. Controlador — Feedback Loop

```mermaid
flowchart TD
    A[Resultado exercício] --> B{Correct?}
    B -->|Sim| C{Latency OK?}
    B -->|Não| F[Decrease difficulty]
    C -->|Sim| D{Streak >= 3?}
    C -->|Não| E[Hold difficulty]
    D -->|Sim| G[Increase difficulty]
    D -->|Não| H[Small increase]
    F --> I[Apply delta]
    G --> I
    H --> I
    E --> I
    I --> J{Session cap?}
    J -->|Excedido| K[Clamp to cap]
    J -->|OK| L[Next exercise]
    K --> L
```

### Pseudocódigo do controlador

```typescript
class DifficultyControllerImpl implements DifficultyController {
  private sessionInitial: number;
  private sessionCurrent: number;
  private streaks = new Map<string, AttemptStreak>();

  adjustAfterAttempt(attempt: AttemptResult): DifficultyAdjustment {
    const streak = this.getStreak(attempt.conceptId);
    const ctx = this.buildContext(attempt);
    let target = this.getTargetDifficulty(attempt.conceptId, ctx);
    let reason: AdjustmentReason = 'phase_offset';
    let delta = 0;

    if (attempt.correct) {
      streak.consecutiveCorrect++;
      streak.consecutiveIncorrect = 0;

      const latencyRatio = attempt.latencyMs / streak.baselineLatencyMs;

      if (latencyRatio > 2.0) {
        delta = 0;
        reason = 'latency_hold';
      } else if (streak.consecutiveCorrect >= 3 && latencyRatio < 1.2) {
        delta = +0.08;
        reason = 'streak_bonus';
      } else if (streak.consecutiveCorrect >= 2) {
        delta = +0.04;
        reason = 'streak_bonus';
      }
    } else {
      streak.consecutiveIncorrect++;
      streak.consecutiveCorrect = 0;

      if (streak.consecutiveIncorrect >= 3) {
        delta = -0.18;
        reason = 'error_penalty';
      } else if (streak.consecutiveIncorrect >= 2) {
        delta = -0.12;
        reason = 'error_penalty';
      } else {
        delta = -0.06;
        reason = 'error_penalty';
      }
    }

    // Error memory reinforcement
    if (ctx.hasActiveErrorMemory && attempt.correct) {
      // Não subir até discriminação confirmada
      delta = Math.min(delta, 0);
      reason = 'error_memory_reinforcement';
    }

    // Frustration guard
    if (attempt.aborted || attempt.latencyMs > 300_000) {
      delta -= 0.10;
      reason = 'frustration_guard';
    }

    let next = clamp(target + delta, 0.1, 1.0);

    // Session cap: ±0.25 vs inicial
    const sessionDelta = next - this.sessionInitial;
    if (Math.abs(sessionDelta) > 0.25) {
      next = this.sessionInitial + Math.sign(sessionDelta) * 0.25;
      reason = 'session_cap';
    }

    const scaffolding = this.scaffoldingEngine.evaluate(next, streak);

    this.sessionCurrent = next;
    this.streaks.set(attempt.conceptId, streak);

    return {
      previous: target,
      next,
      reason,
      scaffoldingLevel: scaffolding,
      sessionDelta: next - this.sessionInitial,
    };
  }
}
```

### Tabela de deltas

| Condição | Delta |
|----------|-------|
| 3 acertos consecutivos, latency < 1.2× baseline | +0.08 |
| 2 acertos consecutivos | +0.04 |
| 1 erro após streak | -0.06 |
| 2 erros consecutivos | -0.12 |
| 3 erros consecutivos | -0.18 + hint mode |
| Acerto com latency > 2× baseline | 0 |
| Abort ou >5 min sem submissão | -0.10 |

---

## 7. Offset por Fase

| Fase | Offset vs. target | Rationale |
|------|-------------------|-----------|
| Warm-up | -0.15 | Activar sem stress |
| Lesson | -0.10 | Não avaliativo |
| Practice | 0.00 | ZDP nominal |
| Evaluation | +0.10 | Verificação real |
| Reflection | N/A | Sem exercícios |

```typescript
const PHASE_OFFSETS: Record<SessionPhaseType, number> = {
  warmup: -0.15,
  lesson: -0.10,
  practice: 0.0,
  evaluation: +0.10,
  reflection: 0,
  memory_update: 0,
};

function computeExerciseDifficulty(ctx: DifficultyContext): number {
  const target = getTargetDifficulty(ctx.conceptId, ctx);
  const phaseOffset = PHASE_OFFSETS[ctx.phase];
  return clamp(target + phaseOffset, 0.1, 1.0);
}
```

---

## 8. Scaffolding Automático

```typescript
class ScaffoldingEngine {
  evaluate(difficulty: number, streak: AttemptStreak): 0 | 1 | 2 | 3 {
    if (difficulty < 0.35) return 1;
    if (streak.consecutiveIncorrect >= 2) return 1;
    if (streak.consecutiveIncorrect >= 3) return 2;
    if (difficulty < 0.25) return 3;
    return 0;
  }
}
```

| Nível | Acção | Impacto mastery |
|-------|-------|-----------------|
| 0 | Sem hint | Peso normal |
| 1 | Pista lexical | phaseWeight × 0.5 |
| 2 | Estrutura da resposta | phaseWeight × 0.5 |
| 3 | 50% pré-preenchido | phaseWeight × 0.3 |

---

## 9. Frustração e Digital Twin

| `frustrationTolerance` | Comportamento |
|------------------------|---------------|
| Baixa (< 0.3) | Delta negativo × 1.3; hints mais cedo |
| Média (0.3–0.7) | Default |
| Alta (> 0.7) | Delta negativo × 0.8 |

Sinais implícitos de frustração:
- 3 aborts consecutivos
- Tempo > 5 min sem submissão
- `twin.recentAbortRate > 0.2`

---

## 10. Tradução para Parâmetros do Examiner

| Parâmetro | Baixa (0.2) | Média (0.5) | Alta (0.8) |
|-----------|-------------|-------------|------------|
| Distractors MCQ | 2 óbvios | 3 plausíveis | 4 subtis |
| Vocabulário | Frequente | Intermédio | Raro |
| Comprimento prompt | Curto | Médio | Longo |
| Hints | 3 | 2 | 0 |
| Rubrica | Leniente | Standard | Estrita |
| Chunks RAG | 1 | 2–3 | 4+ |

```typescript
function getExerciseParams(difficulty: number): ExerciseGenerationParams {
  if (difficulty < 0.35) {
    return {
      distractorCount: 2,
      vocabularyTier: 'frequent',
      promptLength: 'short',
      hintsAvailable: 3,
      rubricStrictness: 'lenient',
      ragChunkCount: 1,
    };
  }
  if (difficulty < 0.65) {
    return {
      distractorCount: 3,
      vocabularyTier: 'intermediate',
      promptLength: 'medium',
      hintsAvailable: 2,
      rubricStrictness: 'standard',
      ragChunkCount: 2,
    };
  }
  return {
    distractorCount: 4,
    vocabularyTier: 'advanced',
    promptLength: 'long',
    hintsAvailable: 0,
    rubricStrictness: 'strict',
    ragChunkCount: 4,
  };
}
```

---

## 11. Modo Exam Prep

```typescript
function applyExamPrepOverride(difficulty: number): number {
  return clamp(Math.max(difficulty, 0.65), 0.55, 1.0);
}
```

Floor de 0.55 durante toda a sessão — não desce abaixo.

---

## 12. Persistência

| Campo | Tabela | Descrição |
|-------|--------|-----------|
| `last_difficulty` | `mastery_records` | Último nível por conceito |
| `difficulty_history` | `mastery_history` | Série temporal |
| `session_difficulty_curve` | `session_analytics` | Array por exercício |

---

## 13. KPIs de Efectividade

| KPI | Target |
|-----|--------|
| Taxa acerto Practice | 65–80% |
| Taxa acerto Evaluation | 55–70% |
| Abort rate (difficulty > 0.8) | < 5% |
| Tempo médio por exercício | ±20% estável |

---

## 14. Critérios de Aceite

| ID | Critério | Verificação |
|----|----------|-------------|
| AC-M05-02-01 | 3 acertos rápidos aumentam difficulty +0.08 | Unit |
| AC-M05-02-02 | 2 erros consecutivos reduzem -0.12 | Unit |
| AC-M05-02-03 | Session cap ±0.25 respeitado | Unit |
| AC-M05-02-04 | Scaffolding activa com difficulty < 0.35 | Unit |
| AC-M05-02-05 | Frustration guard após abort | Integration |
| AC-M05-02-06 | Error memory bloqueia aumento de difficulty | Unit |
| AC-M05-02-07 | Phase offsets aplicados correctamente | Unit |
| AC-M05-02-08 | `getExerciseParams` mapeia 3 tiers | Unit |

---

## 15. Referências

- [03_Difficulty_Score.md](./03_Difficulty_Score.md)
- [05_Mastery_Score.md](./05_Mastery_Score.md)
- M03 Digital Twin — `frustrationTolerance`
- M08 [03_Examiner.md](../M08_Multi_Agent/03_Examiner.md)

---

*O algoritmo adaptativo mantém o aluno na zona de desenvolvimento proximal — desafiado o suficiente para crescer, apoiado o suficiente para não desistir.*
