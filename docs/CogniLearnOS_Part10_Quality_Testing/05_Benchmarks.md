# Benchmarks — LLM, Embeddings e Retrieval

## Objetivo

Especificar **benchmarks de performance** para componentes de IA do CogniLearn OS: inferência LLM, geração de embeddings e retrieval RAG — com harness reprodutível e comparação entre runs.

## Escopo

| Componente | NFR | Benchmark ID |
|------------|-----|--------------|
| LLM inference | NFR-AI-001 | BENCH-LLM-* |
| Embeddings | NFR-AI-002 | BENCH-EMB-* |
| RAG retrieval | NFR-AI-002 | BENCH-RAG-* |
| Modelo RAM | NFR-AI-003 | BENCH-MEM-* |

## Localização

```
tools/benchmarks/
├── package.json
├── src/
│   ├── harness/
│   │   ├── benchmark-runner.ts
│   │   ├── device-profile.ts
│   │   └── result-reporter.ts
│   ├── llm/
│   │   ├── inference.bench.ts
│   │   └── prompts/           # prompts fixos por operação
│   ├── embeddings/
│   │   └── embed.bench.ts
│   └── rag/
│       └── retrieval.bench.ts
├── fixtures/
│   └── english-pack-sample/
└── results/                   # JSON por run (gitignored)
```

## Harness

```typescript
interface BenchmarkConfig {
  name: string;
  iterations: number;
  warmupIterations: number;
  deviceProfile: DeviceProfile;
  thresholds: {
    p50Ms: number;
    p95Ms: number;
    p99Ms: number;
  };
}

interface BenchmarkResult {
  name: string;
  runAt: string;
  deviceProfile: DeviceProfile;
  iterations: number;
  latenciesMs: number[];
  p50: number;
  p95: number;
  p99: number;
  passed: boolean;
  regression?: number; // % vs baseline
}

class BenchmarkRunner {
  async run(fn: () => Promise<void>, config: BenchmarkConfig): Promise<BenchmarkResult> {
    for (let i = 0; i < config.warmupIterations; i++) await fn();
    const latencies: number[] = [];
    for (let i = 0; i < config.iterations; i++) {
      const start = performance.now();
      await fn();
      latencies.push(performance.now() - start);
    }
    return this.computeResult(latencies, config);
  }
}
```

## Device Profiles

| Profile | CPU | RAM | Uso |
|---------|-----|-----|-----|
| `reference-mid` | Snapdragon 7 Gen 1 | 6 GB | Thresholds NFR default |
| `reference-apple` | Apple A14 | 4 GB | iOS baseline |
| `minimum` | SD 6xx | 4 GB | Deve funcionar (targets +50%) |
| `ci-stub` | Any | — | Apenas smoke (não real) |

```typescript
interface DeviceProfile {
  id: string;
  label: string;
  cpuTier: 'low' | 'mid' | 'high';
  ramGb: number;
  thresholdMultiplier: number; // 1.0 = reference, 1.5 = minimum
}
```

---

## BENCH-LLM — Inferência LLM

### Modelo

| Parâmetro | Valor |
|-----------|-------|
| Modelo | Qwen3 4B Instruct GGUF Q4_K_M |
| Runtime | llama.cpp |
| Context | 4096 tokens |

### Cenários

| ID | Operação | Prompt tokens | Max output | NFR P50 | NFR P95 |
|----|----------|---------------|------------|---------|---------|
| BENCH-LLM-01 | Explicação | 256 | 512 | 3s | 8s |
| BENCH-LLM-02 | Avaliação exercício | 128 | 256 | 2s | 5s |
| BENCH-LLM-03 | Reflection | 512 | 768 | 5s | 12s |
| BENCH-LLM-04 | Plano sessão | 384 | 512 | 3s | 8s |

### Implementação

```typescript
// llm/inference.bench.ts
describe('BENCH-LLM', () => {
  const runner = new BenchmarkRunner();
  const llm = createRealLlmRuntime(); // skip em CI sem modelo

  it('BENCH-LLM-01: explicação P95 < 8s', async () => {
    const prompt = loadPrompt('teacher-explain-past-tense');
    const result = await runner.run(
      () => llm.complete({ prompt, maxTokens: 512, temperature: 0.7 }),
      { name: 'BENCH-LLM-01', iterations: 10, warmupIterations: 2, thresholds: { p50Ms: 3000, p95Ms: 8000, p99Ms: 15000 }, deviceProfile: REFERENCE_MID },
    );
    expect(result.passed).toBe(true);
    saveResult(result);
  });
});
```

