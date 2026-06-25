# M03-01 — Modelo Cognitivo Unificado

> **Módulo:** M03 · **Fase:** 2 — Engenharia Completa
> **Versão:** 1.0.0 · **Última actualização:** Junho 2025
> **Estado:** 🟢 Especificação de referência para implementação
> **Pacote alvo:** `core/digital-twin/`

---

## 1. Objetivo

Formalizar o **modelo cognitivo unificado** do Digital Twin: espaço de estados, composição dos cinco vetores, relações de dependência entre dimensões e contratos TypeScript que definem o agregado `DigitalTwin` em `core/digital-twin/src/domain/`.

Este documento é a **fonte de verdade conceptual** antes dos algoritmos detalhados nos documentos 02–07.

## 2. Contexto

Na Fase 1 ([06_Digital_Twin.md](../../CogniLearnOS_Part4_Memory_Engine/06_Digital_Twin.md)), as dimensões eram structs aninhadas sem formalização vectorial. A Fase 2 adopta notação matemática explícita:

$$
\mathbf{s}_t = \langle \mathbf{m}_t, \mathbf{l}_t, \mathbf{c}_t, \mathbf{o}_t, \mathbf{i}_t \rangle \in \mathcal{S}
$$

onde $\mathcal{S}$ é o espaço de estados cognitivos válidos (produto cartesiano de sub-espaços restritos).

**Relação com memória (M04)**: memórias são *write model*; o twin é *read model* actualizado por projeção.

## 3. Design — Espaço de Estados

```mermaid
stateDiagram-v2
    [*] --> Onboarding: diagnostic.completed
    Onboarding --> Active: first_session
    Active --> Active: session/review/reflection
    Active --> Stale: idle_gt_7d
    Stale --> Active: session.resumed
    Active --> AtRisk: dropout_risk_gt_0.7
    AtRisk --> Active: motivation.recovered
    AtRisk --> Dormant: idle_gt_30d
    Dormant --> Active: re_engagement
```

### 3.1 Diagrama de composição

```mermaid
flowchart LR
    subgraph State["Estado cognitivo s_t"]
        M["m: MasteryVector"]
        L["l: LearningVector"]
        C["c: ConfidenceVector"]
        O["o: MotivationVector"]
        I["i: InterestVector"]
    end

  subgraph Derived["Campos derivados"]
        KM[KnowledgeMapSnapshot]
        SUM[summary string]
        DQ[dataQualityScore]
    end

    M --> KM
    M --> SUM
    L --> SUM
    C --> SUM
    O --> SUM
    I --> SUM
    M --> DQ
    C --> DQ
```

| Vetor | Símbolo | Dimensão | Intervalo | Documento |
|-------|---------|----------|-----------|-----------|
| **Mastery** | $\mathbf{m}$ | $|C|$ conceitos | $[0,1]^{|C|}$ | [03_Mastery_Vector.md](./03_Mastery_Vector.md) |
| **Learning** | $\mathbf{l}$ | escalar + derivados | pace $\in \mathbb{R}^+$ | [04_Learning_Vector.md](./04_Learning_Vector.md) |
| **Confidence** | $\mathbf{c}$ | $|C|$ + calibração | $[0,1]^{|C|}$ | [05_Confidence_Vector.md](./05_Confidence_Vector.md) |
| **Motivation** | $\mathbf{o}$ | escalar + triggers | $[0,1]$ | [06_Motivation_Vector.md](./06_Motivation_Vector.md) |
| **Interest** | $\mathbf{i}$ | $|D|$ domínios + tópicos | $[0,1]^{|D|}$ | [07_Interest_Vector.md](./07_Interest_Vector.md) |

O conjunto unificado forma o **estado cognitivo** $\mathbf{s}_t$:

$$
\mathbf{s}_t = \langle \mathbf{m}_t, \mathbf{l}_t, \mathbf{c}_t, \mathbf{o}_t, \mathbf{i}_t \rangle
$$

