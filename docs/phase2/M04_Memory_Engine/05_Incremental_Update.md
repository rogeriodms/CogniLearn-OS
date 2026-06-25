# M04-05 — Actualização Incremental (Event Sourcing Leve)

> **Documento:** 05_Incremental_Update.md  
> **Módulo:** `core/memory-engine/src/events/`  
> **Tabela:** `memory_events` (M02)  
> **Padrão:** Event sourcing leve (não CQRS completo)

---

## 1. Objetivo

Garantir que **toda mutação** no estado de memórias seja registada num log append-only (`memory_events`), com projeção síncrona em `memories`, suporte a replay para auditoria/recovery e compacção após 90 dias.

### Princípios

| Princípio | Descrição |
|-----------|-----------|
| Append-only | Eventos nunca UPDATE/DELETE |
| Projeção síncrona | `memories` sempre consistente pós-transacção |
| Sequência por learner | Ordenação total garantida |
| Idempotência ingest | `correlationId` dedup 24h |
| Compacção segura | Snapshots + arquivo eventos antigos |

---

## 2. Contexto

Fase 1 usava apenas `updated_at`. Fase 2 (M02) introduz `memory_events` explícito, alinhado com analytics event sourcing leve (Part 9).

### 2.1 Porquê event sourcing leve (não full)

| Full ES | Leve (M04) |
|---------|------------|
| Estado só via replay | Projeção `memories` é source of truth para reads |
| Snapshots obrigatórios | Snapshots opcionais para compacção |
| Replay em produção | Replay só audit/dev/recovery |

### Referências

- [01_Consolidation.md](./01_Consolidation.md) — emite múltiplos eventos por run
- [02_Intelligent_Forgetting.md](./02_Intelligent_Forgetting.md) — `forgetting.applied`
- [04_Semantic_Relations.md](./04_Semantic_Relations.md) — `memory.relation_*`
- [M02/00_README.md](../M02_SQLite_Design/00_README.md)
- [Part8/02_SQLite_Schema.md](../../CogniLearnOS_Part8_Data_Layer/02_SQLite_Schema.md)

---

## 3. Design

```mermaid
sequenceDiagram
    participant S as Domain Service
    participant ES as MemoryEventStore
    participant P as Projector
    participant DB as memories
    participant LOG as memory_events

    S->>ES: append(event) within TX
    ES->>LOG: INSERT (sequence++)
    ES->>P: project(event)
    P->>DB: UPSERT/PATCH
    Note over S,DB: Commit atómico
```

```mermaid
flowchart LR
    subgraph Write
        A[Command] --> B[Validate]
        B --> C[Build Event]
        C --> D[Append]
        D --> E[Project]
    end
    subgraph Read
        F[Query] --> G[memories table]
    end
    subgraph Audit
        H[Replay] --> LOG[(memory_events)]
        H --> I[Reconstructed State]
    end
```

---

## 4. TypeScript — Modelo de eventos

```typescript
export type MemoryDomainEventType =
  | 'memory.created'
  | 'memory.updated'
  | 'memory.merged'
  | 'memory.archived'
  | 'memory.accessed'
  | 'memory.relation_added'
  | 'memory.relation_removed'
  | 'consolidation.completed'
  | 'forgetting.applied';

export interface MemoryDomainEvent<T extends MemoryDomainEventType = MemoryDomainEventType> {
  id: string;
  learnerId: string;
  aggregateId: string;
  type: T;
  payload: EventPayloadMap[T];
  sequence: number;
  causationId?: string;
  correlationId?: string;
  occurredAt: number;
}

export interface EventPayloadMap {
  'memory.created': MemoryCreatedPayload;
  'memory.updated': MemoryUpdatedPayload;
  'memory.merged': MemoryMergedPayload;
  'memory.archived': MemoryArchivedPayload;
  'memory.accessed': MemoryAccessedPayload;
  'memory.relation_added': RelationAddedPayload;
  'memory.relation_removed': RelationRemovedPayload;
  'consolidation.completed': ConsolidationCompletedPayload;
  'forgetting.applied': ForgettingAppliedPayload;
}
```

