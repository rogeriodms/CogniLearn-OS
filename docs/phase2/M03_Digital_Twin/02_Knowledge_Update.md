# M03-02 — Actualização de Conhecimento (Pipeline)

> **Módulo:** M03 · **Fase:** 2 — Engenharia Completa
> **Versão:** 1.0.0 · **Última actualização:** Junho 2025
> **Estado:** 🟢 Especificação de referência para implementação
> **Pacote alvo:** `core/digital-twin/`

---

## 1. Objetivo

Especificar **algoritmos de actualização** do Digital Twin: pipeline event-driven, handlers idempotentes, merge de deltas, aplicação de decay temporal e refresh completo vs incremental.

## 2. Contexto

O twin actualiza-se em resposta a eventos de domínio (M01). Este documento define o **UpdatePipeline** — núcleo de `core/digital-twin/src/application/`.

Herança Fase 1: método monolítico `refresh()` → decomposição em handlers especializados com contrato `TwinUpdateHandler`.

## 3. Design do Pipeline

```mermaid
flowchart TB
    E[Domain Event] --> N[Normalizer]
    N --> D{Dedup eventId?}
    D -->|já processado| SKIP[Skip ack]
    D -->|novo| R[Router]
    R --> H1[SessionHandler]
    R --> H2[AttemptHandler]
    R --> H3[ReviewHandler]
    R --> H4[ReflectionHandler]
    R --> H5[StreakHandler]
    H1 & H2 & H3 & H4 & H5 --> MERGE[DeltaMerger]
    MERGE --> INV[InvariantGuard]
    INV --> DECAY[DecayPass]
    DECAY --> DERIVE[DerivedFields]
    DERIVE --> PERSIST[(SQLite upsert)]
```

| Evento de domínio | Handler | Vetores afectados | Prioridade |
|-------------------|---------|-------------------|------------|
| `session.completed` | `SessionCompletedHandler` | m, l, c, o | Alta |
| `exercise.attempted` | `AttemptHandler` | m, c | Alta |
| `review.completed` | `ReviewCompletedHandler` | m, l | Média |
| `reflection.completed` | `ReflectionHandler` | m, o, i | Média |
| `memory.consolidated` | `ConsolidationHandler` | m, i | Baixa |
| `goal.updated` | `GoalHandler` | o, i | Baixa |
| `streak.updated` | `StreakHandler` | o | Média |
| `pack.explored` | `ExplorationHandler` | i | Baixa |

## 4. Contratos do Pipeline

```typescript
export interface UpdatePipeline {
  process(event: TwinUpdateEvent): Promise<DigitalTwin>;
  refresh(learnerId: LearnerId, trigger: TwinRefreshTrigger): Promise<DigitalTwin>;
}

export interface TwinUpdateHandler {
  readonly eventTypes: readonly TwinUpdateEvent['type'][];
  handle(ctx: HandlerContext, event: TwinUpdateEvent): Promise<VectorDelta>;
}

export interface HandlerContext {
  readonly learnerId: LearnerId;
  readonly current: DigitalTwin;
  readonly clock: Clock;
  readonly conceptGraph: ConceptGraphPort;
}

/** Delta parcial — apenas campos alterados */
export interface VectorDelta {
  mastery?: Partial<MasteryVectorState> & {
    conceptPatches?: Record<ConceptId, Partial<ConceptMastery>>;
  };
  learning?: Partial<LearningVectorState>;
  confidence?: Partial<ConfidenceVectorState> & {
    conceptPatches?: Record<ConceptId, number>;
  };
  motivation?: Partial<MotivationVectorState>;
  interest?: Partial<InterestVectorState>;
  meta?: Partial<TwinMetadata>;
}

export interface ProcessedEventStore {
  hasProcessed(eventId: string): Promise<boolean>;
  markProcessed(eventId: string): Promise<void>;
}
```

## 5. Algoritmo Principal

### 5.1 Pseudocódigo