Persistido em `digital_twins.data` (JSON) conforme [M02](../M02_SQLite_Design/00_README.md).

## 4. Contratos TypeScript — Agregado

```typescript
import type { LearnerId, ConceptId, PackId } from '@cognilearn/shared';

/** Agregado read-only exposto aos consumidores */
export interface DigitalTwin {
  readonly learnerId: LearnerId;
  readonly version: number;
  readonly updatedAt: string;
  readonly vectors: CognitiveVectorBundle;
  readonly knowledgeMap: KnowledgeMapSnapshot;
  readonly meta: TwinMetadata;
  readonly summary: string;
}

export interface CognitiveVectorBundle {
  mastery: MasteryVectorState;
  learning: LearningVectorState;
  confidence: ConfidenceVectorState;
  motivation: MotivationVectorState;
  interest: InterestVectorState;
}

export interface TwinMetadata {
  readonly createdAt: string;
  readonly diagnosticCompleted: boolean;
  readonly onboardingCompleted: boolean;
  readonly lastConsolidationAt: string;
  readonly memoryCount: number;
  readonly dataQualityScore: number;
  readonly schemaVersion: '2.0.0';
  readonly lastEventId?: string;
}

export interface KnowledgeMapSnapshot {
  readonly totalConcepts: number;
  readonly masteredConcepts: number;
  readonly inProgressConcepts: number;
  readonly unexploredConcepts: number;
  readonly coveragePercent: number;
  readonly byPack: Record<PackId, PackCoverage>;
}

export interface PackCoverage {
  packId: PackId;
  mastered: number;
  inProgress: number;
  unexplored: number;
}
```

## 5. Contratos — Estados por Vetor

```typescript
export interface MasteryVectorState {
  readonly global: number;
  readonly byConcept: Readonly<Record<ConceptId, ConceptMastery>>;
  readonly byDomain: Readonly<Record<string, number>>;
  readonly trend: TrendDirection;
  readonly trendDelta: number;
  readonly strongestConcepts: readonly ConceptId[];
  readonly weakestConcepts: readonly ConceptId[];
  readonly lastAssessedAt: string;
}

export interface ConceptMastery {
  readonly conceptId: ConceptId;
  readonly level: number;
  readonly estimateConfidence: number;
  readonly practiceCount: number;
  readonly lastPracticedAt?: string;
  readonly history: readonly MasteryPoint[];
}

export interface MasteryPoint {
  readonly at: string;
  readonly level: number;
  readonly source: 'session' | 'review' | 'diagnostic';
}

export interface LearningVectorState {
  readonly relativePace: number;
  readonly topicsPerWeek: number;
  readonly minutesPerWeek: number;
  readonly averageSessionDurationMin: number;
  readonly timeToMasteryDays: Readonly<Record<ConceptId, number>>;
  readonly paceTrend: PaceTrend;
  readonly comparedToSelfBaseline: number;
  readonly acceleration: number;
}

export type TrendDirection = 'improving' | 'stable' | 'declining';
export type PaceTrend = 'accelerating' | 'stable' | 'slowing';

export interface ConfidenceVectorState {
  readonly global: number;
  readonly byConcept: Readonly<Record<ConceptId, number>>;
  readonly calibration: number;
  readonly brierScore: number;
  readonly overconfidentConcepts: readonly ConceptId[];
  readonly underconfidentConcepts: readonly ConceptId[];
  readonly trend: 'growing' | 'stable' | 'shrinking';
}

export interface MotivationVectorState {
  readonly score: number;
  readonly streak: StreakInfo;
  readonly recentAchievements: readonly Achievement[];
  readonly engagementTrend: TrendDirection;
  readonly riskOfDropout: number;
  readonly triggers: readonly MotivationTrigger[];
  readonly lastMotivationEvent?: string;
}

export interface StreakInfo {
  readonly current: number;
  readonly longest: number;
  readonly lastStudyDate?: string;
  readonly atRisk: boolean;
}

export interface MotivationTrigger {
  readonly type: 'streak' | 'progress' | 'badge' | 'social' | 'curiosity';
  readonly effectiveness: number;
}

export interface InterestVectorState {
  readonly global: number;
  readonly byDomain: Readonly<Record<string, number>>;
  readonly byTopic: Readonly<Record<string, number>>;
  readonly explorationAppetite: number;
  readonly recentExplorations: readonly ExplorationEvent[];
  readonly decayedTopics: readonly string[];
}

export interface ExplorationEvent {
  readonly topicId: string;
  readonly packId: PackId;
  readonly exploredAt: string;
  readonly dwellMinutes: number;
}
```

