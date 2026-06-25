# M03-07 — Vetor de Interesse (Interest)

> **Módulo:** M03 · **Fase:** 2 — Engenharia Completa
> **Versão:** 1.0.0 · **Última actualização:** Junho 2025
> **Estado:** 🟢 Especificação de referência para implementação
> **Pacote alvo:** `core/digital-twin/`

---

## 1. Objetivo

Modelar **interesse** por domínio e tópico: curiosidade, exploração voluntária e decay quando não reforçado.

## 2. Contexto

O vetor **Interest** ($\mathbf{i}$) é componente de $\mathbf{s}_t$ definido em [01_Cognitive_Model.md](./01_Cognitive_Model.md). Actualiza-se via pipeline em [02_Knowledge_Update.md](./02_Knowledge_Update.md).

Baseline Fase 1: [06_Digital_Twin.md](../../CogniLearnOS_Part4_Memory_Engine/06_Digital_Twin.md).

## 3. Design

```mermaid
flowchart LR
    SRC[Eventos / Sessões] --> COMP[Computer]
    COMP --> \mathbf{i}[InterestVector]
    \mathbf{i} --> AGG[Agregação global]
    AGG --> DT[(DigitalTwin)]
    DECAY[Decay temporal] --> \mathbf{i}
```

## 4. Contratos TypeScript

```typescript
export interface InterestVector {
  byDomain: ReadonlyMap<string, number>;
  byTopic: ReadonlyMap<string, number>;
  global: number;
  explorationAppetite: number;
}

export interface InterestComputer {
  bumpFromDwell(topicId: string, minutes: number): number;
  bumpFromExploration(packId: PackId, topicId: string): number;
  aggregateGlobal(byDomain: ReadonlyMap<string, number>): number;
}
```

## 5. Formalização Matemática

**Bump por exploração**:
$$
i_{topic}^{new} = \min\left(1, i_{topic} + \beta \cdot \min(1, \frac{\text{dwellMin}}{30})\right)
$$

**Agregação por domínio**:
$$
i_d = \frac{1}{|T_d|}\sum_{t \in T_d} i_t
$$

**Global**:
$$
i_{global} = \sum_d \omega_d \cdot i_d
$$
$\omega_d$ = peso do domínio no pack activo.

**Exploration appetite**:
$$
\text{appetite} = \sigma\left(\gamma \cdot (i_{global} - 0.5) + \delta \cdot \mathbb{1}_{nova\_sessão}\right)
$$

## 6. Algoritmo de Actualização

```typescript
const BETA = 0.15;

export function bumpInterest(
  prior: number,
  dwellMinutes: number,
): number {
  const factor = Math.min(1, dwellMinutes / 30);
  return clamp01(prior + BETA * factor);
}

export function decayInterest(
  state: InterestVectorState,
  days: number,
): InterestVectorState {
  const halfLife = 21;
  const decay = (v: number) => expDecay(v, days, halfLife);
  const byTopic: Record<string, number> = {};
  for (const [k, v] of Object.entries(state.byTopic)) {
    byTopic[k] = decay(v);
  }
  const byDomain: Record<string, number> = {};
  for (const [k, v] of Object.entries(state.byDomain)) {
    byDomain[k] = decay(v);
  }
  return {
    ...state,
    byTopic,
    byDomain,
    global: decay(state.global),
    decayedTopics: Object.keys(byTopic).filter((k) => byTopic[k] < 0.2),
  };
}
```

## 7. Decaimento Temporal

Interesse não reforçado decai para 0; mínimo exploratório 0.05 após primeira exposição.

## 8. Tabelas de Decisão

| $i_d$ | Planner |
|-------|---------|
| > 0.7 | Priorizar tópicos do domínio |
| 0.3–0.7 | Mix explorar/consolidar |
| < 0.3 | Reforçar relevância / metas |

## 9. Invariantes

| INV-M03-I01 | $i \in [0,1]$ |
| INV-M03-I02 | bump nunca diminui no mesmo evento |
| INV-M03-I03 | decayedTopics ⊆ byTopic keys |

## 10. Critérios de Aceite

| ID | Critério |
|----|----------|
| AC-M03-07-01 | Valores sempre em [0,1] onde aplicável |
| AC-M03-07-02 | Global = agregação documentada §5 |
| AC-M03-07-03 | Unit tests com golden vectors |
| AC-M03-07-04 | Decay monotónico sem reforço |
| AC-M03-07-05 | Integração com SessionHandler |
| AC-M03-07-06 | Property-based: clamp após N updates |

## 11. Referências Cruzadas

- [M10 Knowledge Packs](../M10_Knowledge_Packs/00_README.md)
- [M05 Objective Selection](../M05_Learning_Engine/06_Objective_Selection.md)

## 13. Integração com Goals

Quando goal activo alinha com domínio de alto interesse:
$$
\text{priorityBoost} = 1 + 0.25 \cdot i_d
$$
aplicado no ObjectiveSelector (M05).

## 12.1. Exemplo numérico 1

**Cenário 1**: aplicar update com parâmetros sintéticos.

| Parâmetro | Valor |
|-----------|-------|
| Índice | 1 |
| Valor anterior | 0.4 |
| Sinal de entrada | correct |
| Dificuldade | 0.55 |

```typescript
it('exemplo 1 — Interest', () => {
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
it('exemplo 2 — Interest', () => {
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
it('exemplo 3 — Interest', () => {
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
it('exemplo 4 — Interest', () => {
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
it('exemplo 5 — Interest', () => {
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
it('exemplo 6 — Interest', () => {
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
it('exemplo 7 — Interest', () => {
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
it('exemplo 8 — Interest', () => {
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
it('exemplo 9 — Interest', () => {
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
it('exemplo 10 — Interest', () => {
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
it('exemplo 11 — Interest', () => {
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
it('exemplo 12 — Interest', () => {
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
it('exemplo 13 — Interest', () => {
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
it('exemplo 14 — Interest', () => {
  const prev = 0.7;
  const next = update(prev, input14);
  expect(next).toBeGreaterThanOrEqual(0);
  expect(next).toBeLessThanOrEqual(1);
});
```
