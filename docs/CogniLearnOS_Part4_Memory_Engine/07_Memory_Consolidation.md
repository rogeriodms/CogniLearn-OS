# Consolidação de Memória

## Objetivo

Especificar o **pipeline de consolidação** que transforma memórias brutas em conhecimento curado: validação, deduplicação, merge, decay, arquivamento e refresh do Digital Twin.

## Por que Consolidar?

Sem consolidação:
- Memórias duplicadas inflacionam contexto e confundem agentes
- Importance de memórias antigas não diminui (ruído)
- Contradições entre factos semânticos persistem
- Digital Twin fica desatualizado
- Embeddings desatualizados após merge

## Visão Geral do Pipeline

```mermaid
flowchart TD
    A[Novas memórias / Batch trigger] --> B[1. Validate]
    B --> C[2. Embed novas]
    C --> D[3. Deduplicate]
    D --> E[4. Merge]
    E --> F[5. Decay]
    F --> G[6. Archive]
    G --> H[7. Resolve conflicts]
    H --> I[8. Re-embed alteradas]
    I --> J[9. Refresh Digital Twin]
    J --> K[10. Emit events]

    B -->|inválidas| X[Reject + log]
```

## Triggers

| Trigger | Quando | Scope |
|---------|--------|-------|
| `post_ingest` | Após Memory Agent write | Novas memórias + vizinhas |
| `nightly_batch` | 03:00 local | Todas memórias ativas |
| `manual` | Admin/debug | Configurável |
| `pre_query` | Se lastConsolidation > 24h | Learner específico (light) |

## Fase 1 — Validate

```typescript
async function validateMemories(
  memories: MemoryRecord[]
): Promise<{ valid: MemoryRecord[]; rejected: RejectedMemory[] }> {
  const valid: MemoryRecord[] = [];
  const rejected: RejectedMemory[] = [];

  for (const memory of memories) {
    const schema = SCHEMAS_BY_TYPE[memory.type];
    const result = schema.safeParse(memory);

    if (!result.success) {
      rejected.push({ memory, reason: result.error.message });
      continue;
    }

    if (memory.content.length < 10 || memory.content.length > 2000) {
      rejected.push({ memory, reason: 'content_length' });
      continue;
    }

    if (memory.importance < 0 || memory.importance > 1) {
      memory.importance = clamp(memory.importance, 0, 1);
    }

    valid.push(memory);
  }

  return { valid, rejected };
}
```

## Fase 2 — Embed

Memórias novas ou com `content` alterado recebem embedding:

```typescript
async function embedMemories(memories: MemoryRecord[]): Promise<void> {
  const toEmbed = memories.filter(m => !m.embedding || m.metadata._contentHash !== hash(m.content));

  const batches = chunk(toEmbed, 32);

  for (const batch of batches) {
    const embeddings = await embeddingService.encode(batch.map(m => m.content));

    for (let i = 0; i < batch.length; i++) {
      batch[i].embedding = embeddings[i];
      batch[i].metadata._contentHash = hash(batch[i].content);
    }
  }
}
```

Modelo: **bge-small-en-v1.5** (384 dims).

## Fase 3 — Deduplicate

### Matriz de similaridade por tipo

| Tipo | Threshold cosine | Critério adicional |
|------|-------------------|-------------------|
| episodic | 0.95 | mesmo sessionId + eventType |
| semantic | 0.92 | mesmo conceptId |
| procedural | 0.85 | mesma category + context |
| error | 0.88 | mesmo topicId + misconception similar |