### 4.1 Payloads detalhados

```typescript
export interface MemoryCreatedPayload {
  schemaVersion: 1;
  memory: MemoryRecord;  // snapshot completo no create
}

export interface MemoryUpdatedPayload {
  schemaVersion: 1;
  memoryId: string;
  patch: Partial<MemoryRecord>;
  previousValues: Partial<MemoryRecord>;
  reason: UpdateReason;
}

export type UpdateReason =
  | 'consolidation_decay'
  | 'consolidation_merge'
  | 'forgetting'
  | 'recovery_access'
  | 'exercise_feedback'
  | 'manual';

export interface MemoryMergedPayload {
  schemaVersion: 1;
  targetId: string;
  sourceIds: string[];
  mergedSnapshot: MemoryRecord;
}

export interface MemoryArchivedPayload {
  schemaVersion: 1;
  memoryId: string;
  previousStatus: MemoryStatus;
  reason: 'low_importance' | 'conflict_loser' | 'manual' | 'retention_policy';
}

export interface MemoryAccessedPayload {
  schemaVersion: 1;
  memoryId: string;
  accessContext: 'query' | 'recovery' | 'agent_context' | 'ui';
  cueTypes?: string[];
}

export interface ConsolidationCompletedPayload {
  schemaVersion: 1;
  runId: string;
  metrics: ConsolidationMetrics;
  trigger: ConsolidationTrigger;
}
```

---

## 5. DDL SQLite

```sql
CREATE TABLE IF NOT EXISTS memory_events (
  id TEXT PRIMARY KEY,
  learner_id TEXT NOT NULL,
  aggregate_id TEXT NOT NULL,
  type TEXT NOT NULL,
  payload TEXT NOT NULL,
  sequence INTEGER NOT NULL,
  causation_id TEXT,
  correlation_id TEXT,
  occurred_at INTEGER NOT NULL,

  FOREIGN KEY (learner_id) REFERENCES learners(id) ON DELETE CASCADE
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_memory_events_sequence
  ON memory_events (learner_id, sequence);

CREATE INDEX IF NOT EXISTS idx_memory_events_aggregate
  ON memory_events (learner_id, aggregate_id, sequence);

CREATE INDEX IF NOT EXISTS idx_memory_events_correlation
  ON memory_events (learner_id, correlation_id)
  WHERE correlation_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_memory_events_type_time
  ON memory_events (learner_id, type, occurred_at DESC);

-- Trigger imutabilidade
CREATE TRIGGER IF NOT EXISTS trg_memory_events_no_update
BEFORE UPDATE ON memory_events
BEGIN
  SELECT RAISE(ABORT, 'memory_events is append-only');
END;

CREATE TRIGGER IF NOT EXISTS trg_memory_events_no_delete
BEFORE DELETE ON memory_events
BEGIN
  SELECT RAISE(ABORT, 'memory_events is append-only');
END;
```

---

## 6. MemoryEventStore — implementação

```typescript
export class MemoryEventStore {
  constructor(
    private readonly db: Database,
    private readonly projector: MemoryProjector,
    private readonly sequenceRepo: SequenceRepository,
  ) {}

  async append(tx: Transaction, event: Omit<MemoryDomainEvent, 'sequence'>): Promise<MemoryDomainEvent> {
    const sequence = await this.sequenceRepo.next(tx, event.learnerId);
    const full: MemoryDomainEvent = { ...event, sequence };

    await tx.insert(memoryEvents).values({
      id: full.id,
      learnerId: full.learnerId,
      aggregateId: full.aggregateId,
      type: full.type,
      payload: JSON.stringify(full.payload),
      sequence: full.sequence,
      causationId: full.causationId ?? null,
      correlationId: full.correlationId ?? null,
      occurredAt: full.occurredAt,
    });

    await this.projector.apply(tx, full);
    return full;
  }

  async stream(
    learnerId: string,
    fromSequence = 0,
    limit = 100,
  ): Promise<MemoryDomainEvent[]> {
    const rows = await this.db
      .select()
      .from(memoryEvents)
      .where(and(eq(memoryEvents.learnerId, learnerId), gt(memoryEvents.sequence, fromSequence)))
      .orderBy(asc(memoryEvents.sequence))
      .limit(limit);
    return rows.map(deserializeEvent);
  }
}
```