```
FUNÇÃO process(event):
  SE processedStore.has(event.id): RETORNAR repo.get(event.learnerId)
  twin ← repo.get(event.learnerId)
  delta ← ∅
  PARA CADA handler EM handlers ONDE event.type ∈ handler.eventTypes:
    delta ← mergeDelta(delta, handler.handle(ctx, event))
  twin' ← applyDelta(twin, delta)
  twin' ← applyTemporalDecay(twin', clock.now())
  twin' ← recomputeDerived(twin')
  assertInvariants(twin')
  repo.upsert(twin' com version+1)
  processedStore.mark(event.id)
  EMIT twin.updated
  RETORNAR twin'
```

### 5.2 TypeScript de referência

```typescript
export class DefaultUpdatePipeline implements UpdatePipeline {
  constructor(
    private readonly repo: TwinRepository,
    private readonly handlers: TwinUpdateHandler[],
    private readonly processed: ProcessedEventStore,
    private readonly clock: Clock,
  ) {}

  async process(event: TwinUpdateEvent): Promise<DigitalTwin> {
    const eventId = extractEventId(event);
    if (await this.processed.hasProcessed(eventId)) {
      return this.repo.get(extractLearnerId(event));
    }

    const learnerId = extractLearnerId(event);
    const current = await this.repo.get(learnerId);
    const ctx: HandlerContext = {
      learnerId,
      current,
      clock: this.clock,
      conceptGraph: this.conceptGraph,
    };

    let delta: VectorDelta = {};
    for (const handler of this.handlers) {
      if (!handler.eventTypes.includes(event.type)) continue;
      delta = mergeDelta(delta, await handler.handle(ctx, event));
    }

    let next = applyDelta(current, delta);
    next = applyTemporalDecay(next, this.clock.now());
    next = recomputeDerivedFields(next);
    TwinInvariants.assert(next);

    const saved = await this.repo.upsert({
      ...next,
      version: current.version + 1,
      updatedAt: this.clock.now().toISOString(),
    });

    await this.processed.markProcessed(eventId);
    return saved;
  }
}
```

## 6. Merge de Deltas

```typescript
export function mergeDelta(a: VectorDelta, b: VectorDelta): VectorDelta {
  return {
    mastery: mergeObjects(a.mastery, b.mastery, mergeMasteryPatches),
    learning: { ...a.learning, ...b.learning },
    confidence: mergeObjects(a.confidence, b.confidence, mergeConfPatches),
    motivation: { ...a.motivation, ...b.motivation },
    interest: { ...a.interest, ...b.interest },
    meta: { ...a.meta, ...b.meta },
  };
}

function mergeMasteryPatches(
  a?: VectorDelta['mastery'],
  b?: VectorDelta['mastery'],
): VectorDelta['mastery'] {
  if (!a) return b;
  if (!b) return a;
  return {
    ...a,
    ...b,
    conceptPatches: {
      ...a.conceptPatches,
      ...b.conceptPatches,
    },
  };
}
```

**Regra**: patches de conceito no mesmo evento — último handler vence apenas se `priority` maior; caso contrário, composição aditiva de `level` com clamp.

## 7. Decay Temporal Global

Antes de persistir, aplicar decay a vetores com tempo:

$$
x_k(t) = x_k(t_0) \cdot e^{-\lambda_k \cdot \Delta t}
$$

```typescript
const HALF_LIFE_DAYS = {
  mastery: 45,
  confidence: 30,
  interest: 21,
  motivation: 14,
} as const;

export function applyTemporalDecay(
  twin: DigitalTwin,
  now: Date,
): DigitalTwin {
  const days = daysSince(new Date(twin.updatedAt), now);
  if (days < 0.01) return twin;

  const decayConceptMap = (
    map: Record<ConceptId, number>,
    halfLife: number,
  ): Record<ConceptId, number> => {
    const out: Record<ConceptId, number> = {};
    for (const [id, v] of Object.entries(map)) {
      out[id] = expDecay(v, days, halfLife);
    }
    return out;
  };

  // mastery: decay leve apenas abaixo de 0.8 (simula esquecimento)
  const masteryPatched = patchMasteryDecay(twin.vectors.mastery, days);

  return {
    ...twin,
    vectors: {
      ...twin.vectors,
      mastery: masteryPatched,
      confidence: {
        ...twin.vectors.confidence,
        byConcept: decayConceptMap(
          twin.vectors.confidence.byConcept as Record<ConceptId, number>,
          HALF_LIFE_DAYS.confidence,
        ),
      },
      interest: decayInterest(twin.vectors.interest, days),
      motivation: {
        ...twin.vectors.motivation,
        score: expDecay(
          twin.vectors.motivation.score,
          days,
          HALF_LIFE_DAYS.motivation,
        ),
      },
    },
  };
}
```