## 6. Relações Entre Vetores

| Relação | Fórmula / Regra | Uso pedagógico |
|---------|-----------------|----------------|
| Confiança vs mastery | $\Delta_{cal} = \frac{1}{|C|}\sum_k |c_k - m_k|$ | Detectar miscalibração |
| Motivação vs learning | $o_t$ pondera prioridade de sessão | Planner M05 |
| Interesse vs mastery | explorar se $i_d > 0.6 \land m_k < 0.3$ | Sugerir tópicos novos |
| Learning pace vs mastery | pace alto + mastery baixo → ZDP apertado | Adaptive M05 |
| Confidence baixa + mastery alta | scaffolding reduzido | Teacher M08 |

```mermaid
flowchart TD
    M[mastery m] --> C[confidence c]
    M --> L[learning l]
    I[interest i] --> O[motivation o]
    O --> L
    C --> P[Planner hints]
    L --> P
    M --> P
    I --> P
```

## 7. Função de Qualidade de Dados

$$
Q(\mathbf{s}) = w_m Q_m + w_l Q_l + w_c Q_c + w_o Q_o + w_i Q_i
$$

onde cada $Q_*$ mede cobertura (fracção de conceitos/domínios com estimativa válida):

```typescript
export function assessDataQuality(twin: DigitalTwin): number {
  const w = { m: 0.35, l: 0.15, c: 0.2, o: 0.15, i: 0.15 };
  const qm = conceptCoverage(twin.vectors.mastery.byConcept);
  const ql = twin.vectors.learning.minutesPerWeek > 0 ? 1 : 0.3;
  const qc = conceptCoverage(twin.vectors.confidence.byConcept);
  const qo = twin.vectors.motivation.score > 0 ? 1 : 0.5;
  const qi = Object.keys(twin.vectors.interest.byDomain).length > 0 ? 1 : 0.4;
  return clamp01(
    w.m * qm + w.l * ql + w.c * qc + w.o * qo + w.i * qi,
  );
}

function conceptCoverage(
  map: Readonly<Record<string, unknown>>,
): number {
  const n = Object.keys(map).length;
  if (n === 0) return 0;
  return Math.min(1, n / 20);
}
```

## 8. Inicialização Cognitiva

```typescript
export function createInitialCognitiveState(
  diagnostic: DiagnosticResult,
): CognitiveVectorBundle {
  const byConcept = Object.fromEntries(
    diagnostic.conceptScores.map((s) => [
      s.conceptId,
      {
        conceptId: s.conceptId,
        level: s.score,
        estimateConfidence: 0.4,
        practiceCount: 0,
        history: [{
          at: new Date().toISOString(),
          level: s.score,
          source: 'diagnostic' as const,
        }],
      },
    ]),
  );

  return {
    mastery: {
      global: diagnostic.overallScore,
      byConcept,
      byDomain: diagnostic.domainScores,
      trend: 'stable',
      trendDelta: 0,
      strongestConcepts: [],
      weakestConcepts: diagnostic.weakConcepts,
      lastAssessedAt: new Date().toISOString(),
    },
    learning: {
      relativePace: 1.0,
      topicsPerWeek: 0,
      minutesPerWeek: 0,
      averageSessionDurationMin: diagnostic.preferredSessionMin ?? 25,
      timeToMasteryDays: {},
      paceTrend: 'stable',
      comparedToSelfBaseline: 1.0,
      acceleration: 0,
    },
    confidence: {
      global: 0.5,
      byConcept: {},
      calibration: 0.5,
      brierScore: 0.25,
      overconfidentConcepts: [],
      underconfidentConcepts: [],
      trend: 'stable',
    },
    motivation: {
      score: 0.7,
      streak: { current: 0, longest: 0, atRisk: false },
      recentAchievements: [],
      engagementTrend: 'stable',
      riskOfDropout: 0.1,
      triggers: [],
    },
    interest: {
      global: 0.5,
      byDomain: diagnostic.domainInterests ?? {},
      byTopic: {},
      explorationAppetite: 0.6,
      recentExplorations: [],
      decayedTopics: [],
    },
  };
}
```

