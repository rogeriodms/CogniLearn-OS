# M04-01 — Pipeline de Consolidação

> **Ficheiro:** 01_Consolidation.md
> **Ref Fase 1:** [Part4/07](../../CogniLearnOS_Part4_Memory_Engine/07_Memory_Consolidation.md)

---

## 1. Objetivo

Pipeline de 10 fases idempotente com auditoria `consolidation_runs`.

## 2. Contexto

Transforma memórias brutas em conhecimento curado. Evita duplicatas, contradições e Twin desactualizado.

## 3. Orquestrador

```mermaid
flowchart TD
    T[Trigger] --> O[Orchestrator]
    O --> P1[Validate] --> P2[Embed] --> P3[Dedup]
    P3 --> P4[Merge] --> P5[Decay] --> P6[Archive]
    P6 --> P7[Conflicts] --> P8[Reembed] --> P9[Twin] --> P10[Emit]
```

## 4. TypeScript

```typescript
export type ConsolidationTrigger = 'post_ingest' | 'nightly_batch' | 'manual' | 'pre_query';
export type ConsolidationScope = 'full' | 'light' | 'ingest_batch';

export interface ConsolidationRequest {
  learnerId: string;
  trigger: ConsolidationTrigger;
  scope?: ConsolidationScope;
  memoryIds?: string[];
}

export interface ConsolidationResult {
  runId: string;
  metrics: ConsolidationMetrics;
  success: boolean;
  durationMs: number;
}
```

## Fase 1 — Validate

**Objectivo:** Validar schema Zod, content 10–2000 chars, clamp scores

```mermaid
flowchart LR
    IN[Input] --> PH[Fase 1 Validate]
    PH -->|ok| OUT[Próxima]
    PH -->|fail| LOG[Log]
```

```typescript
export class ValidatePhase implements ConsolidationPhase {
  readonly order = 1;
  readonly name = 'Validate' as const;

  async execute(ctx: PhaseContext): Promise<PhaseResult> {
    ctx.metrics.increment('consolidation.phase.validate.start');
    const result = await this.runCore(ctx, ctx.memories);
    ctx.audit.recordPhase('Validate', result);
    return { continue: result.errors.length === 0, memories: result.memories };
  }
}
```

| Parâmetro | Default | Config |
|-----------|---------|--------|
| batchSize | 32 | consolidation.validate.batch |
| timeoutMs | 5000 | consolidation.validate.timeout |

### Algoritmo — Validate

```
ALGORITMO Validate
  1. Carregar memórias: Validar schema Zod, content 10–2000 chars, clamp scores
  2. Aplicar transformação da fase
  3. Persistir via repository + event store
  4. Actualizar métricas do run
  5. Retornar ao orquestrador
```

## Fase 2 — Embed

**Objectivo:** Embeddings bge-small-en-v1.5 para novas ou content alterado

```mermaid
flowchart LR
    IN[Input] --> PH[Fase 2 Embed]
    PH -->|ok| OUT[Próxima]
    PH -->|fail| LOG[Log]
```

```typescript
export class EmbedPhase implements ConsolidationPhase {
  readonly order = 2;
  readonly name = 'Embed' as const;

  async execute(ctx: PhaseContext): Promise<PhaseResult> {
    ctx.metrics.increment('consolidation.phase.embed.start');
    const result = await this.runCore(ctx, ctx.memories);
    ctx.audit.recordPhase('Embed', result);
    return { continue: result.errors.length === 0, memories: result.memories };
  }
}
```

| Parâmetro | Default | Config |
|-----------|---------|--------|
| batchSize | 32 | consolidation.embed.batch |
| timeoutMs | 5000 | consolidation.embed.timeout |

### Algoritmo — Embed

```
ALGORITMO Embed
  1. Carregar memórias: Embeddings bge-small-en-v1.5 para novas ou content alterado
  2. Aplicar transformação da fase
  3. Persistir via repository + event store
  4. Actualizar métricas do run
  5. Retornar ao orquestrador
```

## Fase 3 — Deduplicate

**Objectivo:** Cosine similarity por tipo com thresholds

```mermaid
flowchart LR
    IN[Input] --> PH[Fase 3 Deduplicate]
    PH -->|ok| OUT[Próxima]
    PH -->|fail| LOG[Log]
```

