# Cache (LRU In-Memory)

## Objetivo

Documentar a **estratégia de cache in-memory** no CogniLearn OS: LRU cache para leituras frequentes, invalidação, limites de memória e integração com TanStack Query na camada UI.

---

## Visão Geral

```
┌─────────────────────────────────────────────────────────┐
│  UI (TanStack Query)     ← cache React (staleTime)      │
├─────────────────────────────────────────────────────────┤
│  Application / Engines                                  │
├─────────────────────────────────────────────────────────┤
│  Repository + LruCache   ← cache in-process (shared)    │
├─────────────────────────────────────────────────────────┤
│  SQLite (fonte de verdade)                              │
└─────────────────────────────────────────────────────────┘
```

**Dois níveis de cache**:
1. **TanStack Query** (mobile) — cache de ViewModels para UI.
2. **LRU in-memory** (shared) — cache de entidades/queries pesadas nos engines.

---

## Implementação LRU

```typescript
// packages/shared/src/infrastructure/cache/LruCache.ts
export interface CacheOptions {
  maxSize: number;
  ttlMs?: number;
}

interface CacheEntry<T> {
  value: T;
  expiresAt?: number;
}

export class LruCache<T> {
  private cache = new Map<string, CacheEntry<T>>();

  constructor(private readonly options: CacheOptions) {}

  get(key: string): T | undefined {
    const entry = this.cache.get(key);
    if (!entry) return undefined;

    if (entry.expiresAt && Date.now() > entry.expiresAt) {
      this.cache.delete(key);
      return undefined;
    }

    // Move to end (most recently used)
    this.cache.delete(key);
    this.cache.set(key, entry);
    return entry.value;
  }

  set(key: string, value: T): void {
    if (this.cache.has(key)) {
      this.cache.delete(key);
    }

    while (this.cache.size >= this.options.maxSize) {
      const firstKey = this.cache.keys().next().value;
      if (firstKey) this.cache.delete(firstKey);
    }

    const expiresAt = this.options.ttlMs
      ? Date.now() + this.options.ttlMs
      : undefined;

    this.cache.set(key, { value, expiresAt });
  }

  delete(key: string): void {
    this.cache.delete(key);
  }

  deleteByPrefix(prefix: string): void {
    for (const key of this.cache.keys()) {
      if (key.startsWith(prefix)) this.cache.delete(key);
    }
  }

  clear(): void {
    this.cache.clear();
  }

  get size(): number {
    return this.cache.size;
  }
}
```

---

## Caches por Domínio

| Cache | Chave | maxSize | TTL | Conteúdo |
|-------|-------|---------|-----|----------|
| `learnerCache` | `learner:{id}` | 10 | 5 min | Learner |
| `masteryCache` | `mastery:{learnerId}` | 20 | 2 min | MasteryScore[] |
| `twinCache` | `twin:{learnerId}` | 10 | 1 min | DigitalTwin |
| `lessonCache` | `lesson:{id}` | 50 | 10 min | Lesson |
| `packCache` | `packs:installed` | 5 | 5 min | KnowledgePack[] |
| `embeddingCache` | `emb:{packId}` | 10 | 30 min | EmbeddingRecord[] |
| `settingsCache` | `settings:all` | 1 | 5 min | Record<string,string> |

```typescript
// packages/shared/src/infrastructure/cache/cacheRegistry.ts
export const cacheRegistry = {
  learners: new LruCache<Learner>({ maxSize: 10, ttlMs: 5 * 60_000 }),
  mastery: new LruCache<MasteryScore[]>({ maxSize: 20, ttlMs: 2 * 60_000 }),
  twins: new LruCache<DigitalTwin>({ maxSize: 10, ttlMs: 60_000 }),
  lessons: new LruCache<Lesson>({ maxSize: 50, ttlMs: 10 * 60_000 }),
  packs: new LruCache<KnowledgePack[]>({ maxSize: 5, ttlMs: 5 * 60_000 }),
  embeddings: new LruCache<EmbeddingRecord[]>({ maxSize: 10, ttlMs: 30 * 60_000 }),
  settings: new LruCache<Record<string, string>>({ maxSize: 1, ttlMs: 5 * 60_000 }),
};
```

---

## Cache-Aside no Repositório

```typescript
export class CachedMasteryScoreRepository implements IMasteryScoreRepository {
  constructor(
    private readonly inner: DrizzleMasteryScoreRepository,
    private readonly cache: LruCache<MasteryScore[]>,
  ) {}

  async findByLearner(learnerId: string): Promise<MasteryScore[]> {
    const cacheKey = `mastery:${learnerId}`;
    const cached = this.cache.get(cacheKey);
    if (cached) return cached;

    const scores = await this.inner.findByLearner(learnerId);
    this.cache.set(cacheKey, scores);
    return scores;
  }

  async upsert(score: MasteryScore, tx?: Transaction): Promise<MasteryScore> {
    const result = await this.inner.upsert(score, tx);
    this.cache.delete(`mastery:${score.learnerId}`);
    return result;
  }
}
```

