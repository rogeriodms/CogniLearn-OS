# M04-03 — Recuperação (Retrieval Cues)

---

## 1. Objetivo

Recuperação activa via cues + spreading activation.

## 2. Contexto

Tulving: overlap cue-trace aumenta recall.

```mermaid
flowchart LR
    CTX --> EXT --> CUES --> SA --> RANK --> OUT
```

```typescript
export interface RetrievalCue {
  type: 'temporal' | 'semantic' | 'spatial' | 'emotional' | 'procedural' | 'social';
  weight: number;
  payload: Record<string, unknown>;
}
```

### Cue `temporal` v1

| weight | 0.48 |

```typescript
export function cue_temporal_1(ctx: SessionContext): RetrievalCue {
  return { type: 'temporal', weight: 0.48, payload: {}, extractedAt: Date.now() };
}
```

### Cue `temporal` v2

| weight | 0.56 |

```typescript
export function cue_temporal_2(ctx: SessionContext): RetrievalCue {
  return { type: 'temporal', weight: 0.56, payload: {}, extractedAt: Date.now() };
}
```

### Cue `temporal` v3

| weight | 0.64 |

```typescript
export function cue_temporal_3(ctx: SessionContext): RetrievalCue {
  return { type: 'temporal', weight: 0.64, payload: {}, extractedAt: Date.now() };
}
```

### Cue `temporal` v4

| weight | 0.72 |

```typescript
export function cue_temporal_4(ctx: SessionContext): RetrievalCue {
  return { type: 'temporal', weight: 0.72, payload: {}, extractedAt: Date.now() };
}
```

### Cue `temporal` v5

| weight | 0.80 |

```typescript
export function cue_temporal_5(ctx: SessionContext): RetrievalCue {
  return { type: 'temporal', weight: 0.80, payload: {}, extractedAt: Date.now() };
}
```

### Cue `temporal` v6

| weight | 0.88 |

```typescript
export function cue_temporal_6(ctx: SessionContext): RetrievalCue {
  return { type: 'temporal', weight: 0.88, payload: {}, extractedAt: Date.now() };
}
```

### Cue `temporal` v7

| weight | 0.96 |

```typescript
export function cue_temporal_7(ctx: SessionContext): RetrievalCue {
  return { type: 'temporal', weight: 0.96, payload: {}, extractedAt: Date.now() };
}
```

### Cue `semantic` v1

| weight | 0.48 |

```typescript
export function cue_semantic_1(ctx: SessionContext): RetrievalCue {
  return { type: 'semantic', weight: 0.48, payload: {}, extractedAt: Date.now() };
}
```

### Cue `semantic` v2

| weight | 0.56 |

```typescript
export function cue_semantic_2(ctx: SessionContext): RetrievalCue {
  return { type: 'semantic', weight: 0.56, payload: {}, extractedAt: Date.now() };
}
```

### Cue `semantic` v3

| weight | 0.64 |

```typescript
export function cue_semantic_3(ctx: SessionContext): RetrievalCue {
  return { type: 'semantic', weight: 0.64, payload: {}, extractedAt: Date.now() };
}
```

### Cue `semantic` v4

| weight | 0.72 |

```typescript
export function cue_semantic_4(ctx: SessionContext): RetrievalCue {
  return { type: 'semantic', weight: 0.72, payload: {}, extractedAt: Date.now() };
}
```

### Cue `semantic` v5

| weight | 0.80 |

```typescript
export function cue_semantic_5(ctx: SessionContext): RetrievalCue {
  return { type: 'semantic', weight: 0.80, payload: {}, extractedAt: Date.now() };
}
```

### Cue `semantic` v6

| weight | 0.88 |

```typescript
export function cue_semantic_6(ctx: SessionContext): RetrievalCue {
  return { type: 'semantic', weight: 0.88, payload: {}, extractedAt: Date.now() };
}
```

### Cue `semantic` v7

| weight | 0.96 |

```typescript
export function cue_semantic_7(ctx: SessionContext): RetrievalCue {
  return { type: 'semantic', weight: 0.96, payload: {}, extractedAt: Date.now() };
}
```