```typescript
export class DeduplicatePhase implements ConsolidationPhase {
  readonly order = 3;
  readonly name = 'Deduplicate' as const;

  async execute(ctx: PhaseContext): Promise<PhaseResult> {
    ctx.metrics.increment('consolidation.phase.deduplicate.start');
    const result = await this.runCore(ctx, ctx.memories);
    ctx.audit.recordPhase('Deduplicate', result);
    return { continue: result.errors.length === 0, memories: result.memories };
  }
}
```

| Parâmetro | Default | Config |
|-----------|---------|--------|
| batchSize | 32 | consolidation.deduplicate.batch |
| timeoutMs | 5000 | consolidation.deduplicate.timeout |

### Algoritmo — Deduplicate

```
ALGORITMO Deduplicate
  1. Carregar memórias: Cosine similarity por tipo com thresholds
  2. Aplicar transformação da fase
  3. Persistir via repository + event store
  4. Actualizar métricas do run
  5. Retornar ao orquestrador
```

## Fase 4 — Merge

**Objectivo:** Fundir duplicatas; status merged; event memory.merged

```mermaid
flowchart LR
    IN[Input] --> PH[Fase 4 Merge]
    PH -->|ok| OUT[Próxima]
    PH -->|fail| LOG[Log]
```

```typescript
export class MergePhase implements ConsolidationPhase {
  readonly order = 4;
  readonly name = 'Merge' as const;

  async execute(ctx: PhaseContext): Promise<PhaseResult> {
    ctx.metrics.increment('consolidation.phase.merge.start');
    const result = await this.runCore(ctx, ctx.memories);
    ctx.audit.recordPhase('Merge', result);
    return { continue: result.errors.length === 0, memories: result.memories };
  }
}
```

| Parâmetro | Default | Config |
|-----------|---------|--------|
| batchSize | 32 | consolidation.merge.batch |
| timeoutMs | 5000 | consolidation.merge.timeout |

### Algoritmo — Merge

```
ALGORITMO Merge
  1. Carregar memórias: Fundir duplicatas; status merged; event memory.merged
  2. Aplicar transformação da fase
  3. Persistir via repository + event store
  4. Actualizar métricas do run
  5. Retornar ao orquestrador
```

## Fase 5 — Decay

**Objectivo:** Decay exponencial por dias sem acesso

```mermaid
flowchart LR
    IN[Input] --> PH[Fase 5 Decay]
    PH -->|ok| OUT[Próxima]
    PH -->|fail| LOG[Log]
```

```typescript
export class DecayPhase implements ConsolidationPhase {
  readonly order = 5;
  readonly name = 'Decay' as const;

  async execute(ctx: PhaseContext): Promise<PhaseResult> {
    ctx.metrics.increment('consolidation.phase.decay.start');
    const result = await this.runCore(ctx, ctx.memories);
    ctx.audit.recordPhase('Decay', result);
    return { continue: result.errors.length === 0, memories: result.memories };
  }
}
```

| Parâmetro | Default | Config |
|-----------|---------|--------|
| batchSize | 32 | consolidation.decay.batch |
| timeoutMs | 5000 | consolidation.decay.timeout |

### Algoritmo — Decay

```
ALGORITMO Decay
  1. Carregar memórias: Decay exponencial por dias sem acesso
  2. Aplicar transformação da fase
  3. Persistir via repository + event store
  4. Actualizar métricas do run
  5. Retornar ao orquestrador
```

## Fase 6 — Archive

**Objectivo:** Arquivar importance < 0.1 com excepções

```mermaid
flowchart LR
    IN[Input] --> PH[Fase 6 Archive]
    PH -->|ok| OUT[Próxima]
    PH -->|fail| LOG[Log]
```

```typescript
export class ArchivePhase implements ConsolidationPhase {
  readonly order = 6;
  readonly name = 'Archive' as const;

  async execute(ctx: PhaseContext): Promise<PhaseResult> {
    ctx.metrics.increment('consolidation.phase.archive.start');
    const result = await this.runCore(ctx, ctx.memories);
    ctx.audit.recordPhase('Archive', result);
    return { continue: result.errors.length === 0, memories: result.memories };
  }
}
```