**Padrão decorator**: `CachedXRepository` envolve implementação Drizzle.

---

## Invalidação

### Por evento de domínio

```typescript
eventBus.on('MasteryUpdated', ({ learnerId }) => {
  cacheRegistry.mastery.delete(`mastery:${learnerId}`);
});

eventBus.on('SessionCompleted', ({ learnerId }) => {
  cacheRegistry.mastery.delete(`mastery:${learnerId}`);
  cacheRegistry.twins.delete(`twin:${learnerId}`);
});

eventBus.on('PackInstalled', ({ packId }) => {
  cacheRegistry.packs.clear();
  cacheRegistry.lessons.deleteByPrefix('lesson:');
  cacheRegistry.embeddings.delete(`emb:${packId}`);
});
```

### Por prefixo

```typescript
function invalidateLearnerCaches(learnerId: string): void {
  cacheRegistry.mastery.delete(`mastery:${learnerId}`);
  cacheRegistry.twins.delete(`twin:${learnerId}`);
  cacheRegistry.learners.delete(`learner:${learnerId}`);
}
```

---

## Embeddings — Cache Especial

Embeddings são **grandes** (~1.5 KB cada × milhares). Estratégia:

1. Cache por pack (array completo) — máx. 10 packs.
2. LRU eviction quando memória pressionada.
3. Não cachear embeddings individuais (overhead de chaves).

```typescript
async function getPackEmbeddings(packId: string): Promise<EmbeddingRecord[]> {
  const key = `emb:${packId}`;
  let embeddings = cacheRegistry.embeddings.get(key);

  if (!embeddings) {
    embeddings = await embeddingRepo.findByPack(packId);
    cacheRegistry.embeddings.set(key, embeddings);
  }

  return embeddings;
}
```

**Estimativa memória**: 10 packs × 2000 chunks × 1.5 KB ≈ 30 MB worst case — monitorizar.

---

## Integração com TanStack Query

| Camada | Responsabilidade |
|--------|------------------|
| LRU (engines) | Evitar queries SQLite repetidas na mesma operação |
| TanStack Query (UI) | Evitar re-fetch entre ecrãs e re-renders |

```typescript
// staleTime alinhado com TTL do LRU
useQuery({
  queryKey: queryKeys.mastery.byLearner(learnerId),
  queryFn: () => masteryFacade.getScores(learnerId),
  staleTime: 2 * 60_000, // igual masteryCache TTL
});
```

**Não duplicar**: se TanStack Query já tem dados fresh, o facade pode saltar LRU hit desnecessário — LRU é optimização intra-request/engine.

---

## Pressão de Memória

```typescript
import { AppState } from 'react-native';

AppState.addEventListener('memoryWarning', () => {
  cacheRegistry.embeddings.clear();
  cacheRegistry.lessons.clear();
  // Manter learners e settings (pequenos)
});

AppState.addEventListener('change', (state) => {
  if (state === 'background') {
    cacheRegistry.embeddings.clear();
  }
});
```

---

## O que NÃO cachear

| Dado | Razão |
|------|-------|
| Sessão activa | Muda a cada resposta |
| exercise_attempts em curso | Consistência crítica |
| Resultado inferência LLM | Não determinístico no MVP |
| analytics_events writes | Append-only, sem read cache |

---

## Métricas (Debug)

```typescript
if (__DEV__) {
  setInterval(() => {
    console.debug('[Cache] sizes:', {
      mastery: cacheRegistry.mastery.size,
      embeddings: cacheRegistry.embeddings.size,
      lessons: cacheRegistry.lessons.size,
    });
  }, 30_000);
}
```

---

## Testes

```typescript
describe('LruCache', () => {
  it('evicta entrada mais antiga quando maxSize atingido', () => {
    const cache = new LruCache<string>({ maxSize: 2 });
    cache.set('a', '1');
    cache.set('b', '2');
    cache.set('c', '3');
    expect(cache.get('a')).toBeUndefined();
    expect(cache.get('b')).toBe('2');
  });

  it('respeita TTL', async () => {
    const cache = new LruCache<string>({ maxSize: 10, ttlMs: 50 });
    cache.set('key', 'value');
    await sleep(60);
    expect(cache.get('key')).toBeUndefined();
  });
});
```

---

## Próximo Documento

[07_Backup.md](./07_Backup.md) — backup e restore.