## 8. Handler — session.completed

```typescript
export class SessionCompletedHandler implements TwinUpdateHandler {
  readonly eventTypes = ['session.completed'] as const;

  async handle(ctx: HandlerContext, event: TwinUpdateEvent): Promise<VectorDelta> {
    if (event.type !== 'session.completed') return {};
    const p = event.payload;

    const conceptPatches: Record<ConceptId, Partial<ConceptMastery>> = {};
    for (const attempt of p.attempts) {
      const prev = ctx.current.vectors.mastery.byConcept[attempt.conceptId];
      const newLevel = updateMasteryBKT(
        prev?.level ?? 0.1,
        attempt.correct,
        attempt.difficulty,
      );
      conceptPatches[attempt.conceptId] = {
        level: newLevel,
        practiceCount: (prev?.practiceCount ?? 0) + 1,
        lastPracticedAt: ctx.clock.now().toISOString(),
      };
    }

    return {
      mastery: { conceptPatches },
      learning: {
        minutesPerWeek: rollingMinutes(ctx, p.durationMin),
        averageSessionDurationMin: ema(
          ctx.current.vectors.learning.averageSessionDurationMin,
          p.durationMin,
          0.2,
        ),
      },
      confidence: updateConfidenceFromSession(ctx, p),
      motivation: {
        score: ema(ctx.current.vectors.motivation.score, p.engagementScore, 0.3),
      },
      interest: bumpInterestFromTopics(ctx, p.topics),
    };
  }
}
```

## 9. Refresh Completo

```typescript
async refresh(learnerId: LearnerId, trigger: TwinRefreshTrigger): Promise<DigitalTwin> {
  const [memories, sessions, reviews, goals] = await Promise.all([
    this.memoryRepo.findActive(learnerId),
    this.sessionRepo.findRecent(learnerId, 100),
    this.reviewRepo.findByLearner(learnerId),
    this.goalRepo.findByLearner(learnerId),
  ]);

  const current = await this.repo.get(learnerId);
  const vectors = {
    mastery: MasteryComputer.fromSources(sessions, memories),
    learning: LearningComputer.fromSessions(sessions),
    confidence: ConfidenceComputer.fromSessions(sessions, memories),
    motivation: MotivationComputer.fromSessions(sessions, goals),
    interest: InterestComputer.fromMemories(memories, sessions),
  };

  const twin = recomputeDerivedFields({
    ...current,
    vectors,
    version: current.version + 1,
    updatedAt: this.clock.now().toISOString(),
    meta: {
      ...current.meta,
      lastConsolidationAt: this.clock.now().toISOString(),
      dataQualityScore: assessDataQuality({ ...current, vectors }),
    },
  });

  return this.repo.upsert(twin);
}
```

## 10. Tabelas de Decisão

| Evento | Incremental | Refresh |
|--------|-------------|---------|
| exercise.attempted | ✅ | ❌ |
| session.completed | ✅ | ❌ |
| consolidation.complete | Parcial | ✅ recomendado |
| schema migration | ❌ | ✅ obrigatório |
| integrity check fail | ❌ | ✅ obrigatório |

| Conflito de patch | Resolução |
|-------------------|-----------|
| Mesmo conceptId, mesmo evento | Maior `handler.priority` |
| level delta + decay | Aplicar delta antes decay |
| global vs byConcept | Recalcular global após patches |

## 11. Invariantes