| Parâmetro | Default | Config |
|-----------|---------|--------|
| batchSize | 32 | consolidation.archive.batch |
| timeoutMs | 5000 | consolidation.archive.timeout |

### Algoritmo — Archive

```
ALGORITMO Archive
  1. Carregar memórias: Arquivar importance < 0.1 com excepções
  2. Aplicar transformação da fase
  3. Persistir via repository + event store
  4. Actualizar métricas do run
  5. Retornar ao orquestrador
```

## Fase 7 — ResolveConflicts

**Objectivo:** Contradições semânticas

```mermaid
flowchart LR
    IN[Input] --> PH[Fase 7 ResolveConflicts]
    PH -->|ok| OUT[Próxima]
    PH -->|fail| LOG[Log]
```

```typescript
export class ResolveConflictsPhase implements ConsolidationPhase {
  readonly order = 7;
  readonly name = 'ResolveConflicts' as const;

  async execute(ctx: PhaseContext): Promise<PhaseResult> {
    ctx.metrics.increment('consolidation.phase.resolveconflicts.start');
    const result = await this.runCore(ctx, ctx.memories);
    ctx.audit.recordPhase('ResolveConflicts', result);
    return { continue: result.errors.length === 0, memories: result.memories };
  }
}
```

| Parâmetro | Default | Config |
|-----------|---------|--------|
| batchSize | 32 | consolidation.resolveconflicts.batch |
| timeoutMs | 5000 | consolidation.resolveconflicts.timeout |

### Algoritmo — ResolveConflicts

```
ALGORITMO ResolveConflicts
  1. Carregar memórias: Contradições semânticas
  2. Aplicar transformação da fase
  3. Persistir via repository + event store
  4. Actualizar métricas do run
  5. Retornar ao orquestrador
```

## Fase 8 — Reembed

**Objectivo:** Catch-all hash pendente

```mermaid
flowchart LR
    IN[Input] --> PH[Fase 8 Reembed]
    PH -->|ok| OUT[Próxima]
    PH -->|fail| LOG[Log]
```

```typescript
export class ReembedPhase implements ConsolidationPhase {
  readonly order = 8;
  readonly name = 'Reembed' as const;

  async execute(ctx: PhaseContext): Promise<PhaseResult> {
    ctx.metrics.increment('consolidation.phase.reembed.start');
    const result = await this.runCore(ctx, ctx.memories);
    ctx.audit.recordPhase('Reembed', result);
    return { continue: result.errors.length === 0, memories: result.memories };
  }
}
```

| Parâmetro | Default | Config |
|-----------|---------|--------|
| batchSize | 32 | consolidation.reembed.batch |
| timeoutMs | 5000 | consolidation.reembed.timeout |

### Algoritmo — Reembed

```
ALGORITMO Reembed
  1. Carregar memórias: Catch-all hash pendente
  2. Aplicar transformação da fase
  3. Persistir via repository + event store
  4. Actualizar métricas do run
  5. Retornar ao orquestrador
```

## Fase 9 — TwinRefresh

**Objectivo:** TwinMemorySlice para M03

```mermaid
flowchart LR
    IN[Input] --> PH[Fase 9 TwinRefresh]
    PH -->|ok| OUT[Próxima]
    PH -->|fail| LOG[Log]
```

```typescript
export class TwinRefreshPhase implements ConsolidationPhase {
  readonly order = 9;
  readonly name = 'TwinRefresh' as const;

  async execute(ctx: PhaseContext): Promise<PhaseResult> {
    ctx.metrics.increment('consolidation.phase.twinrefresh.start');
    const result = await this.runCore(ctx, ctx.memories);
    ctx.audit.recordPhase('TwinRefresh', result);
    return { continue: result.errors.length === 0, memories: result.memories };
  }
}
```

| Parâmetro | Default | Config |
|-----------|---------|--------|
| batchSize | 32 | consolidation.twinrefresh.batch |
| timeoutMs | 5000 | consolidation.twinrefresh.timeout |

### Algoritmo — TwinRefresh

```
ALGORITMO TwinRefresh
  1. Carregar memórias: TwinMemorySlice para M03
  2. Aplicar transformação da fase
  3. Persistir via repository + event store
  4. Actualizar métricas do run
  5. Retornar ao orquestrador
```