### Cue `spatial` v1

| weight | 0.48 |

```typescript
export function cue_spatial_1(ctx: SessionContext): RetrievalCue {
  return { type: 'spatial', weight: 0.48, payload: {}, extractedAt: Date.now() };
}
```

### Cue `spatial` v2

| weight | 0.56 |

```typescript
export function cue_spatial_2(ctx: SessionContext): RetrievalCue {
  return { type: 'spatial', weight: 0.56, payload: {}, extractedAt: Date.now() };
}
```

### Cue `spatial` v3

| weight | 0.64 |

```typescript
export function cue_spatial_3(ctx: SessionContext): RetrievalCue {
  return { type: 'spatial', weight: 0.64, payload: {}, extractedAt: Date.now() };
}
```

### Cue `spatial` v4

| weight | 0.72 |

```typescript
export function cue_spatial_4(ctx: SessionContext): RetrievalCue {
  return { type: 'spatial', weight: 0.72, payload: {}, extractedAt: Date.now() };
}
```

### Cue `spatial` v5

| weight | 0.80 |

```typescript
export function cue_spatial_5(ctx: SessionContext): RetrievalCue {
  return { type: 'spatial', weight: 0.80, payload: {}, extractedAt: Date.now() };
}
```

### Cue `spatial` v6

| weight | 0.88 |

```typescript
export function cue_spatial_6(ctx: SessionContext): RetrievalCue {
  return { type: 'spatial', weight: 0.88, payload: {}, extractedAt: Date.now() };
}
```

### Cue `spatial` v7

| weight | 0.96 |

```typescript
export function cue_spatial_7(ctx: SessionContext): RetrievalCue {
  return { type: 'spatial', weight: 0.96, payload: {}, extractedAt: Date.now() };
}
```

### Cue `emotional` v1

| weight | 0.48 |

```typescript
export function cue_emotional_1(ctx: SessionContext): RetrievalCue {
  return { type: 'emotional', weight: 0.48, payload: {}, extractedAt: Date.now() };
}
```

### Cue `emotional` v2

| weight | 0.56 |

```typescript
export function cue_emotional_2(ctx: SessionContext): RetrievalCue {
  return { type: 'emotional', weight: 0.56, payload: {}, extractedAt: Date.now() };
}
```

### Cue `emotional` v3

| weight | 0.64 |

```typescript
export function cue_emotional_3(ctx: SessionContext): RetrievalCue {
  return { type: 'emotional', weight: 0.64, payload: {}, extractedAt: Date.now() };
}
```

### Cue `emotional` v4

| weight | 0.72 |

```typescript
export function cue_emotional_4(ctx: SessionContext): RetrievalCue {
  return { type: 'emotional', weight: 0.72, payload: {}, extractedAt: Date.now() };
}
```

### Cue `emotional` v5

| weight | 0.80 |

```typescript
export function cue_emotional_5(ctx: SessionContext): RetrievalCue {
  return { type: 'emotional', weight: 0.80, payload: {}, extractedAt: Date.now() };
}
```

### Cue `emotional` v6

| weight | 0.88 |

```typescript
export function cue_emotional_6(ctx: SessionContext): RetrievalCue {
  return { type: 'emotional', weight: 0.88, payload: {}, extractedAt: Date.now() };
}
```

### Cue `emotional` v7

| weight | 0.96 |

```typescript
export function cue_emotional_7(ctx: SessionContext): RetrievalCue {
  return { type: 'emotional', weight: 0.96, payload: {}, extractedAt: Date.now() };
}
```

### Cue `procedural` v1

| weight | 0.48 |

```typescript
export function cue_procedural_1(ctx: SessionContext): RetrievalCue {
  return { type: 'procedural', weight: 0.48, payload: {}, extractedAt: Date.now() };
}
```

### Cue `procedural` v2

| weight | 0.56 |

```typescript
export function cue_procedural_2(ctx: SessionContext): RetrievalCue {
  return { type: 'procedural', weight: 0.56, payload: {}, extractedAt: Date.now() };
}
```

