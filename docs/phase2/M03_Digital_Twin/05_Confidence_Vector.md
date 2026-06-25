# M03-05 — Vetor de Confiança (Confidence)

> **Módulo:** M03 · **Fase:** 2 — Engenharia Completa
> **Versão:** 1.0.0 · **Última actualização:** Junho 2025
> **Estado:** 🟢 Especificação de referência para implementação
> **Pacote alvo:** `core/digital-twin/`

---

## 1. Objetivo

Modelar **autoconfiança** por conceito e **calibração** face à performance real (mastery).

## 2. Contexto

O vetor **Confidence** ($\mathbf{c}$) é componente de $\mathbf{s}_t$ definido em [01_Cognitive_Model.md](./01_Cognitive_Model.md). Actualiza-se via pipeline em [02_Knowledge_Update.md](./02_Knowledge_Update.md).

Baseline Fase 1: [06_Digital_Twin.md](../../CogniLearnOS_Part4_Memory_Engine/06_Digital_Twin.md).

## 3. Design

```mermaid
flowchart LR
    SRC[Eventos / Sessões] --> COMP[Computer]
    COMP --> \mathbf{c}[ConfidenceVector]
    \mathbf{c} --> AGG[Agregação global]
    AGG --> DT[(DigitalTwin)]
    DECAY[Decay temporal] --> \mathbf{c}
```

## 4. Contratos TypeScript

```typescript
export interface ConfidenceVector {
  byConcept: ReadonlyMap<ConceptId, number>;
  global: number;
  calibration: number;
  brierScore: number;
}

export interface ConfidenceComputer {
  updateFromSelfReport(prior: number, reported: number, alpha: number): number;
  updateFromPerformance(prior: number, correct: boolean): number;
  computeCalibration(mastery: MasteryVector, confidence: ConfidenceVector): number;
}
```

## 5. Formalização Matemática

**Actualização pós-tentativa** (EMA):
$$
c_k^{new} = \alpha \cdot \hat{c}_{report} + (1-\alpha) c_k
$$
onde $\hat{c}_{report} = 1$ se correcto, $0$ se incorrecto (proxy sem self-report).

**Calibração** (inversa da discrepância média):
$$
\text{calibration} = 1 - \frac{1}{|C|}\sum_k |c_k - m_k|
$$

**Brier score**:
$$
BS = \frac{1}{N}\sum_{i=1}^{N}(c_i - y_i)^2
$$
$y_i \in \{0,1\}$ resultado real.

**Classificação**:
- $c_k - m_k > 0.2$ → overconfident
- $m_k - c_k > 0.2$ → underconfident

## 6. Algoritmo de Actualização

```typescript
export function updateConfidence(
  prior: number,
  correct: boolean,
  alpha = 0.25,
): number {
  const observed = correct ? 1 : 0;
  return clamp01(alpha * observed + (1 - alpha) * prior);
}

export function computeCalibration(
  mastery: Record<ConceptId, number>,
  confidence: Record<ConceptId, number>,
): number {
  const ids = Object.keys(mastery);
  if (ids.length === 0) return 0.5;
  const meanGap = ids.reduce((s, id) => {
    return s + Math.abs((confidence[id] ?? 0.5) - (mastery[id] ?? 0));
  }, 0) / ids.length;
  return clamp01(1 - meanGap);
}

export function classifyMiscalibration(
  m: number,
  c: number,
  threshold = 0.2,
): 'ok' | 'over' | 'under' {
  const d = c - m;
  if (d > threshold) return 'over';
  if (d < -threshold) return 'under';
  return 'ok';
}
```

## 7. Decaimento Temporal

Confiança decai sem prática:
$$
c_k(t) = c_k(t_0) \cdot e^{-\lambda_c \Delta t} + 0.5(1 - e^{-\lambda_c \Delta t})
$$
convergindo para neutro 0.5. $\lambda_c = \ln(2)/30$ dias.

## 8. Tabelas de Decisão

| calibration | Estratégia Teacher |
|-------------|-------------------|
| < 0.5 | Reforçar feedback explícito |
| 0.5–0.8 | Standard |
| > 0.8 | Questões de metacognição |

## 9. Invariantes

| INV-M03-CF01 | $c_k \in [0,1]$ |
| INV-M03-CF02 | calibration = 1 - mean gap |
| INV-M03-CF03 | brierScore ∈ [0,1] |

## 10. Critérios de Aceite

| ID | Critério |
|----|----------|
| AC-M03-05-01 | Valores sempre em [0,1] onde aplicável |
| AC-M03-05-02 | Global = agregação documentada §5 |
| AC-M03-05-03 | Unit tests com golden vectors |
| AC-M03-05-04 | Decay monotónico sem reforço |
| AC-M03-05-05 | Integração com SessionHandler |
| AC-M03-05-06 | Property-based: clamp após N updates |

## 11. Referências Cruzadas

- [M08 Teacher](../M08_Multi_Agent/00_README.md)

## 12.1. Exemplo numérico 1

**Cenário 1**: aplicar update com parâmetros sintéticos.

| Parâmetro | Valor |
|-----------|-------|
| Índice | 1 |
| Valor anterior | 0.4 |
| Sinal de entrada | correct |
| Dificuldade | 0.55 |

```typescript
it('exemplo 1 — Confidence', () => {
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
it('exemplo 2 — Confidence', () => {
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
it('exemplo 3 — Confidence', () => {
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
it('exemplo 4 — Confidence', () => {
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
it('exemplo 5 — Confidence', () => {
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
it('exemplo 6 — Confidence', () => {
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
it('exemplo 7 — Confidence', () => {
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
it('exemplo 8 — Confidence', () => {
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
it('exemplo 9 — Confidence', () => {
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
it('exemplo 10 — Confidence', () => {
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
it('exemplo 11 — Confidence', () => {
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
it('exemplo 12 — Confidence', () => {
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
it('exemplo 13 — Confidence', () => {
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
it('exemplo 14 — Confidence', () => {
  const prev = 0.7;
  const next = update(prev, input14);
  expect(next).toBeGreaterThanOrEqual(0);
  expect(next).toBeLessThanOrEqual(1);
});
```