| ID | Invariante |
|----|------------|
| INV-M03-U01 | `process` idempotente por `eventId` |
| INV-M03-U02 | `version` incrementa uma vez por evento novo |
| INV-M03-U03 | Decay aplicado uma vez por persist |
| INV-M03-U04 | Handlers não acedem a SQLite directamente |
| INV-M03-U05 | `mergeDelta` comutativo para handlers distintos |

## 12. Critérios de Aceite

| ID | Critério |
|----|----------|
| AC-M03-02-01 | Pipeline processa 6 tipos de evento |
| AC-M03-02-02 | Reprocessar mesmo eventId não altera version |
| AC-M03-02-03 | Decay reduz motivation após 7d idle |
| AC-M03-02-04 | refresh reproduz incremental após N eventos |
| AC-M03-02-05 | SessionHandler actualiza ≥1 concept patch |
| AC-M03-02-06 | Latência P95 process < 200ms (fixture) |

## 13. Referências

- [01_Cognitive_Model](./01_Cognitive_Model.md)
- [03–07 Vetores](./03_Mastery_Vector.md)
- [M04 Memory Engine](../M04_Memory_Engine/00_README.md)
- [M01 Domain Events](../M01_Domain_Model/04_Domain_Events.md)

## A.1. Cenário de validação KU-01

Este cenário valida comportamento do módulo em condições realistas.

**Entrada sintética**: learner `L-001`, pack `english`, 11 sessões simuladas.

**Procedimento**:
1. Carregar fixture `twin-active.json` com seed `1`.
2. Aplicar evento `session.completed` com score `0.51`.
3. Verificar invariantes INV-M03-01 a INV-M03-05.
4. Comparar snapshot com golden file `snapshots/KU-01.txt`.

```typescript
describe('KU scenario 1', () => {
  it('preserva invariantes após update', async () => {
    const twin = await service.getTwin(learnerId);
    const next = await service.applyEvent(mockSessionEvent(i));
    expect(TwinInvariants.checkAll(next)).toBe(true);
    expect(next.version).toBe(twin.version + 1);
  });
});
```

**Resultado esperado**: todos os valores vectoriais permanecem em $[0,1]$; `version` incrementa exactamente uma unidade.


## A.2. Cenário de validação KU-02

Este cenário valida comportamento do módulo em condições realistas.

**Entrada sintética**: learner `L-002`, pack `english`, 12 sessões simuladas.

**Procedimento**:
1. Carregar fixture `twin-active.json` com seed `2`.
2. Aplicar evento `session.completed` com score `0.52`.
3. Verificar invariantes INV-M03-01 a INV-M03-05.
4. Comparar snapshot com golden file `snapshots/KU-02.txt`.

```typescript
describe('KU scenario 2', () => {
  it('preserva invariantes após update', async () => {
    const twin = await service.getTwin(learnerId);
    const next = await service.applyEvent(mockSessionEvent(i));
    expect(TwinInvariants.checkAll(next)).toBe(true);
    expect(next.version).toBe(twin.version + 1);
  });
});
```

**Resultado esperado**: todos os valores vectoriais permanecem em $[0,1]$; `version` incrementa exactamente uma unidade.


## A.3. Cenário de validação KU-03

Este cenário valida comportamento do módulo em condições realistas.

**Entrada sintética**: learner `L-003`, pack `english`, 13 sessões simuladas.

**Procedimento**:
1. Carregar fixture `twin-active.json` com seed `3`.
2. Aplicar evento `session.completed` com score `0.53`.
3. Verificar invariantes INV-M03-01 a INV-M03-05.
4. Comparar snapshot com golden file `snapshots/KU-03.txt`.

```typescript
describe('KU scenario 3', () => {
  it('preserva invariantes após update', async () => {
    const twin = await service.getTwin(learnerId);
    const next = await service.applyEvent(mockSessionEvent(i));
    expect(TwinInvariants.checkAll(next)).toBe(true);
    expect(next.version).toBe(twin.version + 1);
  });
});
```

**Resultado esperado**: todos os valores vectoriais permanecem em $[0,1]$; `version` incrementa exactamente uma unidade.


