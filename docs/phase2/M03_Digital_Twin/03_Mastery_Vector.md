# M03-03 — Vetor de Domínio (Mastery)

> **Módulo:** M03 · **Fase:** 2 — Engenharia Completa
> **Versão:** 1.0.0 · **Última actualização:** Junho 2025
> **Estado:** 🟢 Especificação de referência para implementação
> **Pacote alvo:** `core/digital-twin/`

---

## 1. Objetivo

Definir o vetor de **domínio** $\mathbf{m} \in [0,1]^{|C|}$: estimativa de proficiência por conceito, agregação global ponderada, tendência e histórico.

## 2. Contexto

O vetor **Mastery** ($\mathbf{m}$) é componente de $\mathbf{s}_t$ definido em [01_Cognitive_Model.md](./01_Cognitive_Model.md). Actualiza-se via pipeline em [02_Knowledge_Update.md](./02_Knowledge_Update.md).

Baseline Fase 1: [06_Digital_Twin.md](../../CogniLearnOS_Part4_Memory_Engine/06_Digital_Twin.md).

## 3. Design

```mermaid
flowchart LR
    SRC[Eventos / Sessões] --> COMP[Computer]
    COMP --> \mathbf{m}[MasteryVector]
    \mathbf{m} --> AGG[Agregação global]
    AGG --> DT[(DigitalTwin)]
    DECAY[Decay temporal] --> \mathbf{m}
```

## 4. Contratos TypeScript

```typescript
export interface MasteryVector {
  readonly byConcept: ReadonlyMap<ConceptId, number>;
  readonly global: number;
}

export interface MasteryComputer {
  updateBKT(
    prior: number,
    correct: boolean,
    difficulty: number,
    params?: BKTParams,
  ): number;
  aggregateGlobal(byConcept: ReadonlyMap<ConceptId, number>, weights: Weights): number;
  computeTrend(history: MasteryPoint[]): TrendDirection;
}

export interface BKTParams {
  pL0: number;  // P(L0) — conhecimento inicial
  pT: number;   // P(T) — probabilidade de aprendizagem
  pG: number;   // P(G) — chute correcto
  pS: number;   // P(S) — slip (erro por descuido)
}

export const DEFAULT_BKT: BKTParams = {
  pL0: 0.1,
  pT: 0.15,
  pG: 0.2,
  pS: 0.1,
};
```

## 5. Formalização Matemática

Para cada conceito $k$, o nível $m_k$ segue **Bayesian Knowledge Tracing** simplificado:

**Após resposta correcta**:
$$
P(L_n | correct) = \frac{P(L_{n-1})(1 - P(S))}{P(L_{n-1})(1-P(S)) + (1-P(L_{n-1}))P(G)}
$$
$$
m_k^{new} = P(L_n | correct) + (1 - P(L_n | correct)) \cdot P(T)
$$

**Após resposta incorrecta**:
$$
P(L_n | wrong) = \frac{P(L_{n-1}) P(S)}{P(L_{n-1}) P(S) + (1-P(L_{n-1}))(1-P(G))}
$$
$$
m_k^{new} = P(L_n | wrong) \cdot (1 - P(T))
$$

**Agregação global** (não é média simples):
$$
m_{global} = \frac{\sum_k w_k \cdot m_k}{\sum_k w_k}, \quad w_k = \max(1, n_k^{practice})
$$

**Tendência** (últimas 4 semanas):
$$
\Delta m = \bar{m}_{recent} - \bar{m}_{prior}
$$
- $\Delta m > 0.05$ → `improving`
- $\Delta m < -0.05$ → `declining`
- caso contrário → `stable`

## 6. Algoritmo de Actualização

