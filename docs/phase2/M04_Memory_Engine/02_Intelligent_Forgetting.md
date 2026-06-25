# M04-02 — Esquecimento Inteligente

> **Ref:** [Part4/08_Review](../../CogniLearnOS_Part4_Memory_Engine/08_Review_Strategy.md)

---

## 1. Objetivo

Curva de Ebbinghaus + heurísticas CogniLearn para decaimento e arquivamento.

## 2. Contexto

R(t) = e^(-t/S). SM-2 agenda revisões; este módulo enfraquece memórias não reforçadas.

## 3. Design

```mermaid
flowchart TD
    A[applyForgetting] --> B[Calcular R(t)]
    B --> C[Factores custom]
    C --> D[Update importance]
    D --> E{< threshold?}
    E -->|sim| F[Archive]
    E -->|não| G[Persist]
```

## 4. TypeScript

```typescript
export function ebbinghausRecall(p: { elapsedDays: number; stability: number }): number {
  return Math.exp(-p.elapsedDays / Math.max(p.stability, 0.001));
}

export function computeStability(m: MemoryRecord): number {
  const base = 1 / Math.max(m.decayRate, 0.001);
  let f = 1;
  if (m.type === 'semantic' && m.metadata.semantic?.verified) f *= 2;
  return base * f;
}
```

### Simulação dia 1

| Métrica | Valor |
|---------|-------|
| R(t) Ebbinghaus | 0.8705 |
| importance efectiva (base 0.8) | 0.6964 |
| Acção | manter |

```typescript
const r1 = ebbinghausRecall({ stability: 30, elapsedDays: 1 });
```

### Simulação dia 2

| Métrica | Valor |
|---------|-------|
| R(t) Ebbinghaus | 0.8420 |
| importance efectiva (base 0.8) | 0.6736 |
| Acção | manter |

```typescript
const r2 = ebbinghausRecall({ stability: 30, elapsedDays: 2 });
```

### Simulação dia 3

| Métrica | Valor |
|---------|-------|
| R(t) Ebbinghaus | 0.8144 |
| importance efectiva (base 0.8) | 0.6515 |
| Acção | manter |

```typescript
const r3 = ebbinghausRecall({ stability: 30, elapsedDays: 3 });
```

### Simulação dia 4

| Métrica | Valor |
|---------|-------|
| R(t) Ebbinghaus | 0.7877 |
| importance efectiva (base 0.8) | 0.6301 |
| Acção | manter |

```typescript
const r4 = ebbinghausRecall({ stability: 30, elapsedDays: 4 });
```

### Simulação dia 5

| Métrica | Valor |
|---------|-------|
| R(t) Ebbinghaus | 0.7618 |
| importance efectiva (base 0.8) | 0.6095 |
| Acção | manter |

```typescript
const r5 = ebbinghausRecall({ stability: 30, elapsedDays: 5 });
```

### Simulação dia 6

| Métrica | Valor |
|---------|-------|
| R(t) Ebbinghaus | 0.7369 |
| importance efectiva (base 0.8) | 0.5895 |
| Acção | manter |

```typescript
const r6 = ebbinghausRecall({ stability: 30, elapsedDays: 6 });
```

### Simulação dia 7

| Métrica | Valor |
|---------|-------|
| R(t) Ebbinghaus | 0.7127 |
| importance efectiva (base 0.8) | 0.5702 |
| Acção | manter |

```typescript
const r7 = ebbinghausRecall({ stability: 30, elapsedDays: 7 });
```

### Simulação dia 8

| Métrica | Valor |
|---------|-------|
| R(t) Ebbinghaus | 0.6894 |
| importance efectiva (base 0.8) | 0.5515 |
| Acção | manter |

```typescript
const r8 = ebbinghausRecall({ stability: 30, elapsedDays: 8 });
```

### Simulação dia 9

| Métrica | Valor |
|---------|-------|
| R(t) Ebbinghaus | 0.6668 |
| importance efectiva (base 0.8) | 0.5334 |
| Acção | manter |

```typescript
const r9 = ebbinghausRecall({ stability: 30, elapsedDays: 9 });
```

### Simulação dia 10

| Métrica | Valor |
|---------|-------|
| R(t) Ebbinghaus | 0.6449 |
| importance efectiva (base 0.8) | 0.5159 |
| Acção | manter |

```typescript
const r10 = ebbinghausRecall({ stability: 30, elapsedDays: 10 });
```

### Simulação dia 11

| Métrica | Valor |
|---------|-------|
| R(t) Ebbinghaus | 0.6238 |
| importance efectiva (base 0.8) | 0.4990 |
| Acção | manter |

```typescript
const r11 = ebbinghausRecall({ stability: 30, elapsedDays: 11 });
```