## 9. Invariantes Cognitivos

| ID | Invariante |
|----|------------|
| INV-M03-C01 | $\mathbf{s}_t$ serializável para JSON schema 2.0.0 |
| INV-M03-C02 | `knowledgeMap.masteredConcepts` = $|\{k : m_k \geq 0.8\}|$ |
| INV-M03-C03 | `strongestConcepts` ordenado por $m_k$ descendente |
| INV-M03-C04 | `weakestConcepts` exclui conceitos com `practiceCount < 2` |
| INV-M03-C05 | `dataQualityScore` recalculado em todo write |
| INV-M03-C06 | Campos derivados nunca persistidos sem vetores fonte |

## 10. Critérios de Aceite

| ID | Critério | Verificação |
|----|----------|-------------|
| AC-M03-01-01 | Interfaces exportadas sem `any` | `tsc --strict` |
| AC-M03-01-02 | Diagrama estado cobre onboarding→dormant | Review |
| AC-M03-01-03 | `assessDataQuality` retorna [0,1] | Unit test |
| AC-M03-01-04 | `createInitialCognitiveState` alinha diagnóstico | Integration |
| AC-M03-01-05 | Relações entre vetores documentadas | Tabela §6 |
| AC-M03-01-06 | KnowledgeMap derivado de mastery | Property test |

## 11. Referências Cruzadas

| Doc | Relação |
|-----|---------|
| [00_README](./00_README.md) | Índice do módulo |
| [02_Knowledge_Update](./02_Knowledge_Update.md) | Mutations de $\mathbf{s}_t$ |
| [03–07](./03_Mastery_Vector.md) | Detalhe por vetor |
| [M01](../M01_Domain_Model/00_README.md) | Aggregate `DigitalTwinProjection` |
| [Fase 1 Twin](../../CogniLearnOS_Part4_Memory_Engine/06_Digital_Twin.md) | Baseline |

## A.1. Cenário de validação CM-01

Este cenário valida comportamento do módulo em condições realistas.

**Entrada sintética**: learner `L-001`, pack `english`, 11 sessões simuladas.

**Procedimento**:
1. Carregar fixture `twin-active.json` com seed `1`.
2. Aplicar evento `session.completed` com score `0.51`.
3. Verificar invariantes INV-M03-01 a INV-M03-05.
4. Comparar snapshot com golden file `snapshots/CM-01.txt`.

```typescript
describe('CM scenario 1', () => {
  it('preserva invariantes após update', async () => {
    const twin = await service.getTwin(learnerId);
    const next = await service.applyEvent(mockSessionEvent(i));
    expect(TwinInvariants.checkAll(next)).toBe(true);
    expect(next.version).toBe(twin.version + 1);
  });
});
```

**Resultado esperado**: todos os valores vectoriais permanecem em $[0,1]$; `version` incrementa exactamente uma unidade.


## A.2. Cenário de validação CM-02

Este cenário valida comportamento do módulo em condições realistas.

**Entrada sintética**: learner `L-002`, pack `english`, 12 sessões simuladas.

**Procedimento**:
1. Carregar fixture `twin-active.json` com seed `2`.
2. Aplicar evento `session.completed` com score `0.52`.
3. Verificar invariantes INV-M03-01 a INV-M03-05.
4. Comparar snapshot com golden file `snapshots/CM-02.txt`.