## Fase 10 — Emit

**Objectivo:** consolidation.completed + consolidation_runs

```mermaid
flowchart LR
    IN[Input] --> PH[Fase 10 Emit]
    PH -->|ok| OUT[Próxima]
    PH -->|fail| LOG[Log]
```

```typescript
export class EmitPhase implements ConsolidationPhase {
  readonly order = 10;
  readonly name = 'Emit' as const;

  async execute(ctx: PhaseContext): Promise<PhaseResult> {
    ctx.metrics.increment('consolidation.phase.emit.start');
    const result = await this.runCore(ctx, ctx.memories);
    ctx.audit.recordPhase('Emit', result);
    return { continue: result.errors.length === 0, memories: result.memories };
  }
}
```

| Parâmetro | Default | Config |
|-----------|---------|--------|
| batchSize | 32 | consolidation.emit.batch |
| timeoutMs | 5000 | consolidation.emit.timeout |

### Algoritmo — Emit

```
ALGORITMO Emit
  1. Carregar memórias: consolidation.completed + consolidation_runs
  2. Aplicar transformação da fase
  3. Persistir via repository + event store
  4. Actualizar métricas do run
  5. Retornar ao orquestrador
```

### Exemplo TypeScript 1 — Consolidation

```typescript
export async function example1_consolidation(
  ctx: MemoryEngineContext,
  input: unknown,
): Promise<Result<Consolidation>> {
  const started = Date.now();
  assertImportanceInRange(input);
  const outcome = await ctx.repository.transaction(async (tx) => {
    const event = buildDomainEvent('Consolidation', input, ctx);
    await ctx.eventStore.append(tx, event);
    return projectFromEvent(event, input);
  });
  ctx.metrics.recordLatency('memory.consolidation', Date.now() - started);
  return { ok: true, data: outcome };
}
```

### Exemplo TypeScript 2 — Consolidation

```typescript
export async function example2_consolidation(
  ctx: MemoryEngineContext,
  input: unknown,
): Promise<Result<Consolidation>> {
  const started = Date.now();
  assertImportanceInRange(input);
  const outcome = await ctx.repository.transaction(async (tx) => {
    const event = buildDomainEvent('Consolidation', input, ctx);
    await ctx.eventStore.append(tx, event);
    return projectFromEvent(event, input);
  });
  ctx.metrics.recordLatency('memory.consolidation', Date.now() - started);
  return { ok: true, data: outcome };
}
```

### Exemplo TypeScript 3 — Consolidation

```typescript
export async function example3_consolidation(
  ctx: MemoryEngineContext,
  input: unknown,
): Promise<Result<Consolidation>> {
  const started = Date.now();
  assertImportanceInRange(input);
  const outcome = await ctx.repository.transaction(async (tx) => {
    const event = buildDomainEvent('Consolidation', input, ctx);
    await ctx.eventStore.append(tx, event);
    return projectFromEvent(event, input);
  });
  ctx.metrics.recordLatency('memory.consolidation', Date.now() - started);
  return { ok: true, data: outcome };
}
```

### Exemplo TypeScript 4 — Consolidation

```typescript
export async function example4_consolidation(
  ctx: MemoryEngineContext,
  input: unknown,
): Promise<Result<Consolidation>> {
  const started = Date.now();
  assertImportanceInRange(input);
  const outcome = await ctx.repository.transaction(async (tx) => {
    const event = buildDomainEvent('Consolidation', input, ctx);
    await ctx.eventStore.append(tx, event);
    return projectFromEvent(event, input);
  });
  ctx.metrics.recordLatency('memory.consolidation', Date.now() - started);
  return { ok: true, data: outcome };
}
```

### Exemplo TypeScript 5 — Consolidation

```typescript
export async function example5_consolidation(
  ctx: MemoryEngineContext,
  input: unknown,
): Promise<Result<Consolidation>> {
  const started = Date.now();
  assertImportanceInRange(input);
  const outcome = await ctx.repository.transaction(async (tx) => {
    const event = buildDomainEvent('Consolidation', input, ctx);
    await ctx.eventStore.append(tx, event);
    return projectFromEvent(event, input);
  });
  ctx.metrics.recordLatency('memory.consolidation', Date.now() - started);
  return { ok: true, data: outcome };
}
```