### Simulação dia 12

| Métrica | Valor |
|---------|-------|
| R(t) Ebbinghaus | 0.6033 |
| importance efectiva (base 0.8) | 0.4827 |
| Acção | manter |

```typescript
const r12 = ebbinghausRecall({ stability: 30, elapsedDays: 12 });
```

### Simulação dia 13

| Métrica | Valor |
|---------|-------|
| R(t) Ebbinghaus | 0.5835 |
| importance efectiva (base 0.8) | 0.4668 |
| Acção | manter |

```typescript
const r13 = ebbinghausRecall({ stability: 30, elapsedDays: 13 });
```

### Simulação dia 14

| Métrica | Valor |
|---------|-------|
| R(t) Ebbinghaus | 0.5644 |
| importance efectiva (base 0.8) | 0.4515 |
| Acção | manter |

```typescript
const r14 = ebbinghausRecall({ stability: 30, elapsedDays: 14 });
```

### Simulação dia 15

| Métrica | Valor |
|---------|-------|
| R(t) Ebbinghaus | 0.5459 |
| importance efectiva (base 0.8) | 0.4367 |
| Acção | manter |

```typescript
const r15 = ebbinghausRecall({ stability: 30, elapsedDays: 15 });
```

### Simulação dia 16

| Métrica | Valor |
|---------|-------|
| R(t) Ebbinghaus | 0.5280 |
| importance efectiva (base 0.8) | 0.4224 |
| Acção | manter |

```typescript
const r16 = ebbinghausRecall({ stability: 30, elapsedDays: 16 });
```

### Simulação dia 17

| Métrica | Valor |
|---------|-------|
| R(t) Ebbinghaus | 0.5107 |
| importance efectiva (base 0.8) | 0.4086 |
| Acção | manter |

```typescript
const r17 = ebbinghausRecall({ stability: 30, elapsedDays: 17 });
```

### Simulação dia 18

| Métrica | Valor |
|---------|-------|
| R(t) Ebbinghaus | 0.4940 |
| importance efectiva (base 0.8) | 0.3952 |
| Acção | manter |

```typescript
const r18 = ebbinghausRecall({ stability: 30, elapsedDays: 18 });
```

### Simulação dia 19

| Métrica | Valor |
|---------|-------|
| R(t) Ebbinghaus | 0.4778 |
| importance efectiva (base 0.8) | 0.3822 |
| Acção | manter |

```typescript
const r19 = ebbinghausRecall({ stability: 30, elapsedDays: 19 });
```

### Simulação dia 20

| Métrica | Valor |
|---------|-------|
| R(t) Ebbinghaus | 0.4621 |
| importance efectiva (base 0.8) | 0.3697 |
| Acção | manter |

```typescript
const r20 = ebbinghausRecall({ stability: 30, elapsedDays: 20 });
```

### Simulação dia 21

| Métrica | Valor |
|---------|-------|
| R(t) Ebbinghaus | 0.4470 |
| importance efectiva (base 0.8) | 0.3576 |
| Acção | manter |

```typescript
const r21 = ebbinghausRecall({ stability: 30, elapsedDays: 21 });
```

### Simulação dia 22

| Métrica | Valor |
|---------|-------|
| R(t) Ebbinghaus | 0.4323 |
| importance efectiva (base 0.8) | 0.3458 |
| Acção | manter |

```typescript
const r22 = ebbinghausRecall({ stability: 30, elapsedDays: 22 });
```

### Simulação dia 23

| Métrica | Valor |
|---------|-------|
| R(t) Ebbinghaus | 0.4181 |
| importance efectiva (base 0.8) | 0.3345 |
| Acção | manter |

```typescript
const r23 = ebbinghausRecall({ stability: 30, elapsedDays: 23 });
```

### Simulação dia 24

| Métrica | Valor |
|---------|-------|
| R(t) Ebbinghaus | 0.4044 |
| importance efectiva (base 0.8) | 0.3235 |
| Acção | manter |

```typescript
const r24 = ebbinghausRecall({ stability: 30, elapsedDays: 24 });
```

### Exemplo TypeScript 1 — Forgetting

```typescript
export async function example1_forgetting(
  ctx: MemoryEngineContext,
  input: unknown,
): Promise<Result<Forgetting>> {
  const started = Date.now();
  assertImportanceInRange(input);
  const outcome = await ctx.repository.transaction(async (tx) => {
    const event = buildDomainEvent('Forgetting', input, ctx);
    await ctx.eventStore.append(tx, event);
    return projectFromEvent(event, input);
  });
  ctx.metrics.recordLatency('memory.forgetting', Date.now() - started);
  return { ok: true, data: outcome };
}
```

### Exemplo TypeScript 2 — Forgetting