```typescript
describe('CM scenario 2', () => {
  it('preserva invariantes após update', async () => {
    const twin = await service.getTwin(learnerId);
    const next = await service.applyEvent(mockSessionEvent(i));
    expect(TwinInvariants.checkAll(next)).toBe(true);
    expect(next.version).toBe(twin.version + 1);
  });
});
```

**Resultado esperado**: todos os valores vectoriais permanecem em $[0,1]$; `version` incrementa exactamente uma unidade.


## A.3. Cenário de validação CM-03

Este cenário valida comportamento do módulo em condições realistas.

**Entrada sintética**: learner `L-003`, pack `english`, 13 sessões simuladas.

**Procedimento**:
1. Carregar fixture `twin-active.json` com seed `3`.
2. Aplicar evento `session.completed` com score `0.53`.
3. Verificar invariantes INV-M03-01 a INV-M03-05.
4. Comparar snapshot com golden file `snapshots/CM-03.txt`.

```typescript
describe('CM scenario 3', () => {
  it('preserva invariantes após update', async () => {
    const twin = await service.getTwin(learnerId);
    const next = await service.applyEvent(mockSessionEvent(i));
    expect(TwinInvariants.checkAll(next)).toBe(true);
    expect(next.version).toBe(twin.version + 1);
  });
});
```

**Resultado esperado**: todos os valores vectoriais permanecem em $[0,1]$; `version` incrementa exactamente uma unidade.


## A.4. Cenário de validação CM-04

Este cenário valida comportamento do módulo em condições realistas.

**Entrada sintética**: learner `L-004`, pack `english`, 14 sessões simuladas.

**Procedimento**:
1. Carregar fixture `twin-active.json` com seed `4`.
2. Aplicar evento `session.completed` com score `0.54`.
3. Verificar invariantes INV-M03-01 a INV-M03-05.
4. Comparar snapshot com golden file `snapshots/CM-04.txt`.

```typescript
describe('CM scenario 4', () => {
  it('preserva invariantes após update', async () => {
    const twin = await service.getTwin(learnerId);
    const next = await service.applyEvent(mockSessionEvent(i));
    expect(TwinInvariants.checkAll(next)).toBe(true);
    expect(next.version).toBe(twin.version + 1);
  });
});
```

**Resultado esperado**: todos os valores vectoriais permanecem em $[0,1]$; `version` incrementa exactamente uma unidade.


## A.5. Cenário de validação CM-05

Este cenário valida comportamento do módulo em condições realistas.

**Entrada sintética**: learner `L-005`, pack `english`, 15 sessões simuladas.

**Procedimento**:
1. Carregar fixture `twin-active.json` com seed `5`.
2. Aplicar evento `session.completed` com score `0.55`.
3. Verificar invariantes INV-M03-01 a INV-M03-05.
4. Comparar snapshot com golden file `snapshots/CM-05.txt`.

```typescript
describe('CM scenario 5', () => {
  it('preserva invariantes após update', async () => {
    const twin = await service.getTwin(learnerId);
    const next = await service.applyEvent(mockSessionEvent(i));
    expect(TwinInvariants.checkAll(next)).toBe(true);
    expect(next.version).toBe(twin.version + 1);
  });
});
```

**Resultado esperado**: todos os valores vectoriais permanecem em $[0,1]$; `version` incrementa exactamente uma unidade.


## A.6. Cenário de validação CM-06

Este cenário valida comportamento do módulo em condições realistas.

**Entrada sintética**: learner `L-006`, pack `english`, 16 sessões simuladas.

**Procedimento**:
1. Carregar fixture `twin-active.json` com seed `6`.
2. Aplicar evento `session.completed` com score `0.56`.
3. Verificar invariantes INV-M03-01 a INV-M03-05.
4. Comparar snapshot com golden file `snapshots/CM-06.txt`.