### Exemplo TypeScript 6 — Consolidation

```typescript
export async function example6_consolidation(
  ctx: MemoryEngineContext,
  input: unknown,
): Promise<Result<Consolidation>> {
  const started = Date.now();
  assertImportanceInRange(input);
  const outcome = await ctx.repository.transaction(async (tx) => {
    const event = buildDomainEvent('Consolidation', input, ctx);
    await ctx.eventStore.append(tx, event);
    return projectFromEvent(event, input);
  });
  ctx.metrics.recordLatency('memory.consolidation', Date.now() - started);
  return { ok: true, data: outcome };
}
```

### Exemplo TypeScript 7 — Consolidation

```typescript
export async function example7_consolidation(
  ctx: MemoryEngineContext,
  input: unknown,
): Promise<Result<Consolidation>> {
  const started = Date.now();
  assertImportanceInRange(input);
  const outcome = await ctx.repository.transaction(async (tx) => {
    const event = buildDomainEvent('Consolidation', input, ctx);
    await ctx.eventStore.append(tx, event);
    return projectFromEvent(event, input);
  });
  ctx.metrics.recordLatency('memory.consolidation', Date.now() - started);
  return { ok: true, data: outcome };
}
```

### Exemplo TypeScript 8 — Consolidation

```typescript
export async function example8_consolidation(
  ctx: MemoryEngineContext,
  input: unknown,
): Promise<Result<Consolidation>> {
  const started = Date.now();
  assertImportanceInRange(input);
  const outcome = await ctx.repository.transaction(async (tx) => {
    const event = buildDomainEvent('Consolidation', input, ctx);
    await ctx.eventStore.append(tx, event);
    return projectFromEvent(event, input);
  });
  ctx.metrics.recordLatency('memory.consolidation', Date.now() - started);
  return { ok: true, data: outcome };
}
```

### Exemplo TypeScript 9 — Consolidation

```typescript
export async function example9_consolidation(
  ctx: MemoryEngineContext,
  input: unknown,
): Promise<Result<Consolidation>> {
  const started = Date.now();
  assertImportanceInRange(input);
  const outcome = await ctx.repository.transaction(async (tx) => {
    const event = buildDomainEvent('Consolidation', input, ctx);
    await ctx.eventStore.append(tx, event);
    return projectFromEvent(event, input);
  });
  ctx.metrics.recordLatency('memory.consolidation', Date.now() - started);
  return { ok: true, data: outcome };
}
```

### Exemplo TypeScript 10 — Consolidation

```typescript
export async function example10_consolidation(
  ctx: MemoryEngineContext,
  input: unknown,
): Promise<Result<Consolidation>> {
  const started = Date.now();
  assertImportanceInRange(input);
  const outcome = await ctx.repository.transaction(async (tx) => {
    const event = buildDomainEvent('Consolidation', input, ctx);
    await ctx.eventStore.append(tx, event);
    return projectFromEvent(event, input);
  });
  ctx.metrics.recordLatency('memory.consolidation', Date.now() - started);
  return { ok: true, data: outcome };
}
```

## Triggers

| Condição | Acção | Prioridade | Documento |
|----------|-------|------------|-----------|
| post_ingest | ingest_batch | async | 01 |
| nightly_batch | full | 03:00 | 01 |
| pre_query | light | sync | 01 |

## Invariantes

| ID | Invariante | Enforcement |
|----|------------|-------------|
| INV-M04-01-01 | idempotente 5min | dedup |
| INV-M04-01-02 | merge não delete | status |
| INV-M04-01-03 | runs sempre | finally |

## AC

| ID | Descrição | Verificação |
|----|-----------|-------------|
| AC-M04-01-01 | 10 fases ordem | integration |
| AC-M04-01-02 | dedup 0.92 | unit |
| AC-M04-01-03 | merged event | events |
| AC-M04-01-04 | runs métricas | DB |

## Cross-ref

- [02_Forgetting](./02_Intelligent_Forgetting.md)
- [05_Events](./05_Incremental_Update.md)
