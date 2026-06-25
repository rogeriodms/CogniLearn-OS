# M03-06 — Vetor de Motivação (Motivation)

> **Módulo:** M03 · **Fase:** 2 — Engenharia Completa
> **Versão:** 1.0.0 · **Última actualização:** Junho 2025
> **Estado:** 🟢 Especificação de referência para implementação
> **Pacote alvo:** `core/digital-twin/`

---

## 1. Objetivo

Capturar **estado motivacional**: score agregado, streaks, risco de abandono e eficácia de triggers.

## 2. Contexto

O vetor **Motivation** ($\mathbf{o}$) é componente de $\mathbf{s}_t$ definido em [01_Cognitive_Model.md](./01_Cognitive_Model.md). Actualiza-se via pipeline em [02_Knowledge_Update.md](./02_Knowledge_Update.md).

Baseline Fase 1: [06_Digital_Twin.md](../../CogniLearnOS_Part4_Memory_Engine/06_Digital_Twin.md).

## 3. Design

```mermaid
flowchart LR
    SRC[Eventos / Sessões] --> COMP[Computer]
    COMP --> \mathbf{o}[MotivationVector]
    \mathbf{o} --> AGG[Agregação global]
    AGG --> DT[(DigitalTwin)]
    DECAY[Decay temporal] --> \mathbf{o}
```

## 4. Contratos TypeScript

```typescript
export interface MotivationVector {
  score: number;
  riskOfDropout: number;
  streak: StreakInfo;
  triggers: MotivationTrigger[];
}

export interface MotivationComputer {
  updateScore(prior: number, engagement: number, alpha: number): number;
  computeDropoutRisk(twin: DigitalTwin): number;
  updateStreak(streak: StreakInfo, studiedToday: boolean): StreakInfo;
  learnTrigger(type: TriggerType, effective: boolean): void;
}
```

## 5. Formalização Matemática

**Score motivacional** (pós-sessão):
$$
o_t = 0.7 \cdot o_{t-1} + 0.3 \cdot e_{session}
$$

**Risco de abandono**:
$$
r = \min\left(1, \sum_i w_i \cdot \mathbb{1}_{cond_i}\right)
$$

| Condição | $w_i$ |
|----------|-------|
| streak.atRisk | 0.30 |
| sessions/week < 1 | 0.25 |
| $o < 0.4$ | 0.20 |
| longestGap > 14d | 0.15 |
| mastery trend declining | 0.10 |

**Streak**: incrementa se estudou hoje e ontem; reset se gap > 1 dia.

## 6. Algoritmo de Actualização

```typescript
export function computeDropoutRisk(twin: DigitalTwin): number {
  let risk = 0;
  const m = twin.vectors.motivation;
  const e = twin.vectors.learning;

  if (m.streak.atRisk) risk += 0.3;
  if (e.minutesPerWeek / 60 < 1) risk += 0.25;
  if (m.score < 0.4) risk += 0.2;
  if (twin.meta.longestGapDays > 14) risk += 0.15;
  if (twin.vectors.mastery.trend === 'declining') risk += 0.1;

  return Math.min(1, risk);
}

export function updateStreak(
  streak: StreakInfo,
  studiedToday: boolean,
  now: Date,
): StreakInfo {
  if (!studiedToday) {
    const last = streak.lastStudyDate ? new Date(streak.lastStudyDate) : null;
    const atRisk = last ? daysBetween(last, now) >= 1 : true;
    return { ...streak, atRisk };
  }
  const last = streak.lastStudyDate ? new Date(streak.lastStudyDate) : null;
  const continued = last && daysBetween(last, now) === 1;
  const current = continued ? streak.current + 1 : 1;
  return {
    current,
    longest: Math.max(streak.longest, current),
    lastStudyDate: now.toISOString(),
    atRisk: false,
  };
}
```

## 7. Decaimento Temporal

Motivação decai em idle:
$$
o(t) = o(t_0) \cdot e^{-\lambda_o \Delta t}, \quad \lambda_o = \ln(2)/14
$$

## 8. Tabelas de Decisão

| riskOfDropout | Acção UI |
|---------------|----------|
| < 0.3 | Normal |
| 0.3–0.6 | Notificação suave |
| > 0.6 | Intervenção motivacional |