### Métricas adicionais

| Métrica | Descrição |
|---------|-----------|
| `tokensPerSecond` | output tokens / latency |
| `timeToFirstToken` | TTFT para streaming |
| `peakRamMb` | Durante inferência |

---

## BENCH-EMB — Embeddings

### Modelo

| Parâmetro | Valor |
|-----------|-------|
| Modelo | bge-small-en-v1.5 |
| Dimensão | 384 |
| Batch | 1 (query) / 32 (indexação) |

### Cenários

| ID | Operação | NFR |
|----|----------|-----|
| BENCH-EMB-01 | Embed query única | < 500ms |
| BENCH-EMB-02 | Embed batch 100 chunks | < 10s |
| BENCH-EMB-03 | Indexar pack MVP (~300 conceitos) | < 2min |

```typescript
it('BENCH-EMB-01: query embedding < 500ms', async () => {
  const result = await runner.run(
    () => embedder.embed('past tense regular verbs'),
    { thresholds: { p50Ms: 200, p95Ms: 500, p99Ms: 800 }, ... },
  );
  expect(result.p95).toBeLessThan(500);
});
```

---

## BENCH-RAG — Retrieval

### Cenários

| ID | Operação | NFR |
|----|----------|-----|
| BENCH-RAG-01 | Retrieval top-5 | < 200ms (excl. embed) |
| BENCH-RAG-02 | Retrieval end-to-end | < 500ms |
| BENCH-RAG-03 | Precision@5 | ≥ 80% no pack sample |

### Precision@5

```typescript
interface RetrievalGroundTruth {
  query: string;
  expectedConceptIds: string[];
}

const GROUND_TRUTH: RetrievalGroundTruth[] = loadJson('fixtures/retrieval-gt.json');

it('BENCH-RAG-03: precision@5 >= 0.80', async () => {
  let hits = 0;
  let total = 0;
  for (const gt of GROUND_TRUTH) {
    const results = await rag.retrieve({ query: gt.query, topK: 5 });
    const retrieved = results.flatMap(r => r.conceptIds);
    const hit = gt.expectedConceptIds.some(id => retrieved.includes(id));
    if (hit) hits++;
    total++;
  }
  expect(hits / total).toBeGreaterThanOrEqual(0.8);
});
```

---

## BENCH-MEM — Memória do Modelo

| ID | Métrica | NFR |
|----|---------|-----|
| BENCH-MEM-01 | Pico RAM modelo carregado | < 3 GB |
| BENCH-MEM-02 | RAM total app em inferência | < 4 GB em mínimo |

```typescript
it('BENCH-MEM-01: pico RAM < 3GB', async () => {
  const profiler = new MemoryProfiler();
  await llm.loadModel();
  const peak = profiler.getPeakMb();
  expect(peak).toBeLessThan(3072);
});
```

## Baseline e Regressão

```json
// results/baseline-reference-mid.json
{
  "BENCH-LLM-01": { "p50": 2800, "p95": 7200, "recordedAt": "2026-06-01" },
  "BENCH-EMB-01": { "p50": 150, "p95": 420 }
}
```

### Regra de regressão

| Mudança P95 | Acção |
|-------------|-------|
| < +10% | ✅ Pass |
| +10% a +20% | ⚠️ Warning |
| > +20% | ❌ Fail release |

## Execução

```bash
# Requer modelo GGUF local
export LLM_MODEL_PATH=./models/qwen3-4b-q4_k_m.gguf
pnpm benchmark

# Subset
pnpm benchmark -- --grep BENCH-LLM

# Comparar com baseline
pnpm benchmark:compare --baseline results/baseline.json
```

## CI Integration

| Job | Quando | Modelo |
|-----|--------|--------|
| `benchmark-smoke` | PR | Stub (sanidade harness) |
| `benchmark-full` | Nightly | Real (self-hosted runner) |
| `benchmark-release` | Release tag | Real + ambos profiles |

### Self-hosted runner

Requisitos:
- 8 GB RAM
- Modelo GGUF em cache
- Android device opcional para perfil mobile

## Reporting

```typescript
interface BenchmarkReport {
  runId: string;
  gitSha: string;
  deviceProfile: string;
  results: BenchmarkResult[];
  summary: { passed: number; failed: number; warnings: number };
}
```

Output: `results/benchmark-{date}.json` + comentário automático em PR (nightly).

## Referências

- NFR-AI: Parte 1 — `06_Non_Functional_Requirements.md`
- Performance: [06_Performance.md](./06_Performance.md)
- LLM: Parte 3 — `02_LLM_Runtime.md`