```typescript
describe('CM scenario 6', () => {
  it('preserva invariantes após update', async () => {
    const twin = await service.getTwin(learnerId);
    const next = await service.applyEvent(mockSessionEvent(i));
    expect(TwinInvariants.checkAll(next)).toBe(true);
    expect(next.version).toBe(twin.version + 1);
  });
});
```

**Resultado esperado**: todos os valores vectoriais permanecem em $[0,1]$; `version` incrementa exactamente uma unidade.


## A.7. Cenário de validação CM-07

Este cenário valida comportamento do módulo em condições realistas.

**Entrada sintética**: learner `L-007`, pack `english`, 17 sessões simuladas.

**Procedimento**:
1. Carregar fixture `twin-active.json` com seed `7`.
2. Aplicar evento `session.completed` com score `0.57`.
3. Verificar invariantes INV-M03-01 a INV-M03-05.
4. Comparar snapshot com golden file `snapshots/CM-07.txt`.

```typescript
describe('CM scenario 7', () => {
  it('preserva invariantes após update', async () => {
    const twin = await service.getTwin(learnerId);
    const next = await service.applyEvent(mockSessionEvent(i));
    expect(TwinInvariants.checkAll(next)).toBe(true);
    expect(next.version).toBe(twin.version + 1);
  });
});
```

**Resultado esperado**: todos os valores vectoriais permanecem em $[0,1]$; `version` incrementa exactamente uma unidade.


## A.8. Cenário de validação CM-08

Este cenário valida comportamento do módulo em condições realistas.

**Entrada sintética**: learner `L-008`, pack `english`, 18 sessões simuladas.

**Procedimento**:
1. Carregar fixture `twin-active.json` com seed `8`.
2. Aplicar evento `session.completed` com score `0.58`.
3. Verificar invariantes INV-M03-01 a INV-M03-05.
4. Comparar snapshot com golden file `snapshots/CM-08.txt`.

```typescript
describe('CM scenario 8', () => {
  it('preserva invariantes após update', async () => {
    const twin = await service.getTwin(learnerId);
    const next = await service.applyEvent(mockSessionEvent(i));
    expect(TwinInvariants.checkAll(next)).toBe(true);
    expect(next.version).toBe(twin.version + 1);
  });
});
```

**Resultado esperado**: todos os valores vectoriais permanecem em $[0,1]$; `version` incrementa exactamente uma unidade.


## A.9. Cenário de validação CM-09

Este cenário valida comportamento do módulo em condições realistas.

**Entrada sintética**: learner `L-009`, pack `english`, 19 sessões simuladas.

**Procedimento**:
1. Carregar fixture `twin-active.json` com seed `9`.
2. Aplicar evento `session.completed` com score `0.59`.
3. Verificar invariantes INV-M03-01 a INV-M03-05.
4. Comparar snapshot com golden file `snapshots/CM-09.txt`.

```typescript
describe('CM scenario 9', () => {
  it('preserva invariantes após update', async () => {
    const twin = await service.getTwin(learnerId);
    const next = await service.applyEvent(mockSessionEvent(i));
    expect(TwinInvariants.checkAll(next)).toBe(true);
    expect(next.version).toBe(twin.version + 1);
  });
});
```

**Resultado esperado**: todos os valores vectoriais permanecem em $[0,1]$; `version` incrementa exactamente uma unidade.


## A.10. Cenário de validação CM-10

Este cenário valida comportamento do módulo em condições realistas.

**Entrada sintética**: learner `L-010`, pack `english`, 20 sessões simuladas.

**Procedimento**:
1. Carregar fixture `twin-active.json` com seed `10`.
2. Aplicar evento `session.completed` com score `0.60`.
3. Verificar invariantes INV-M03-01 a INV-M03-05.
4. Comparar snapshot com golden file `snapshots/CM-10.txt`.

```typescript
describe('CM scenario 10', () => {
  it('preserva invariantes após update', async () => {
    const twin = await service.getTwin(learnerId);
    const next = await service.applyEvent(mockSessionEvent(i));
    expect(TwinInvariants.checkAll(next)).toBe(true);
    expect(next.version).toBe(twin.version + 1);
  });
});
```