```typescript
export function updateMasteryBKT(
  prior: number,
  correct: boolean,
  difficulty: number,
  params: BKTParams = DEFAULT_BKT,
): number {
  const pL = clamp01(prior);
  const slip = params.pS * (1 + difficulty * 0.2);
  const guess = params.pG * (1 - difficulty * 0.15);

  let pLn: number;
  if (correct) {
    const num = pL * (1 - slip);
    const den = num + (1 - pL) * guess;
    pLn = den === 0 ? pL : num / den;
    return clamp01(pLn + (1 - pLn) * params.pT);
  }
  const num = pL * slip;
  const den = num + (1 - pL) * (1 - guess);
  pLn = den === 0 ? pL : num / den;
  return clamp01(pLn * (1 - params.pT));
}

export function computeGlobalMastery(
  byConcept: Record<ConceptId, ConceptMastery>,
): number {
  const entries = Object.values(byConcept);
  if (entries.length === 0) return 0;
  return weightedMean(
    entries.map((e) => e.level),
    entries.map((e) => Math.max(1, e.practiceCount)),
  );
}
```

## 7. Decaimento Temporal

Retenção com esquecimento (apenas $m_k < 0.8$):
$$
m_k(t) = m_k(t_0) \cdot e^{-\lambda_m \Delta t}, \quad \lambda_m = \frac{\ln 2}{45\text{ dias}}
$$

Conceitos com $m_k \geq 0.8$ **não decaem** até review falhada.

## 8. Tabelas de Decisão

| Situação | Actualização |
|----------|--------------|
| Primeira exposição | $m_k = P(L_0)$ do diagnóstico |
| Review SM-2 quality ≥ 4 | BKT com `correct=true` |
| Review falhada | BKT wrong + decay extra 10% |
| Consolidação M04 | merge max(memória, $m_k$) |

## 9. Invariantes

| ID | Invariante |
|----|------------|
| INV-M03-M01 | $\forall k: m_k \in [0,1]$ |
| INV-M03-M02 | `mastered` sse $m_k \geq 0.8$ |
| INV-M03-M03 | practiceCount monotónico |
| INV-M03-M04 | history máximo 30 pontos |

## 10. Critérios de Aceite

| ID | Critério |
|----|----------|
| AC-M03-03-01 | Valores sempre em [0,1] onde aplicável |
| AC-M03-03-02 | Global = agregação documentada §5 |
| AC-M03-03-03 | Unit tests com golden vectors |
| AC-M03-03-04 | Decay monotónico sem reforço |
| AC-M03-03-05 | Integração com SessionHandler |
| AC-M03-03-06 | Property-based: clamp após N updates |

## 11. Referências Cruzadas

- [05_Mastery_Score M05](../M05_Learning_Engine/05_Mastery_Score.md)
- [04_Memory M04](../M04_Memory_Engine/00_README.md)

## 12.1. Exemplo numérico 1

**Cenário 1**: aplicar update com parâmetros sintéticos.

| Parâmetro | Valor |
|-----------|-------|
| Índice | 1 |
| Valor anterior | 0.4 |
| Sinal de entrada | correct |
| Dificuldade | 0.55 |

```typescript
it('exemplo 1 — Mastery', () => {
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
it('exemplo 2 — Mastery', () => {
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
it('exemplo 3 — Mastery', () => {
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
it('exemplo 4 — Mastery', () => {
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
it('exemplo 5 — Mastery', () => {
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
it('exemplo 6 — Mastery', () => {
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
it('exemplo 7 — Mastery', () => {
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
it('exemplo 8 — Mastery', () => {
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
it('exemplo 9 — Mastery', () => {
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
it('exemplo 10 — Mastery', () => {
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
it('exemplo 11 — Mastery', () => {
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
it('exemplo 12 — Mastery', () => {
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
it('exemplo 13 — Mastery', () => {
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
it('exemplo 14 — Mastery', () => {
  const prev = 0.7;
  const next = update(prev, input14);
  expect(next).toBeGreaterThanOrEqual(0);
  expect(next).toBeLessThanOrEqual(1);
});
```