---

## 7. Projector — reducers por tipo

```typescript
export class MemoryProjector {
  async apply(tx: Transaction, event: MemoryDomainEvent): Promise<void> {
    const handler = HANDLERS[event.type];
    if (!handler) throw new Error(`Unknown event type: ${event.type}`);
    await handler(tx, event);
  }
}

const HANDLERS: Record<MemoryDomainEventType, ProjectorFn> = {
  'memory.created': async (tx, e) => {
    const p = e.payload as MemoryCreatedPayload;
    await tx.insert(memories).values(toRow(p.memory));
  },
  'memory.updated': async (tx, e) => {
    const p = e.payload as MemoryUpdatedPayload;
    await tx.update(memories).set(patchToRow(p.patch)).where(eq(memories.id, p.memoryId));
  },
  'memory.merged': async (tx, e) => {
    const p = e.payload as MemoryMergedPayload;
    for (const sid of p.sourceIds) {
      await tx.update(memories).set({ status: 'merged', updatedAt: e.occurredAt })
        .where(eq(memories.id, sid));
    }
    await tx.update(memories).set(toRow(p.mergedSnapshot)).where(eq(memories.id, p.targetId));
  },
  'memory.archived': async (tx, e) => {
    const p = e.payload as MemoryArchivedPayload;
    await tx.update(memories).set({ status: 'archived', updatedAt: e.occurredAt })
      .where(eq(memories.id, p.memoryId));
  },
  'memory.accessed': async (tx, e) => {
    const p = e.payload as MemoryAccessedPayload;
    await tx.update(memories).set({
      lastAccessedAt: e.occurredAt,
      accessCount: sql`access_count + 1`,
    }).where(eq(memories.id, p.memoryId));
  },
  'memory.relation_added': async (_tx, _e) => { /* relations table via RelationGraphService */ },
  'memory.relation_removed': async (_tx, _e) => { /* idem */ },
  'consolidation.completed': async (_tx, _e) => { /* consolidation_runs — ver 01 */ },
  'forgetting.applied': async (_tx, _e) => { /* métricas opcionais */ },
};
```

---

## 8. Algoritmo — Replay

```
ALGORITMO Replay(learnerId, fromSequence=0)
  1. events ← stream(learnerId, fromSequence, limit=∞)
  2. state ← Map<memoryId, MemoryRecord>
  3. PARA CADA event EM events (ordenado por sequence):
       state ← reducer(state, event)
  4. RETORNAR Array.from(state.values())
```

```typescript
export function foldEvents(events: MemoryDomainEvent[]): Map<string, MemoryRecord> {
  const state = new Map<string, MemoryRecord>();
  for (const e of events) {
    switch (e.type) {
      case 'memory.created': {
        const p = e.payload as MemoryCreatedPayload;
        state.set(p.memory.id, p.memory);
        break;
      }
      case 'memory.updated': {
        const p = e.payload as MemoryUpdatedPayload;
        const cur = state.get(p.memoryId);
        if (cur) state.set(p.memoryId, { ...cur, ...p.patch });
        break;
      }
      case 'memory.archived': {
        const p = e.payload as MemoryArchivedPayload;
        const cur = state.get(p.memoryId);
        if (cur) state.set(p.memoryId, { ...cur, status: 'archived' });
        break;
      }
      // ... demais tipos
    }
  }
  return state;
}
```

---

## 9. Compacção

| Política | Valor |
|----------|-------|
| Retenção eventos | 90 dias |
| Snapshot interval | cada 1000 eventos / learner |
| Compactação | DELETE eventos < snapshot.sequence (após backup snapshot) |

```
ALGORITMO Compact(learnerId)
  1. SE eventCount < threshold: RETORNAR
  2. snapshot ← buildSnapshot(learnerId)  // estado actual memories
  3. persistSnapshot(learnerId, snapshot, lastSequence)
  4. DELETE FROM memory_events WHERE learner_id=? AND sequence <= lastSequence
     EXCEPTO últimos 7 dias (safety window)
```