## 9. Invariantes

| INV-M03-O01 | $o \in [0,1]$ |
| INV-M03-O02 | riskOfDropout ∈ [0,1] |
| INV-M03-O03 | streak.current ≥ 0 |

## 10. Critérios de Aceite

| ID | Critério |
|----|----------|
| AC-M03-06-01 | Valores sempre em [0,1] onde aplicável |
| AC-M03-06-02 | Global = agregação documentada §5 |
| AC-M03-06-03 | Unit tests com golden vectors |
| AC-M03-06-04 | Decay monotónico sem reforço |
| AC-M03-06-05 | Integração com SessionHandler |
| AC-M03-06-06 | Property-based: clamp após N updates |

## 11. Referências Cruzadas

- [M08 Motivation Agent](../M08_Multi_Agent/00_README.md)

## 12.1. Exemplo numérico 1

**Cenário 1**: aplicar update com parâmetros sintéticos.

| Parâmetro | Valor |
|-----------|-------|
| Índice | 1 |
| Valor anterior | 0.4 |
| Sinal de entrada | correct |
| Dificuldade | 0.55 |

```typescript
it('exemplo 1 — Motivation', () => {
  const prev = 0.4;
  const next = update(prev, input1);
  expect(next).toBeGreaterThanOrEqual(0);
  expect(next).toBeLessThanOrEqual(1);
});
```


## 12.2. Exemplo numérico 2

**Cenário 2**: aplicar update com parâmetros sintéticos.

| Parâmetro | Valor |
|-----------|-------|
| Índice | 2 |
| Valor anterior | 0.5 |
| Sinal de entrada | incorrect |
| Dificuldade | 0.70 |

```typescript
it('exemplo 2 — Motivation', () => {
  const prev = 0.5;
  const next = update(prev, input2);
  expect(next).toBeGreaterThanOrEqual(0);
  expect(next).toBeLessThanOrEqual(1);
});
```


## 12.3. Exemplo numérico 3

**Cenário 3**: aplicar update com parâmetros sintéticos.

| Parâmetro | Valor |
|-----------|-------|
| Índice | 3 |
| Valor anterior | 0.6 |
| Sinal de entrada | correct |
| Dificuldade | 0.40 |

```typescript
it('exemplo 3 — Motivation', () => {
  const prev = 0.6;
  const next = update(prev, input3);
  expect(next).toBeGreaterThanOrEqual(0);
  expect(next).toBeLessThanOrEqual(1);
});
```


## 12.4. Exemplo numérico 4

**Cenário 4**: aplicar update com parâmetros sintéticos.

| Parâmetro | Valor |
|-----------|-------|
| Índice | 4 |
| Valor anterior | 0.7 |
| Sinal de entrada | incorrect |
| Dificuldade | 0.55 |

```typescript
it('exemplo 4 — Motivation', () => {
  const prev = 0.7;
  const next = update(prev, input4);
  expect(next).toBeGreaterThanOrEqual(0);
  expect(next).toBeLessThanOrEqual(1);
});
```


## 12.5. Exemplo numérico 5

**Cenário 5**: aplicar update com parâmetros sintéticos.

| Parâmetro | Valor |
|-----------|-------|
| Índice | 5 |
| Valor anterior | 0.3 |
| Sinal de entrada | correct |
| Dificuldade | 0.70 |

```typescript
it('exemplo 5 — Motivation', () => {
  const prev = 0.3;
  const next = update(prev, input5);
  expect(next).toBeGreaterThanOrEqual(0);
  expect(next).toBeLessThanOrEqual(1);
});
```


## 12.6. Exemplo numérico 6

**Cenário 6**: aplicar update com parâmetros sintéticos.

| Parâmetro | Valor |
|-----------|-------|
| Índice | 6 |
| Valor anterior | 0.4 |
| Sinal de entrada | incorrect |
| Dificuldade | 0.40 |

```typescript
it('exemplo 6 — Motivation', () => {
  const prev = 0.4;
  const next = update(prev, input6);
  expect(next).toBeGreaterThanOrEqual(0);
  expect(next).toBeLessThanOrEqual(1);
});
```


## 12.7. Exemplo numérico 7

**Cenário 7**: aplicar update com parâmetros sintéticos.