**Resultado esperado**: todos os valores vectoriais permanecem em $[0,1]$; `version` incrementa exactamente uma unidade.


## A.11. Cenário de validação CM-11

Este cenário valida comportamento do módulo em condições realistas.

**Entrada sintética**: learner `L-011`, pack `english`, 21 sessões simuladas.

**Procedimento**:
1. Carregar fixture `twin-active.json` com seed `11`.
2. Aplicar evento `session.completed` com score `0.61`.
3. Verificar invariantes INV-M03-01 a INV-M03-05.
4. Comparar snapshot com golden file `snapshots/CM-11.txt`.

```typescript
describe('CM scenario 11', () => {
  it('preserva invariantes após update', async () => {
    const twin = await service.getTwin(learnerId);
    const next = await service.applyEvent(mockSessionEvent(i));
    expect(TwinInvariants.checkAll(next)).toBe(true);
    expect(next.version).toBe(twin.version + 1);
  });
});
```

**Resultado esperado**: todos os valores vectoriais permanecem em $[0,1]$; `version` incrementa exactamente uma unidade.


## A.12. Cenário de validação CM-12

Este cenário valida comportamento do módulo em condições realistas.

**Entrada sintética**: learner `L-012`, pack `english`, 22 sessões simuladas.

**Procedimento**:
1. Carregar fixture `twin-active.json` com seed `12`.
2. Aplicar evento `session.completed` com score `0.62`.
3. Verificar invariantes INV-M03-01 a INV-M03-05.
4. Comparar snapshot com golden file `snapshots/CM-12.txt`.

```typescript
describe('CM scenario 12', () => {
  it('preserva invariantes após update', async () => {
    const twin = await service.getTwin(learnerId);
    const next = await service.applyEvent(mockSessionEvent(i));
    expect(TwinInvariants.checkAll(next)).toBe(true);
    expect(next.version).toBe(twin.version + 1);
  });
});
```

**Resultado esperado**: todos os valores vectoriais permanecem em $[0,1]$; `version` incrementa exactamente uma unidade.


## A.13. Cenário de validação CM-13

Este cenário valida comportamento do módulo em condições realistas.

**Entrada sintética**: learner `L-013`, pack `english`, 23 sessões simuladas.

**Procedimento**:
1. Carregar fixture `twin-active.json` com seed `13`.
2. Aplicar evento `session.completed` com score `0.63`.
3. Verificar invariantes INV-M03-01 a INV-M03-05.
4. Comparar snapshot com golden file `snapshots/CM-13.txt`.

```typescript
describe('CM scenario 13', () => {
  it('preserva invariantes após update', async () => {
    const twin = await service.getTwin(learnerId);
    const next = await service.applyEvent(mockSessionEvent(i));
    expect(TwinInvariants.checkAll(next)).toBe(true);
    expect(next.version).toBe(twin.version + 1);
  });
});
```

**Resultado esperado**: todos os valores vectoriais permanecem em $[0,1]$; `version` incrementa exactamente uma unidade.


## A.14. Cenário de validação CM-14

Este cenário valida comportamento do módulo em condições realistas.

**Entrada sintética**: learner `L-014`, pack `english`, 24 sessões simuladas.

**Procedimento**:
1. Carregar fixture `twin-active.json` com seed `14`.
2. Aplicar evento `session.completed` com score `0.64`.
3. Verificar invariantes INV-M03-01 a INV-M03-05.
4. Comparar snapshot com golden file `snapshots/CM-14.txt`.

```typescript
describe('CM scenario 14', () => {
  it('preserva invariantes após update', async () => {
    const twin = await service.getTwin(learnerId);
    const next = await service.applyEvent(mockSessionEvent(i));
    expect(TwinInvariants.checkAll(next)).toBe(true);
    expect(next.version).toBe(twin.version + 1);
  });
});
```