---

## 10. Tabela de decisão — qual evento emitir

| Operação | Evento | aggregateId |
|----------|--------|-------------|
| INSERT memória | memory.created | memory.id |
| PATCH campos | memory.updated | memory.id |
| Merge dupes | memory.merged | target.id |
| status→archived | memory.archived | memory.id |
| Recovery hit | memory.accessed | memory.id |
| Nova aresta | memory.relation_added | relation.id |
| Fim consolidate | consolidation.completed | runId |
| Nightly forgetting | forgetting.applied | learnerId |

---

## 11. Invariantes (INV-M04-05)

| ID | Invariante | Enforcement |
|----|------------|-------------|
| INV-M04-05-01 | Todo UPDATE memories tem evento | repository wrapper |
| INV-M04-05-02 | sequence único por learner | UNIQUE index |
| INV-M04-05-03 | Eventos imutáveis | triggers |
| INV-M04-05-04 | append + project atómico | transaction |
| INV-M04-05-05 | payload schemaVersion presente | zod parse |
| INV-M04-05-06 | replay(state) ≡ memories | property test |

---

## 12. Critérios de aceitação (AC-M04-05)

| ID | Descrição | Verificação |
|----|-----------|-------------|
| AC-M04-05-01 | UPDATE gera memory.updated | integration |
| AC-M04-05-02 | replay == DB state | property test 100 random |
| AC-M04-05-03 | sequence monotónico concurrent | stress 10 writers |
| AC-M04-05-04 | triggers bloqueiam DELETE | SQL test |
| AC-M04-05-05 | compact preserva 90d | migration fixture |
| AC-M04-05-06 | correlationId dedup ingest | duplicate ingest test |
| AC-M04-05-07 | getEvents cursor pagination | API test |
| AC-M04-05-08 | causationId chain intact | audit query |

---

## 13. API getEvents

```typescript
export interface EventStreamRequest {
  learnerId: string;
  fromSequence?: number;
  limit?: number;
  types?: MemoryDomainEventType[];
}

export interface EventStreamPage {
  events: MemoryDomainEvent[];
  nextSequence: number | null;
  hasMore: boolean;
}
```

---

## 14. Integração transversal

| Módulo | Uso do event store |
|--------|-------------------|
| IngestService | memory.created |
| ConsolidationOrchestrator | updated, merged, archived, consolidation.completed |
| ForgettingEngine | updated, archived, forgetting.applied |
| RecoveryService | memory.accessed |
| RelationGraphService | relation_added/removed |
| Analytics | subscribe stream |

---

*Event log — auditabilidade sem sacrificar latência de leitura.*


## Apêndice C.1 — Payload schema evento #1

Cada payload inclui `schemaVersion: 1` para migrações futuras. Ao incrementar versão:

1. Adicionar reducer v2 coexistindo com v1 em replay.
2. Nunca alterar eventos históricos.
3. Teste `replay_mixed_versions_1` obrigatório.

```typescript
function migratePayloadV1(raw: unknown): MemoryUpdatedPayload {
  const base = parseV1(raw);
  return { ...base, schemaVersion: 1 };
}
```


## Apêndice C.2 — Payload schema evento #2

Cada payload inclui `schemaVersion: 1` para migrações futuras. Ao incrementar versão:

1. Adicionar reducer v2 coexistindo com v1 em replay.
2. Nunca alterar eventos históricos.
3. Teste `replay_mixed_versions_2` obrigatório.

```typescript
function migratePayloadV2(raw: unknown): MemoryUpdatedPayload {
  const base = parseV1(raw);
  return { ...base, schemaVersion: 1 };
}
```


## Apêndice C.3 — Payload schema evento #3

Cada payload inclui `schemaVersion: 1` para migrações futuras. Ao incrementar versão:

1. Adicionar reducer v2 coexistindo com v1 em replay.
2. Nunca alterar eventos históricos.
3. Teste `replay_mixed_versions_3` obrigatório.