## A.4. Cenário de validação KU-04

Este cenário valida comportamento do módulo em condições realistas.

**Entrada sintética**: learner `L-004`, pack `english`, 14 sessões simuladas.

**Procedimento**:
1. Carregar fixture `twin-active.json` com seed `4`.
2. Aplicar evento `session.completed` com score `0.54`.
3. Verificar invariantes INV-M03-01 a INV-M03-05.
4. Comparar snapshot com golden file `snapshots/KU-04.txt`.

```typescript
describe('KU scenario 4', () => {
  it('preserva invariantes após update', async () => {
    const twin = await service.getTwin(learnerId);
    const next = await service.applyEvent(mockSessionEvent(i));
    expect(TwinInvariants.checkAll(next)).toBe(true);
    expect(next.version).toBe(twin.version + 1);
  });
});
```

**Resultado esperado**: todos os valores vectoriais permanecem em $[0,1]$; `version` incrementa exactamente uma unidade.


## A.5. Cenário de validação KU-05

Este cenário valida comportamento do módulo em condições realistas.

**Entrada sintética**: learner `L-005`, pack `english`, 15 sessões simuladas.

**Procedimento**:
1. Carregar fixture `twin-active.json` com seed `5`.
2. Aplicar evento `session.completed` com score `0.55`.
3. Verificar invariantes INV-M03-01 a INV-M03-05.
4. Comparar snapshot com golden file `snapshots/KU-05.txt`.

```typescript
describe('KU scenario 5', () => {
  it('preserva invariantes após update', async () => {
    const twin = await service.getTwin(learnerId);
    const next = await service.applyEvent(mockSessionEvent(i));
    expect(TwinInvariants.checkAll(next)).toBe(true);
    expect(next.version).toBe(twin.version + 1);
  });
});
```

**Resultado esperado**: todos os valores vectoriais permanecem em $[0,1]$; `version` incrementa exactamente uma unidade.


## A.6. Cenário de validação KU-06

Este cenário valida comportamento do módulo em condições realistas.

**Entrada sintética**: learner `L-006`, pack `english`, 16 sessões simuladas.

**Procedimento**:
1. Carregar fixture `twin-active.json` com seed `6`.
2. Aplicar evento `session.completed` com score `0.56`.
3. Verificar invariantes INV-M03-01 a INV-M03-05.
4. Comparar snapshot com golden file `snapshots/KU-06.txt`.

```typescript
describe('KU scenario 6', () => {
  it('preserva invariantes após update', async () => {
    const twin = await service.getTwin(learnerId);
    const next = await service.applyEvent(mockSessionEvent(i));
    expect(TwinInvariants.checkAll(next)).toBe(true);
    expect(next.version).toBe(twin.version + 1);
  });
});
```

**Resultado esperado**: todos os valores vectoriais permanecem em $[0,1]$; `version` incrementa exactamente uma unidade.


## A.7. Cenário de validação KU-07

Este cenário valida comportamento do módulo em condições realistas.

**Entrada sintética**: learner `L-007`, pack `english`, 17 sessões simuladas.

**Procedimento**:
1. Carregar fixture `twin-active.json` com seed `7`.
2. Aplicar evento `session.completed` com score `0.57`.
3. Verificar invariantes INV-M03-01 a INV-M03-05.
4. Comparar snapshot com golden file `snapshots/KU-07.txt`.

```typescript
describe('KU scenario 7', () => {
  it('preserva invariantes após update', async () => {
    const twin = await service.getTwin(learnerId);
    const next = await service.applyEvent(mockSessionEvent(i));
    expect(TwinInvariants.checkAll(next)).toBe(true);
    expect(next.version).toBe(twin.version + 1);
  });
});
```

**Resultado esperado**: todos os valores vectoriais permanecem em $[0,1]$; `version` incrementa exactamente uma unidade.


## A.8. Cenário de validação KU-08

Este cenário valida comportamento do módulo em condições realistas.

**Entrada sintética**: learner `L-008`, pack `english`, 18 sessões simuladas.