**Resultado esperado**: todos os valores vectoriais permanecem em $[0,1]$; `version` incrementa exactamente uma unidade.


## A.15. Cenário de validação CM-15

Este cenário valida comportamento do módulo em condições realistas.

**Entrada sintética**: learner `L-015`, pack `english`, 25 sessões simuladas.

**Procedimento**:
1. Carregar fixture `twin-active.json` com seed `15`.
2. Aplicar evento `session.completed` com score `0.65`.
3. Verificar invariantes INV-M03-01 a INV-M03-05.
4. Comparar snapshot com golden file `snapshots/CM-15.txt`.

```typescript
describe('CM scenario 15', () => {
  it('preserva invariantes após update', async () => {
    const twin = await service.getTwin(learnerId);
    const next = await service.applyEvent(mockSessionEvent(i));
    expect(TwinInvariants.checkAll(next)).toBe(true);
    expect(next.version).toBe(twin.version + 1);
  });
});
```

**Resultado esperado**: todos os valores vectoriais permanecem em $[0,1]$; `version` incrementa exactamente uma unidade.


## A.16. Cenário de validação CM-16

Este cenário valida comportamento do módulo em condições realistas.

**Entrada sintética**: learner `L-016`, pack `english`, 26 sessões simuladas.

**Procedimento**:
1. Carregar fixture `twin-active.json` com seed `16`.
2. Aplicar evento `session.completed` com score `0.66`.
3. Verificar invariantes INV-M03-01 a INV-M03-05.
4. Comparar snapshot com golden file `snapshots/CM-16.txt`.

```typescript
describe('CM scenario 16', () => {
  it('preserva invariantes após update', async () => {
    const twin = await service.getTwin(learnerId);
    const next = await service.applyEvent(mockSessionEvent(i));
    expect(TwinInvariants.checkAll(next)).toBe(true);
    expect(next.version).toBe(twin.version + 1);
  });
});
```

**Resultado esperado**: todos os valores vectoriais permanecem em $[0,1]$; `version` incrementa exactamente uma unidade.


## A.17. Cenário de validação CM-17

Este cenário valida comportamento do módulo em condições realistas.

**Entrada sintética**: learner `L-017`, pack `english`, 27 sessões simuladas.

**Procedimento**:
1. Carregar fixture `twin-active.json` com seed `17`.
2. Aplicar evento `session.completed` com score `0.67`.
3. Verificar invariantes INV-M03-01 a INV-M03-05.
4. Comparar snapshot com golden file `snapshots/CM-17.txt`.

```typescript
describe('CM scenario 17', () => {
  it('preserva invariantes após update', async () => {
    const twin = await service.getTwin(learnerId);
    const next = await service.applyEvent(mockSessionEvent(i));
    expect(TwinInvariants.checkAll(next)).toBe(true);
    expect(next.version).toBe(twin.version + 1);
  });
});
```

**Resultado esperado**: todos os valores vectoriais permanecem em $[0,1]$; `version` incrementa exactamente uma unidade.


## A.18. Cenário de validação CM-18

Este cenário valida comportamento do módulo em condições realistas.

**Entrada sintética**: learner `L-018`, pack `english`, 28 sessões simuladas.

**Procedimento**:
1. Carregar fixture `twin-active.json` com seed `18`.
2. Aplicar evento `session.completed` com score `0.68`.
3. Verificar invariantes INV-M03-01 a INV-M03-05.
4. Comparar snapshot com golden file `snapshots/CM-18.txt`.

```typescript
describe('CM scenario 18', () => {
  it('preserva invariantes após update', async () => {
    const twin = await service.getTwin(learnerId);
    const next = await service.applyEvent(mockSessionEvent(i));
    expect(TwinInvariants.checkAll(next)).toBe(true);
    expect(next.version).toBe(twin.version + 1);
  });
});
```

**Resultado esperado**: todos os valores vectoriais permanecem em $[0,1]$; `version` incrementa exactamente uma unidade.