```typescript
function migratePayloadV3(raw: unknown): MemoryUpdatedPayload {
  const base = parseV1(raw);
  return { ...base, schemaVersion: 1 };
}
```


## Apêndice C.4 — Payload schema evento #4

Cada payload inclui `schemaVersion: 1` para migrações futuras. Ao incrementar versão:

1. Adicionar reducer v2 coexistindo com v1 em replay.
2. Nunca alterar eventos históricos.
3. Teste `replay_mixed_versions_4` obrigatório.

```typescript
function migratePayloadV4(raw: unknown): MemoryUpdatedPayload {
  const base = parseV1(raw);
  return { ...base, schemaVersion: 1 };
}
```


## Apêndice C.5 — Payload schema evento #5

Cada payload inclui `schemaVersion: 1` para migrações futuras. Ao incrementar versão:

1. Adicionar reducer v2 coexistindo com v1 em replay.
2. Nunca alterar eventos históricos.
3. Teste `replay_mixed_versions_5` obrigatório.

```typescript
function migratePayloadV5(raw: unknown): MemoryUpdatedPayload {
  const base = parseV1(raw);
  return { ...base, schemaVersion: 1 };
}
```


## Apêndice C.6 — Payload schema evento #6

Cada payload inclui `schemaVersion: 1` para migrações futuras. Ao incrementar versão:

1. Adicionar reducer v2 coexistindo com v1 em replay.
2. Nunca alterar eventos históricos.
3. Teste `replay_mixed_versions_6` obrigatório.

```typescript
function migratePayloadV6(raw: unknown): MemoryUpdatedPayload {
  const base = parseV1(raw);
  return { ...base, schemaVersion: 1 };
}
```


## Apêndice C.7 — Payload schema evento #7

Cada payload inclui `schemaVersion: 1` para migrações futuras. Ao incrementar versão:

1. Adicionar reducer v2 coexistindo com v1 em replay.
2. Nunca alterar eventos históricos.
3. Teste `replay_mixed_versions_7` obrigatório.

```typescript
function migratePayloadV7(raw: unknown): MemoryUpdatedPayload {
  const base = parseV1(raw);
  return { ...base, schemaVersion: 1 };
}
```


## Apêndice C.8 — Payload schema evento #8

Cada payload inclui `schemaVersion: 1` para migrações futuras. Ao incrementar versão:

1. Adicionar reducer v2 coexistindo com v1 em replay.
2. Nunca alterar eventos históricos.
3. Teste `replay_mixed_versions_8` obrigatório.

```typescript
function migratePayloadV8(raw: unknown): MemoryUpdatedPayload {
  const base = parseV1(raw);
  return { ...base, schemaVersion: 1 };
}
```


## Apêndice C.9 — Payload schema evento #9

Cada payload inclui `schemaVersion: 1` para migrações futuras. Ao incrementar versão:

1. Adicionar reducer v2 coexistindo com v1 em replay.
2. Nunca alterar eventos históricos.
3. Teste `replay_mixed_versions_9` obrigatório.

```typescript
function migratePayloadV9(raw: unknown): MemoryUpdatedPayload {
  const base = parseV1(raw);
  return { ...base, schemaVersion: 1 };
}
```


## Apêndice C.10 — Payload schema evento #10

Cada payload inclui `schemaVersion: 1` para migrações futuras. Ao incrementar versão:

1. Adicionar reducer v2 coexistindo com v1 em replay.
2. Nunca alterar eventos históricos.
3. Teste `replay_mixed_versions_10` obrigatório.

```typescript
function migratePayloadV10(raw: unknown): MemoryUpdatedPayload {
  const base = parseV1(raw);
  return { ...base, schemaVersion: 1 };
}
```


## Apêndice C.11 — Payload schema evento #11

Cada payload inclui `schemaVersion: 1` para migrações futuras. Ao incrementar versão:

1. Adicionar reducer v2 coexistindo com v1 em replay.
2. Nunca alterar eventos históricos.
3. Teste `replay_mixed_versions_11` obrigatório.

```typescript
function migratePayloadV11(raw: unknown): MemoryUpdatedPayload {
  const base = parseV1(raw);
  return { ...base, schemaVersion: 1 };
}
```