**Procedimento**:
1. Carregar fixture `twin-active.json` com seed `8`.
2. Aplicar evento `session.completed` com score `0.58`.
3. Verificar invariantes INV-M03-01 a INV-M03-05.
4. Comparar snapshot com golden file `snapshots/KU-08.txt`.

```typescript
describe('KU scenario 8', () => {
  it('preserva invariantes após update', async () => {
    const twin = await service.getTwin(learnerId);
    const next = await service.applyEvent(mockSessionEvent(i));
    expect(TwinInvariants.checkAll(next)).toBe(true);
    expect(next.version).toBe(twin.version + 1);
  });
});
```

**Resultado esperado**: todos os valores vectoriais permanecem em $[0,1]$; `version` incrementa exactamente uma unidade.


## A.9. Cenário de validação KU-09

Este cenário valida comportamento do módulo em condições realistas.

**Entrada sintética**: learner `L-009`, pack `english`, 19 sessões simuladas.

**Procedimento**:
1. Carregar fixture `twin-active.json` com seed `9`.
2. Aplicar evento `session.completed` com score `0.59`.
3. Verificar invariantes INV-M03-01 a INV-M03-05.
4. Comparar snapshot com golden file `snapshots/KU-09.txt`.

```typescript
describe('KU scenario 9', () => {
  it('preserva invariantes após update', async () => {
    const twin = await service.getTwin(learnerId);
    const next = await service.applyEvent(mockSessionEvent(i));
    expect(TwinInvariants.checkAll(next)).toBe(true);
    expect(next.version).toBe(twin.version + 1);
  });
});
```

**Resultado esperado**: todos os valores vectoriais permanecem em $[0,1]$; `version` incrementa exactamente uma unidade.


## A.10. Cenário de validação KU-10

Este cenário valida comportamento do módulo em condições realistas.

**Entrada sintética**: learner `L-010`, pack `english`, 20 sessões simuladas.

**Procedimento**:
1. Carregar fixture `twin-active.json` com seed `10`.
2. Aplicar evento `session.completed` com score `0.60`.
3. Verificar invariantes INV-M03-01 a INV-M03-05.
4. Comparar snapshot com golden file `snapshots/KU-10.txt`.

```typescript
describe('KU scenario 10', () => {
  it('preserva invariantes após update', async () => {
    const twin = await service.getTwin(learnerId);
    const next = await service.applyEvent(mockSessionEvent(i));
    expect(TwinInvariants.checkAll(next)).toBe(true);
    expect(next.version).toBe(twin.version + 1);
  });
});
```

**Resultado esperado**: todos os valores vectoriais permanecem em $[0,1]$; `version` incrementa exactamente uma unidade.


## A.11. Cenário de validação KU-11

Este cenário valida comportamento do módulo em condições realistas.

**Entrada sintética**: learner `L-011`, pack `english`, 21 sessões simuladas.

**Procedimento**:
1. Carregar fixture `twin-active.json` com seed `11`.
2. Aplicar evento `session.completed` com score `0.61`.
3. Verificar invariantes INV-M03-01 a INV-M03-05.
4. Comparar snapshot com golden file `snapshots/KU-11.txt`.

```typescript
describe('KU scenario 11', () => {
  it('preserva invariantes após update', async () => {
    const twin = await service.getTwin(learnerId);
    const next = await service.applyEvent(mockSessionEvent(i));
    expect(TwinInvariants.checkAll(next)).toBe(true);
    expect(next.version).toBe(twin.version + 1);
  });
});
```

**Resultado esperado**: todos os valores vectoriais permanecem em $[0,1]$; `version` incrementa exactamente uma unidade.


## A.12. Cenário de validação KU-12

Este cenário valida comportamento do módulo em condições realistas.

**Entrada sintética**: learner `L-012`, pack `english`, 22 sessões simuladas.

**Procedimento**:
1. Carregar fixture `twin-active.json` com seed `12`.
2. Aplicar evento `session.completed` com score `0.62`.
3. Verificar invariantes INV-M03-01 a INV-M03-05.
4. Comparar snapshot com golden file `snapshots/KU-12.txt`.