| Parâmetro | Valor |
|-----------|-------|
| Índice | 7 |
| Valor anterior | 0.5 |
| Sinal de entrada | correct |
| Dificuldade | 0.55 |

```typescript
it('exemplo 7 — Motivation', () => {
  const prev = 0.5;
  const next = update(prev, input7);
  expect(next).toBeGreaterThanOrEqual(0);
  expect(next).toBeLessThanOrEqual(1);
});
```


## 12.8. Exemplo numérico 8

**Cenário 8**: aplicar update com parâmetros sintéticos.

| Parâmetro | Valor |
|-----------|-------|
| Índice | 8 |
| Valor anterior | 0.6 |
| Sinal de entrada | incorrect |
| Dificuldade | 0.70 |

```typescript
it('exemplo 8 — Motivation', () => {
  const prev = 0.6;
  const next = update(prev, input8);
  expect(next).toBeGreaterThanOrEqual(0);
  expect(next).toBeLessThanOrEqual(1);
});
```


## 12.9. Exemplo numérico 9

**Cenário 9**: aplicar update com parâmetros sintéticos.

| Parâmetro | Valor |
|-----------|-------|
| Índice | 9 |
| Valor anterior | 0.7 |
| Sinal de entrada | correct |
| Dificuldade | 0.40 |

```typescript
it('exemplo 9 — Motivation', () => {
  const prev = 0.7;
  const next = update(prev, input9);
  expect(next).toBeGreaterThanOrEqual(0);
  expect(next).toBeLessThanOrEqual(1);
});
```


## 12.10. Exemplo numérico 10

**Cenário 10**: aplicar update com parâmetros sintéticos.

| Parâmetro | Valor |
|-----------|-------|
| Índice | 10 |
| Valor anterior | 0.3 |
| Sinal de entrada | incorrect |
| Dificuldade | 0.55 |

```typescript
it('exemplo 10 — Motivation', () => {
  const prev = 0.3;
  const next = update(prev, input10);
  expect(next).toBeGreaterThanOrEqual(0);
  expect(next).toBeLessThanOrEqual(1);
});
```


## 12.11. Exemplo numérico 11

**Cenário 11**: aplicar update com parâmetros sintéticos.

| Parâmetro | Valor |
|-----------|-------|
| Índice | 11 |
| Valor anterior | 0.4 |
| Sinal de entrada | correct |
| Dificuldade | 0.70 |

```typescript
it('exemplo 11 — Motivation', () => {
  const prev = 0.4;
  const next = update(prev, input11);
  expect(next).toBeGreaterThanOrEqual(0);
  expect(next).toBeLessThanOrEqual(1);
});
```


## 12.12. Exemplo numérico 12

**Cenário 12**: aplicar update com parâmetros sintéticos.

| Parâmetro | Valor |
|-----------|-------|
| Índice | 12 |
| Valor anterior | 0.5 |
| Sinal de entrada | incorrect |
| Dificuldade | 0.40 |

```typescript
it('exemplo 12 — Motivation', () => {
  const prev = 0.5;
  const next = update(prev, input12);
  expect(next).toBeGreaterThanOrEqual(0);
  expect(next).toBeLessThanOrEqual(1);
});
```


## 12.13. Exemplo numérico 13

**Cenário 13**: aplicar update com parâmetros sintéticos.

| Parâmetro | Valor |
|-----------|-------|
| Índice | 13 |
| Valor anterior | 0.6 |
| Sinal de entrada | correct |
| Dificuldade | 0.55 |

```typescript
it('exemplo 13 — Motivation', () => {
  const prev = 0.6;
  const next = update(prev, input13);
  expect(next).toBeGreaterThanOrEqual(0);
  expect(next).toBeLessThanOrEqual(1);
});
```


## 12.14. Exemplo numérico 14

**Cenário 14**: aplicar update com parâmetros sintéticos.

| Parâmetro | Valor |
|-----------|-------|
| Índice | 14 |
| Valor anterior | 0.7 |
| Sinal de entrada | incorrect |
| Dificuldade | 0.70 |

```typescript
it('exemplo 14 — Motivation', () => {
  const prev = 0.7;
  const next = update(prev, input14);
  expect(next).toBeGreaterThanOrEqual(0);
  expect(next).toBeLessThanOrEqual(1);
});
```
