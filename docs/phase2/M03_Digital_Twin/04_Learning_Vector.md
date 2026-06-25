# M03-04 — Vetor de Aprendizagem (Learning Pace)

> **Módulo:** M03 · **Fase:** 2 — Engenharia Completa
> **Versão:** 1.0.0 · **Última actualização:** Junho 2025
> **Estado:** 🟢 Especificação de referência para implementação
> **Pacote alvo:** `core/digital-twin/`

---

## 1. Objetivo

Quantificar **ritmo de aprendizagem**: pace relativo, aceleração, tempo até mastery e métricas de volume semanal.

## 2. Contexto

O vetor **Learning** ($\mathbf{l}$) é componente de $\mathbf{s}_t$ definido em [01_Cognitive_Model.md](./01_Cognitive_Model.md). Actualiza-se via pipeline em [02_Knowledge_Update.md](./02_Knowledge_Update.md).

Baseline Fase 1: [06_Digital_Twin.md](../../CogniLearnOS_Part4_Memory_Engine/06_Digital_Twin.md).

## 3. Design

```mermaid
flowchart LR
    SRC[Eventos / Sessões] --> COMP[Computer]
    COMP --> \mathbf{l}[LearningVector]
    \mathbf{l} --> AGG[Agregação global]
    AGG --> DT[(DigitalTwin)]
    DECAY[Decay temporal] --> \mathbf{l}
```

## 4. Contratos TypeScript

```typescript
export interface LearningVector {
  relativePace: number;       // 1.0 = baseline pessoal
  acceleration: number;         // derivada do pace
  topicsPerWeek: number;
  minutesPerWeek: number;
  timeToMasteryDays: Map<ConceptId, number>;
}

export interface LearningComputer {
  computePace(sessions: SessionRecord[], windowDays: number): number;
  estimateTimeToMastery(mk: number, pace: number): number;
  detectPaceTrend(paceHistory: number[]): PaceTrend;
}
```

## 5. Formalização Matemática

**Pace relativo**:
$$
\text{pace} = \frac{\Delta \text{conceitos dominados}}{\Delta t_{weeks}} \Big/ \text{baseline}_{4w}
$$

**Tempo até mastery** (estimativa):
$$
T_{mastery}(k) = \frac{0.8 - m_k}{\text{pace} \cdot \alpha_k}
$$
onde $\alpha_k$ é taxa de ganho médio por hora no conceito $k$.

**Aceleração**:
$$
a_t = \frac{\text{pace}_t - \text{pace}_{t-1}}{\Delta t}
$$

**EMA de duração de sessão**:
$$
\bar{d}_t = \alpha d_{session} + (1-\alpha)\bar{d}_{t-1}, \quad \alpha = 0.2
```

## 6. Algoritmo de Actualização

```typescript
export function computeRelativePace(
  sessions: SessionRecord[],
  baselinePace: number,
  windowDays = 14,
): number {
  const recent = filterLastDays(sessions, windowDays);
  const conceptsGained = countMasteryGains(recent, 0.05);
  const weeks = windowDays / 7;
  const pace = conceptsGained / Math.max(0.5, weeks);
  if (baselinePace <= 0) return 1;
  return clamp(pace / baselinePace, 0.25, 4.0);
}

export function estimateTimeToMasteryDays(
  currentMastery: number,
  pace: number,
  gainPerHour: number,
): number {
  const gap = Math.max(0, 0.8 - currentMastery);
  const effectiveRate = Math.max(1e-6, pace * gainPerHour);
  return (gap / effectiveRate) * 24;
}
```

## 7. Decaimento Temporal

Sem sessões durante $\Delta t$, `minutesPerWeek` decai:
$$
\text{min/week} \leftarrow \text{min/week} \cdot e^{-\lambda_l \Delta t}, \quad \lambda_l = \frac{\ln 2}{21}
$$

## 8. Tabelas de Decisão

| pace | Interpretação | Acção Planner |
|------|---------------|---------------|
| < 0.7 | Lento | Reduzir densidade |
| 0.7–1.3 | Normal | Standard |
| > 1.3 | Rápido | Aumentar desafio |

## 9. Invariantes

| INV-M03-L01 | relativePace ∈ [0.25, 4] |
| INV-M03-L02 | baseline definido após 4 semanas |
| INV-M03-L03 | timeToMasteryDays > 0 se mk < 0.8 |

## 10. Critérios de Aceite

| ID | Critério |
|----|----------|
| AC-M03-04-01 | Valores sempre em [0,1] onde aplicável |
| AC-M03-04-02 | Global = agregação documentada §5 |
| AC-M03-04-03 | Unit tests com golden vectors |
| AC-M03-04-04 | Decay monotónico sem reforço |
| AC-M03-04-05 | Integração com SessionHandler |
| AC-M03-04-06 | Property-based: clamp após N updates |

## 11. Referências Cruzadas

- [M05 Adaptive](../M05_Learning_Engine/02_Adaptive_Algorithm.md)

## 12.1. Exemplo numérico 1

**Cenário 1**: aplicar update com parâmetros sintéticos.

| Parâmetro | Valor |
|-----------|-------|
| Índice | 1 |
| Valor anterior | 0.4 |
| Sinal de entrada | correct |
| Dificuldade | 0.55 |

```typescript
it('exemplo 1 — Learning', () => {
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
it('exemplo 2 — Learning', () => {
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
it('exemplo 3 — Learning', () => {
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
it('exemplo 4 — Learning', () => {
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
it('exemplo 5 — Learning', () => {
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
it('exemplo 6 — Learning', () => {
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
it('exemplo 7 — Learning', () => {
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
it('exemplo 8 — Learning', () => {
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
it('exemplo 9 — Learning', () => {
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
it('exemplo 10 — Learning', () => {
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
it('exemplo 11 — Learning', () => {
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
it('exemplo 12 — Learning', () => {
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
it('exemplo 13 — Learning', () => {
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
it('exemplo 14 — Learning', () => {
  const prev = 0.7;
  const next = update(prev, input14);
  expect(next).toBeGreaterThanOrEqual(0);
  expect(next).toBeLessThanOrEqual(1);
});
```