```typescript
describe('KU scenario 12', () => {
  it('preserva invariantes após update', async () => {
    const twin = await service.getTwin(learnerId);
    const next = await service.applyEvent(mockSessionEvent(i));
    expect(TwinInvariants.checkAll(next)).toBe(true);
    expect(next.version).toBe(twin.version + 1);
  });
});
```

**Resultado esperado**: todos os valores vectoriais permanecem em $[0,1]$; `version` incrementa exactamente uma unidade.


## A.13. Cenário de validação KU-13

Este cenário valida comportamento do módulo em condições realistas.

**Entrada sintética**: learner `L-013`, pack `english`, 23 sessões simuladas.

**Procedimento**:
1. Carregar fixture `twin-active.json` com seed `13`.
2. Aplicar evento `session.completed` com score `0.63`.
3. Verificar invariantes INV-M03-01 a INV-M03-05.
4. Comparar snapshot com golden file `snapshots/KU-13.txt`.

```typescript
describe('KU scenario 13', () => {
  it('preserva invariantes após update', async () => {
    const twin = await service.getTwin(learnerId);
    const next = await service.applyEvent(mockSessionEvent(i));
    expect(TwinInvariants.checkAll(next)).toBe(true);
    expect(next.version).toBe(twin.version + 1);
  });
});
```

**Resultado esperado**: todos os valores vectoriais permanecem em $[0,1]$; `version` incrementa exactamente uma unidade.


## A.14. Cenário de validação KU-14

Este cenário valida comportamento do módulo em condições realistas.

**Entrada sintética**: learner `L-014`, pack `english`, 24 sessões simuladas.

**Procedimento**:
1. Carregar fixture `twin-active.json` com seed `14`.
2. Aplicar evento `session.completed` com score `0.64`.
3. Verificar invariantes INV-M03-01 a INV-M03-05.
4. Comparar snapshot com golden file `snapshots/KU-14.txt`.

```typescript
describe('KU scenario 14', () => {
  it('preserva invariantes após update', async () => {
    const twin = await service.getTwin(learnerId);
    const next = await service.applyEvent(mockSessionEvent(i));
    expect(TwinInvariants.checkAll(next)).toBe(true);
    expect(next.version).toBe(twin.version + 1);
  });
});
```

**Resultado esperado**: todos os valores vectoriais permanecem em $[0,1]$; `version` incrementa exactamente uma unidade.


## A.15. Cenário de validação KU-15

Este cenário valida comportamento do módulo em condições realistas.

**Entrada sintética**: learner `L-015`, pack `english`, 25 sessões simuladas.

**Procedimento**:
1. Carregar fixture `twin-active.json` com seed `15`.
2. Aplicar evento `session.completed` com score `0.65`.
3. Verificar invariantes INV-M03-01 a INV-M03-05.
4. Comparar snapshot com golden file `snapshots/KU-15.txt`.

```typescript
describe('KU scenario 15', () => {
  it('preserva invariantes após update', async () => {
    const twin = await service.getTwin(learnerId);
    const next = await service.applyEvent(mockSessionEvent(i));
    expect(TwinInvariants.checkAll(next)).toBe(true);
    expect(next.version).toBe(twin.version + 1);
  });
});
```

**Resultado esperado**: todos os valores vectoriais permanecem em $[0,1]$; `version` incrementa exactamente uma unidade.


## A.16. Cenário de validação KU-16

Este cenário valida comportamento do módulo em condições realistas.

**Entrada sintética**: learner `L-016`, pack `english`, 26 sessões simuladas.

**Procedimento**:
1. Carregar fixture `twin-active.json` com seed `16`.
2. Aplicar evento `session.completed` com score `0.66`.
3. Verificar invariantes INV-M03-01 a INV-M03-05.
4. Comparar snapshot com golden file `snapshots/KU-16.txt`.

```typescript
describe('KU scenario 16', () => {
  it('preserva invariantes após update', async () => {
    const twin = await service.getTwin(learnerId);
    const next = await service.applyEvent(mockSessionEvent(i));
    expect(TwinInvariants.checkAll(next)).toBe(true);
    expect(next.version).toBe(twin.version + 1);
  });
});
```