### Cue `procedural` v3

| weight | 0.64 |

```typescript
export function cue_procedural_3(ctx: SessionContext): RetrievalCue {
  return { type: 'procedural', weight: 0.64, payload: {}, extractedAt: Date.now() };
}
```

### Cue `procedural` v4

| weight | 0.72 |

```typescript
export function cue_procedural_4(ctx: SessionContext): RetrievalCue {
  return { type: 'procedural', weight: 0.72, payload: {}, extractedAt: Date.now() };
}
```

### Cue `procedural` v5

| weight | 0.80 |

```typescript
export function cue_procedural_5(ctx: SessionContext): RetrievalCue {
  return { type: 'procedural', weight: 0.80, payload: {}, extractedAt: Date.now() };
}
```

### Cue `procedural` v6

| weight | 0.88 |

```typescript
export function cue_procedural_6(ctx: SessionContext): RetrievalCue {
  return { type: 'procedural', weight: 0.88, payload: {}, extractedAt: Date.now() };
}
```

### Cue `procedural` v7

| weight | 0.96 |

```typescript
export function cue_procedural_7(ctx: SessionContext): RetrievalCue {
  return { type: 'procedural', weight: 0.96, payload: {}, extractedAt: Date.now() };
}
```

### Cue `social` v1

| weight | 0.48 |

```typescript
export function cue_social_1(ctx: SessionContext): RetrievalCue {
  return { type: 'social', weight: 0.48, payload: {}, extractedAt: Date.now() };
}
```

### Cue `social` v2

| weight | 0.56 |

```typescript
export function cue_social_2(ctx: SessionContext): RetrievalCue {
  return { type: 'social', weight: 0.56, payload: {}, extractedAt: Date.now() };
}
```

### Cue `social` v3

| weight | 0.64 |

```typescript
export function cue_social_3(ctx: SessionContext): RetrievalCue {
  return { type: 'social', weight: 0.64, payload: {}, extractedAt: Date.now() };
}
```

### Cue `social` v4

| weight | 0.72 |

```typescript
export function cue_social_4(ctx: SessionContext): RetrievalCue {
  return { type: 'social', weight: 0.72, payload: {}, extractedAt: Date.now() };
}
```

### Cue `social` v5

| weight | 0.80 |

```typescript
export function cue_social_5(ctx: SessionContext): RetrievalCue {
  return { type: 'social', weight: 0.80, payload: {}, extractedAt: Date.now() };
}
```

### Cue `social` v6

| weight | 0.88 |

```typescript
export function cue_social_6(ctx: SessionContext): RetrievalCue {
  return { type: 'social', weight: 0.88, payload: {}, extractedAt: Date.now() };
}
```

### Cue `social` v7

| weight | 0.96 |

```typescript
export function cue_social_7(ctx: SessionContext): RetrievalCue {
  return { type: 'social', weight: 0.96, payload: {}, extractedAt: Date.now() };
}
```

### Exemplo TypeScript 1 — Recovery

```typescript
export async function example1_recovery(
  ctx: MemoryEngineContext,
  input: unknown,
): Promise<Result<Recovery>> {
  const started = Date.now();
  assertImportanceInRange(input);
  const outcome = await ctx.repository.transaction(async (tx) => {
    const event = buildDomainEvent('Recovery', input, ctx);
    await ctx.eventStore.append(tx, event);
    return projectFromEvent(event, input);
  });
  ctx.metrics.recordLatency('memory.recovery', Date.now() - started);
  return { ok: true, data: outcome };
}
```

### Exemplo TypeScript 2 — Recovery

```typescript
export async function example2_recovery(
  ctx: MemoryEngineContext,
  input: unknown,
): Promise<Result<Recovery>> {
  const started = Date.now();
  assertImportanceInRange(input);
  const outcome = await ctx.repository.transaction(async (tx) => {
    const event = buildDomainEvent('Recovery', input, ctx);
    await ctx.eventStore.append(tx, event);
    return projectFromEvent(event, input);
  });
  ctx.metrics.recordLatency('memory.recovery', Date.now() - started);
  return { ok: true, data: outcome };
}
```