```typescript
async function findDuplicates(
  memory: MemoryRecord,
  candidates: MemoryRecord[]
): Promise<MemoryRecord[]> {
  if (!memory.embedding) return [];

  return candidates.filter(c => {
    if (c.id === memory.id || c.type !== memory.type) return false;

    const similarity = cosineSimilarity(memory.embedding!, c.embedding!);
    if (similarity < THRESHOLDS[memory.type]) return false;

    return typeSpecificDuplicateCheck(memory, c);
  });
}

function typeSpecificDuplicateCheck(a: MemoryRecord, b: MemoryRecord): boolean {
  switch (a.type) {
    case 'episodic':
      return a.metadata.episode?.sessionId === b.metadata.episode?.sessionId &&
             a.metadata.episode?.eventType === b.metadata.episode?.eventType;
    case 'semantic':
      return a.metadata.semantic?.conceptId != null &&
             a.metadata.semantic?.conceptId === b.metadata.semantic?.conceptId;
    case 'procedural':
      return a.metadata.procedural?.category === b.metadata.procedural?.category &&
             a.metadata.procedural?.context === b.metadata.procedural?.context;
    case 'error':
      return a.metadata.error?.topicId === b.metadata.error?.topicId;
    default:
      return true;
  }
}
```

## Fase 4 — Merge

```typescript
async function mergeDuplicates(
  primary: MemoryRecord,
  duplicates: MemoryRecord[]
): Promise<MemoryRecord> {
  let merged = primary;

  for (const dup of duplicates) {
    merged = MERGE_FN[merged.type](merged, dup);

    await memoryRepo.update(dup.id, { status: 'merged', metadata: { ...dup.metadata, mergedInto: merged.id } });
  }

  merged.updatedAt = new Date();
  await memoryRepo.update(merged.id, merged);

  eventBus.emit('memory.merged', {
    sourceIds: duplicates.map(d => d.id),
    targetId: merged.id,
  });

  return merged;
}

const MERGE_FN: Record<MemoryType, (a: MemoryRecord, b: MemoryRecord) => MemoryRecord> = {
  episodic: mergeEpisodic,
  semantic: mergeSemantic,
  procedural: mergeProcedural,
  error: mergeErrors,
};
```

## Fase 5 — Decay

Aplicado a todas memórias ativas não acedidas:

```typescript
async function applyDecayToAll(learnerId: string): Promise<number> {
  const memories = await memoryRepo.findActiveByLearner(learnerId);
  let decayed = 0;

  for (const memory of memories) {
    const daysSinceAccess = daysBetween(memory.lastAccessedAt, new Date());
    if (daysSinceAccess < 1) continue;

    const newImportance = memory.importance * Math.exp(-memory.decayRate * daysSinceAccess);

    if (Math.abs(newImportance - memory.importance) > 0.01) {
      memory.importance = newImportance;
      memory.updatedAt = new Date();
      await memoryRepo.update(memory.id, memory);
      decayed++;
    }
  }

  return decayed;
}
```

### Decay rates por tipo (defaults)

| Tipo | decayRate/dia |
|------|---------------|
| episodic | 0.05 |
| semantic | 0.01 |
| procedural | 0.008 |
| error (unresolved) | 0.03 |
| error (resolved) | 0.08 |

## Fase 6 — Archive

```typescript
async function archiveStaleMemories(learnerId: string): Promise<number> {
  const toArchive = await memoryRepo.find({
    learnerId,
    status: 'active',
    importanceLt: 0.1,
  });

  for (const memory of toArchive) {
    await memoryRepo.update(memory.id, { status: 'archived' });
    eventBus.emit('memory.archived', { memoryId: memory.id });
  }

  return toArchive.length;
}
```

Exceções — **nunca arquivar**:
- error com severity `critical` e unresolved
- semantic verified com masteryLevel ≥ 0.8
- procedural com strength ≥ 0.8 e evidenceCount ≥ 5

## Fase 7 — Resolve Conflicts

### Conflitos semânticos

```typescript
async function resolveSemanticConflicts(learnerId: string): Promise<void> {
  const semantics = await memoryRepo.findActiveByLearner(learnerId, 'semantic');
  const byConcept = groupBy(semantics, m => m.metadata.semantic?.conceptId);

  for (const [conceptId, group] of Object.entries(byConcept)) {
    if (!conceptId || group.length < 2) continue;

    const contradictions = detectContradictions(group);
    for (const pair of contradictions) {
      const winner = selectWinner(pair.a, pair.b);
      const loser = winner === pair.a ? pair.b : pair.a;

      loser.confidence *= 0.7;
      if (loser.confidence < 0.3) {
        await memoryRepo.update(loser.id, { status: 'archived' });
      }
    }
  }
}

function selectWinner(a: SemanticMemory, b: SemanticMemory): SemanticMemory {
  if (a.semantic.verified !== b.semantic.verified) return a.semantic.verified ? a : b;
  if (a.semantic.verificationCount !== b.semantic.verificationCount) {
    return a.semantic.verificationCount > b.semantic.verificationCount ? a : b;
  }
  return a.confidence >= b.confidence ? a : b;
}
```

