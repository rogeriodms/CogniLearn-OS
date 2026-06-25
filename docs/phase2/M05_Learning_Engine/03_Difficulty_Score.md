# 03 — Difficulty Score (Fórmula)

> **Pacote:** `core/learning-engine/src/adaptive/ZdpMapper.ts`  
> **Output:** `exerciseDifficulty ∈ [0.1, 1.0]`

---

## 1. Objetivo

Definir a **fórmula numérica** que converte mastery, bias, error memory e contexto de fase num score de dificuldade contínuo usado pelo Examiner e pelo controlador adaptativo.

---

## 2. Fórmula Base por Conceito

```
targetDifficulty(concept) =
    BASE
  + MASTERY_SLOPE × (mastery / 100)
  + BIAS_COEFF × difficultyBias
  + ERROR_OFFSET × hasErrorMemory
```

### Constantes (MVP)

| Constante | Valor | Descrição |
|-----------|-------|-----------|
| `BASE` | 0.30 | Piso pedagógico |
| `MASTERY_SLOPE` | 0.50 | Sensibilidade ao mastery |
| `BIAS_COEFF` | 0.10 | Escala do bias do aluno |
| `ERROR_OFFSET` | -0.15 | Reforço antes de subir |

### Implementação

```typescript
const DIFFICULTY_CONSTANTS = {
  BASE: 0.30,
  MASTERY_SLOPE: 0.50,
  BIAS_COEFF: 0.10,
  ERROR_OFFSET: -0.15,
  MIN: 0.15,
  MAX: 0.95,
} as const;

function computeTargetDifficulty(input: DifficultyScoreInput): number {
  const {
    mastery,
    difficultyBias = 0,
    hasActiveErrorMemory = false,
  } = input;

  let raw =
    DIFFICULTY_CONSTANTS.BASE +
    DIFFICULTY_CONSTANTS.MASTERY_SLOPE * (mastery / 100) +
    DIFFICULTY_CONSTANTS.BIAS_COEFF * clamp(difficultyBias, -1, 1);

  if (hasActiveErrorMemory) {
    raw += DIFFICULTY_CONSTANTS.ERROR_OFFSET;
  }

  return clamp(raw, DIFFICULTY_CONSTANTS.MIN, DIFFICULTY_CONSTANTS.MAX);
}

export interface DifficultyScoreInput {
  mastery: number;
  difficultyBias?: number;
  hasActiveErrorMemory?: boolean;
  phase?: SessionPhaseType;
  sessionType?: SessionType;
}
```

---

## 3. Fórmula Composta (Exercício)

```
exerciseDifficulty = clamp(
    targetDifficulty(concept)
  + phaseOffset(phase)
  + streakAdjustment(streak)
  + sessionTypeModifier(sessionType),
  0.1,
  1.0
)
```

### phaseOffset

```typescript
const PHASE_OFFSET: Record<SessionPhaseType, number> = {
  warmup: -0.15,
  lesson: -0.10,
  practice: 0.0,
  evaluation: +0.10,
  reflection: 0,
  memory_update: 0,
};
```

### streakAdjustment

```typescript
function streakAdjustment(streak: AttemptStreak): number {
  if (streak.consecutiveCorrect >= 3) return +0.08;
  if (streak.consecutiveCorrect >= 2) return +0.04;
  if (streak.consecutiveIncorrect >= 3) return -0.18;
  if (streak.consecutiveIncorrect >= 2) return -0.12;
  if (streak.consecutiveIncorrect >= 1) return -0.06;
  return 0;
}
```

### sessionTypeModifier

| sessionType | Modifier |
|-------------|----------|
| `standard` | 0 |
| `review_only` | -0.05 |
| `exam_prep` | `max(0, 0.65 - target)` floor |

---

## 4. Dificuldade Multi-Conceito (Sessão)

```
sessionTarget = Σ (importance(c) × targetDifficulty(c)) / Σ importance(c)
```

Conceito com mastery < 30 aplica floor:

```
sessionTarget = max(sessionTarget, 0.25)
```

```typescript
function computeSessionDifficulty(
  conceptIds: string[],
  mastery: ReadonlyMap<string, number>,
  curriculum: CurriculumGraph,
  bias: number,
): number {
  let weighted = 0;
  let wSum = 0;

  for (const id of conceptIds) {
    const concept = curriculum.concepts.get(id)!;
    const m = mastery.get(id) ?? 0;
    const target = computeTargetDifficulty({
      mastery: m,
      difficultyBias: bias,
    });
    weighted += target * concept.importance;
    wSum += concept.importance;
  }

  let session = wSum > 0 ? weighted / wSum : 0.5;

  const minMastery = Math.min(...conceptIds.map(id => mastery.get(id) ?? 0));
  if (minMastery < 30) session = Math.max(session, 0.25);

  return clamp(session, 0, 1);
}
```

---

## 5. Tabela de Referência Rápida

| Mastery | Bias 0 | Bias +1 | Bias -1 | Com error memory |
|---------|--------|---------|---------|------------------|
| 0 | 0.30 | 0.40 | 0.20 | 0.15 |
| 25 | 0.425 | 0.525 | 0.325 | 0.275 |
| 50 | 0.55 | 0.65 | 0.45 | 0.40 |
| 75 | 0.675 | 0.775 | 0.575 | 0.525 |
| 100 | 0.80 | 0.90 | 0.70 | 0.65 |

*Valores antes de clamp [0.15, 0.95] e phase offsets.*

---

## 6. Normalização e Invariantes

| ID | Regra |
|----|-------|
| INV-DIFF-01 | Output sempre ∈ [0.1, 1.0] após fase |
| INV-DIFF-02 | `exam_prep` nunca < 0.55 em evaluation |
| INV-DIFF-03 | Bias clamped [-1, +1] |
| INV-DIFF-04 | Error memory só aplica uma vez por conceito activo |

---

## 7. Exemplos Numéricos

### Aluno mastery 72, Practice, sem bias

```
target = 0.30 + 0.50 × 0.72 = 0.66
phaseOffset = 0
→ exerciseDifficulty = 0.66
```

Após 3 acertos rápidos: `0.66 + 0.08 = 0.74`

### Aluno mastery 45, 2 erros

```
target = 0.30 + 0.50 × 0.45 = 0.525
streakAdjustment = -0.12
→ exerciseDifficulty = 0.405
```

### Aluno avançado mastery 92, Evaluation

```
target = 0.30 + 0.50 × 0.92 = 0.76
phaseOffset = +0.10
→ exerciseDifficulty = 0.86
```

---

## 8. Critérios de Aceite

| ID | Critério | Verificação |
|----|----------|-------------|
| AC-M05-03-01 | Fórmula base reproduz tabela de referência | Unit |
| AC-M05-03-02 | Clamp [0.15, 0.95] no target | Unit |
| AC-M05-03-03 | Error memory aplica -0.15 | Unit |
| AC-M05-03-04 | exam_prep floor 0.55 | Unit |
| AC-M05-03-05 | Multi-conceito pondera por importance | Unit |
| AC-M05-03-06 | Mastery < 30 aplica session floor 0.25 | Unit |

---

## 9. Referências

- [02_Adaptive_Algorithm.md](./02_Adaptive_Algorithm.md)
- [01_Planning.md](./01_Planning.md) — `difficultyLevel` inicial
- M08 Examiner — consumidor final

---

*O Difficulty Score traduz domínio estimado em desafio calibrado — núcleo quantitativo da adaptação.*