### Exemplo TypeScript 3 — Recovery

```typescript
export async function example3_recovery(
  ctx: MemoryEngineContext,
  input: unknown,
): Promise<Result<Recovery>> {
  const started = Date.now();
  assertImportanceInRange(input);
  const outcome = await ctx.repository.transaction(async (tx) => {
    const event = buildDomainEvent('Recovery', input, ctx);
    await ctx.eventStore.append(tx, event);
    return projectFromEvent(event, input);
  });
  ctx.metrics.recordLatency('memory.recovery', Date.now() - started);
  return { ok: true, data: outcome };
}
```

### Exemplo TypeScript 4 — Recovery

```typescript
export async function example4_recovery(
  ctx: MemoryEngineContext,
  input: unknown,
): Promise<Result<Recovery>> {
  const started = Date.now();
  assertImportanceInRange(input);
  const outcome = await ctx.repository.transaction(async (tx) => {
    const event = buildDomainEvent('Recovery', input, ctx);
    await ctx.eventStore.append(tx, event);
    return projectFromEvent(event, input);
  });
  ctx.metrics.recordLatency('memory.recovery', Date.now() - started);
  return { ok: true, data: outcome };
}
```

### Exemplo TypeScript 5 — Recovery

```typescript
export async function example5_recovery(
  ctx: MemoryEngineContext,
  input: unknown,
): Promise<Result<Recovery>> {
  const started = Date.now();
  assertImportanceInRange(input);
  const outcome = await ctx.repository.transaction(async (tx) => {
    const event = buildDomainEvent('Recovery', input, ctx);
    await ctx.eventStore.append(tx, event);
    return projectFromEvent(event, input);
  });
  ctx.metrics.recordLatency('memory.recovery', Date.now() - started);
  return { ok: true, data: outcome };
}
```

### Exemplo TypeScript 6 — Recovery

```typescript
export async function example6_recovery(
  ctx: MemoryEngineContext,
  input: unknown,
): Promise<Result<Recovery>> {
  const started = Date.now();
  assertImportanceInRange(input);
  const outcome = await ctx.repository.transaction(async (tx) => {
    const event = buildDomainEvent('Recovery', input, ctx);
    await ctx.eventStore.append(tx, event);
    return projectFromEvent(event, input);
  });
  ctx.metrics.recordLatency('memory.recovery', Date.now() - started);
  return { ok: true, data: outcome };
}
```

### Exemplo TypeScript 7 — Recovery

```typescript
export async function example7_recovery(
  ctx: MemoryEngineContext,
  input: unknown,
): Promise<Result<Recovery>> {
  const started = Date.now();
  assertImportanceInRange(input);
  const outcome = await ctx.repository.transaction(async (tx) => {
    const event = buildDomainEvent('Recovery', input, ctx);
    await ctx.eventStore.append(tx, event);
    return projectFromEvent(event, input);
  });
  ctx.metrics.recordLatency('memory.recovery', Date.now() - started);
  return { ok: true, data: outcome };
}
```

### Exemplo TypeScript 8 — Recovery

```typescript
export async function example8_recovery(
  ctx: MemoryEngineContext,
  input: unknown,
): Promise<Result<Recovery>> {
  const started = Date.now();
  assertImportanceInRange(input);
  const outcome = await ctx.repository.transaction(async (tx) => {
    const event = buildDomainEvent('Recovery', input, ctx);
    await ctx.eventStore.append(tx, event);
    return projectFromEvent(event, input);
  });
  ctx.metrics.recordLatency('memory.recovery', Date.now() - started);
  return { ok: true, data: outcome };
}
```

## AC

| ID | Descrição | Verificação |
|----|-----------|-------------|
| AC-M04-03-01 | 3+ cues ranked | integration |
| AC-M04-03-02 | accessed events | store |
| AC-M04-03-03 | depth ≤3 | unit |

## Cross-ref: [04_Semantic_Relations](./04_Semantic_Relations.md)