## Fase 8 — Re-embed

Memórias com `content` alterado no merge são re-embedded na Fase 2. Esta fase catch-all verifica hashes pendentes.

## Fase 9 — Refresh Digital Twin

```typescript
async function postConsolidationRefresh(learnerId: string): Promise<void> {
  await twinService.refresh(learnerId, 'consolidation');

  const memoryCount = await memoryRepo.countActive(learnerId);
  await twinService.updateMeta(learnerId, {
    lastConsolidationAt: new Date(),
    memoryCount,
  });
}
```

## Orquestrador Completo

```typescript
class ConsolidationService {
  async run(learnerId: string, scope: ConsolidationScope = 'full'): Promise<ConsolidationResult> {
    const startMs = Date.now();
    const stats: ConsolidationStats = {
      validated: 0, rejected: 0, embedded: 0,
      duplicatesFound: 0, merged: 0, decayed: 0,
      archived: 0, conflictsResolved: 0,
    };

    const memories = scope === 'full'
      ? await memoryRepo.findActiveByLearner(learnerId)
      : await memoryRepo.findRecent(learnerId, scope.since);

    const { valid, rejected } = await validateMemories(memories);
    stats.validated = valid.length;
    stats.rejected = rejected.length;

    await embedMemories(valid);
    stats.embedded = valid.filter(m => m.embedding).length;

    for (const memory of valid) {
      const candidates = await memoryRepo.findActiveByLearner(learnerId, memory.type);
      const duplicates = await findDuplicates(memory, candidates);

      if (duplicates.length > 0) {
        stats.duplicatesFound += duplicates.length;
        await mergeDuplicates(memory, duplicates);
        stats.merged++;
      }
    }

    stats.decayed = await applyDecayToAll(learnerId);
    stats.archived = await archiveStaleMemories(learnerId);
    await resolveSemanticConflicts(learnerId);

    await postConsolidationRefresh(learnerId);

    const result: ConsolidationResult = {
      learnerId,
      durationMs: Date.now() - startMs,
      stats,
      timestamp: new Date(),
    };

    eventBus.emit('consolidation.complete', result);
    return result;
  }
}
```

## Transações SQLite

Consolidação executa em transação por batch de 500 memórias:

```typescript
await db.transaction(async (tx) => {
  for (const batch of chunks(memories, 500)) {
    await processBatch(tx, batch);
  }
});
```

Rollback em caso de erro; retry com exponential backoff.

## Configuração

```typescript
const CONSOLIDATION_CONFIG = {
  similarityThresholds: {
    episodic: 0.95,
    semantic: 0.92,
    procedural: 0.85,
    error: 0.88,
  },
  archiveImportanceThreshold: 0.1,
  batchSize: 500,
  nightlyCronHour: 3,
  maxDurationMs: 120_000,
  embedBatchSize: 32,
};
```

## Métricas

| Métrica | Alvo |
|---------|------|
| `consolidation_duration_p95` | < 30s per learner |
| `dedup_rate` | 10–20% |
| `archive_rate` | 5–10% per nightly batch |
| `active_memories_per_learner` | < 5000 |
| `post_consolidation_twin_freshness` | < 1 min |

## Testes

| Caso | Assert |
|------|--------|
| `duplicate_semantic_merged` | 2→1, masteryLevel=max |
| `decay_reduces_importance` | importance menor após 7 dias |
| `archive_low_importance` | status=archived |
| `critical_error_not_archived` | permanece active |
| `twin_refreshed` | version incrementada |
| `transaction_rollback` | erro mid-batch não corrompe |

## Próximo Documento

[08_Review_Strategy.md](./08_Review_Strategy.md) — SM-2 e repetição espaçada.