**Resultado esperado**: todos os valores vectoriais permanecem em $[0,1]$; `version` incrementa exactamente uma unidade.


## A.17. Cenário de validação KU-17

Este cenário valida comportamento do módulo em condições realistas.

**Entrada sintética**: learner `L-017`, pack `english`, 27 sessões simuladas.

**Procedimento**:
1. Carregar fixture `twin-active.json` com seed `17`.
2. Aplicar evento `session.completed` com score `0.67`.
3. Verificar invariantes INV-M03-01 a INV-M03-05.
4. Comparar snapshot com golden file `snapshots/KU-17.txt`.

```typescript
describe('KU scenario 17', () => {
  it('preserva invariantes após update', async () => {
    const twin = await service.getTwin(learnerId);
    const next = await service.applyEvent(mockSessionEvent(i));
    expect(TwinInvariants.checkAll(next)).toBe(true);
    expect(next.version).toBe(twin.version + 1);
  });
});
```

**Resultado esperado**: todos os valores vectoriais permanecem em $[0,1]$; `version` incrementa exactamente uma unidade.


## A.18. Cenário de validação KU-18

Este cenário valida comportamento do módulo em condições realistas.

**Entrada sintética**: learner `L-018`, pack `english`, 28 sessões simuladas.

**Procedimento**:
1. Carregar fixture `twin-active.json` com seed `18`.
2. Aplicar evento `session.completed` com score `0.68`.
3. Verificar invariantes INV-M03-01 a INV-M03-05.
4. Comparar snapshot com golden file `snapshots/KU-18.txt`.

```typescript
describe('KU scenario 18', () => {
  it('preserva invariantes após update', async () => {
    const twin = await service.getTwin(learnerId);
    const next = await service.applyEvent(mockSessionEvent(i));
    expect(TwinInvariants.checkAll(next)).toBe(true);
    expect(next.version).toBe(twin.version + 1);
  });
});
```

**Resultado esperado**: todos os valores vectoriais permanecem em $[0,1]$; `version` incrementa exactamente uma unidade.


## A.19. Cenário de validação KU-19

Este cenário valida comportamento do módulo em condições realistas.

**Entrada sintética**: learner `L-019`, pack `english`, 29 sessões simuladas.

**Procedimento**:
1. Carregar fixture `twin-active.json` com seed `19`.
2. Aplicar evento `session.completed` com score `0.69`.
3. Verificar invariantes INV-M03-01 a INV-M03-05.
4. Comparar snapshot com golden file `snapshots/KU-19.txt`.

```typescript
describe('KU scenario 19', () => {
  it('preserva invariantes após update', async () => {
    const twin = await service.getTwin(learnerId);
    const next = await service.applyEvent(mockSessionEvent(i));
    expect(TwinInvariants.checkAll(next)).toBe(true);
    expect(next.version).toBe(twin.version + 1);
  });
});
```

**Resultado esperado**: todos os valores vectoriais permanecem em $[0,1]$; `version` incrementa exactamente uma unidade.


## A.20. Cenário de validação KU-20

Este cenário valida comportamento do módulo em condições realistas.

**Entrada sintética**: learner `L-020`, pack `english`, 30 sessões simuladas.

**Procedimento**:
1. Carregar fixture `twin-active.json` com seed `20`.
2. Aplicar evento `session.completed` com score `0.70`.
3. Verificar invariantes INV-M03-01 a INV-M03-05.
4. Comparar snapshot com golden file `snapshots/KU-20.txt`.

```typescript
describe('KU scenario 20', () => {
  it('preserva invariantes após update', async () => {
    const twin = await service.getTwin(learnerId);
    const next = await service.applyEvent(mockSessionEvent(i));
    expect(TwinInvariants.checkAll(next)).toBe(true);
    expect(next.version).toBe(twin.version + 1);
  });
});
```

**Resultado esperado**: todos os valores vectoriais permanecem em $[0,1]$; `version` incrementa exactamente uma unidade.