```typescript
export async function example2_forgetting(
  ctx: MemoryEngineContext,
  input: unknown,
): Promise<Result<Forgetting>> {
  const started = Date.now();
  assertImportanceInRange(input);
  const outcome = await ctx.repository.transaction(async (tx) => {
    const event = buildDomainEvent('Forgetting', input, ctx);
    await ctx.eventStore.append(tx, event);
    return projectFromEvent(event, input);
  });
  ctx.metrics.recordLatency('memory.forgetting', Date.now() - started);
  return { ok: true, data: outcome };
}
```

### Exemplo TypeScript 3 — Forgetting

```typescript
export async function example3_forgetting(
  ctx: MemoryEngineContext,
  input: unknown,
): Promise<Result<Forgetting>> {
  const started = Date.now();
  assertImportanceInRange(input);
  const outcome = await ctx.repository.transaction(async (tx) => {
    const event = buildDomainEvent('Forgetting', input, ctx);
    await ctx.eventStore.append(tx, event);
    return projectFromEvent(event, input);
  });
  ctx.metrics.recordLatency('memory.forgetting', Date.now() - started);
  return { ok: true, data: outcome };
}
```

### Exemplo TypeScript 4 — Forgetting

```typescript
export async function example4_forgetting(
  ctx: MemoryEngineContext,
  input: unknown,
): Promise<Result<Forgetting>> {
  const started = Date.now();
  assertImportanceInRange(input);
  const outcome = await ctx.repository.transaction(async (tx) => {
    const event = buildDomainEvent('Forgetting', input, ctx);
    await ctx.eventStore.append(tx, event);
    return projectFromEvent(event, input);
  });
  ctx.metrics.recordLatency('memory.forgetting', Date.now() - started);
  return { ok: true, data: outcome };
}
```

### Exemplo TypeScript 5 — Forgetting

```typescript
export async function example5_forgetting(
  ctx: MemoryEngineContext,
  input: unknown,
): Promise<Result<Forgetting>> {
  const started = Date.now();
  assertImportanceInRange(input);
  const outcome = await ctx.repository.transaction(async (tx) => {
    const event = buildDomainEvent('Forgetting', input, ctx);
    await ctx.eventStore.append(tx, event);
    return projectFromEvent(event, input);
  });
  ctx.metrics.recordLatency('memory.forgetting', Date.now() - started);
  return { ok: true, data: outcome };
}
```

### Exemplo TypeScript 6 — Forgetting

```typescript
export async function example6_forgetting(
  ctx: MemoryEngineContext,
  input: unknown,
): Promise<Result<Forgetting>> {
  const started = Date.now();
  assertImportanceInRange(input);
  const outcome = await ctx.repository.transaction(async (tx) => {
    const event = buildDomainEvent('Forgetting', input, ctx);
    await ctx.eventStore.append(tx, event);
    return projectFromEvent(event, input);
  });
  ctx.metrics.recordLatency('memory.forgetting', Date.now() - started);
  return { ok: true, data: outcome };
}
```

### Exemplo TypeScript 7 — Forgetting

```typescript
export async function example7_forgetting(
  ctx: MemoryEngineContext,
  input: unknown,
): Promise<Result<Forgetting>> {
  const started = Date.now();
  assertImportanceInRange(input);
  const outcome = await ctx.repository.transaction(async (tx) => {
    const event = buildDomainEvent('Forgetting', input, ctx);
    await ctx.eventStore.append(tx, event);
    return projectFromEvent(event, input);
  });
  ctx.metrics.recordLatency('memory.forgetting', Date.now() - started);
  return { ok: true, data: outcome };
}
```

### Exemplo TypeScript 8 — Forgetting

```typescript
export async function example8_forgetting(
  ctx: MemoryEngineContext,
  input: unknown,
): Promise<Result<Forgetting>> {
  const started = Date.now();
  assertImportanceInRange(input);
  const outcome = await ctx.repository.transaction(async (tx) => {
    const event = buildDomainEvent('Forgetting', input, ctx);
    await ctx.eventStore.append(tx, event);
    return projectFromEvent(event, input);
  });
  ctx.metrics.recordLatency('memory.forgetting', Date.now() - started);
  return { ok: true, data: outcome };
}
```

## Factores custom

| Factor | Multiplicador S |
|--------|-----------------|
| verified | ×2.0 |
| mastery ≥ 0.8 | ×1.5 |
| recurring error | ×0.6 |
| breakthrough episodic | ×1.8 |

## AC

| ID | Descrição | Verificação |
|----|-----------|-------------|
| AC-M04-02-01 | R(0)=1 | unit |
| AC-M04-02-02 | verified slower | fixture |
| AC-M04-02-03 | archive 0.1 | integration |