## Apêndice C.12 — Payload schema evento #12

Cada payload inclui `schemaVersion: 1` para migrações futuras. Ao incrementar versão:

1. Adicionar reducer v2 coexistindo com v1 em replay.
2. Nunca alterar eventos históricos.
3. Teste `replay_mixed_versions_12` obrigatório.

```typescript
function migratePayloadV12(raw: unknown): MemoryUpdatedPayload {
  const base = parseV1(raw);
  return { ...base, schemaVersion: 1 };
}
```


## Apêndice C.13 — Payload schema evento #13

Cada payload inclui `schemaVersion: 1` para migrações futuras. Ao incrementar versão:

1. Adicionar reducer v2 coexistindo com v1 em replay.
2. Nunca alterar eventos históricos.
3. Teste `replay_mixed_versions_13` obrigatório.

```typescript
function migratePayloadV13(raw: unknown): MemoryUpdatedPayload {
  const base = parseV1(raw);
  return { ...base, schemaVersion: 1 };
}
```


## Apêndice C.14 — Payload schema evento #14

Cada payload inclui `schemaVersion: 1` para migrações futuras. Ao incrementar versão:

1. Adicionar reducer v2 coexistindo com v1 em replay.
2. Nunca alterar eventos históricos.
3. Teste `replay_mixed_versions_14` obrigatório.

```typescript
function migratePayloadV14(raw: unknown): MemoryUpdatedPayload {
  const base = parseV1(raw);
  return { ...base, schemaVersion: 1 };
}
```


## Apêndice C.15 — Payload schema evento #15

Cada payload inclui `schemaVersion: 1` para migrações futuras. Ao incrementar versão:

1. Adicionar reducer v2 coexistindo com v1 em replay.
2. Nunca alterar eventos históricos.
3. Teste `replay_mixed_versions_15` obrigatório.

```typescript
function migratePayloadV15(raw: unknown): MemoryUpdatedPayload {
  const base = parseV1(raw);
  return { ...base, schemaVersion: 1 };
}
```


## Apêndice C.16 — Payload schema evento #16

Cada payload inclui `schemaVersion: 1` para migrações futuras. Ao incrementar versão:

1. Adicionar reducer v2 coexistindo com v1 em replay.
2. Nunca alterar eventos históricos.
3. Teste `replay_mixed_versions_16` obrigatório.

```typescript
function migratePayloadV16(raw: unknown): MemoryUpdatedPayload {
  const base = parseV1(raw);
  return { ...base, schemaVersion: 1 };
}
```


## Apêndice C.17 — Payload schema evento #17

Cada payload inclui `schemaVersion: 1` para migrações futuras. Ao incrementar versão:

1. Adicionar reducer v2 coexistindo com v1 em replay.
2. Nunca alterar eventos históricos.
3. Teste `replay_mixed_versions_17` obrigatório.

```typescript
function migratePayloadV17(raw: unknown): MemoryUpdatedPayload {
  const base = parseV1(raw);
  return { ...base, schemaVersion: 1 };
}
```


## Apêndice C.18 — Payload schema evento #18

Cada payload inclui `schemaVersion: 1` para migrações futuras. Ao incrementar versão:

1. Adicionar reducer v2 coexistindo com v1 em replay.
2. Nunca alterar eventos históricos.
3. Teste `replay_mixed_versions_18` obrigatório.

```typescript
function migratePayloadV18(raw: unknown): MemoryUpdatedPayload {
  const base = parseV1(raw);
  return { ...base, schemaVersion: 1 };
}
```


## Apêndice C.19 — Payload schema evento #19

Cada payload inclui `schemaVersion: 1` para migrações futuras. Ao incrementar versão:

1. Adicionar reducer v2 coexistindo com v1 em replay.
2. Nunca alterar eventos históricos.
3. Teste `replay_mixed_versions_19` obrigatório.

```typescript
function migratePayloadV19(raw: unknown): MemoryUpdatedPayload {
  const base = parseV1(raw);
  return { ...base, schemaVersion: 1 };
}
```

