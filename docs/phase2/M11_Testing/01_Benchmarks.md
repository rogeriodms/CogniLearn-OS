# M11 — Benchmarks de IA

> **Documento:** 01_Benchmarks.md  
> **Módulo:** M11 Testing  
> **Localização código:** `tools/benchmarks/`  
> **Alinhamento:** Part 10 `05_Benchmarks.md`, NFR-AI-001/002/003

---

## 1. Objetivo e Escopo

Especificar **benchmarks de performance reprodutíveis** para componentes de IA do CogniLearn OS: inferência LLM (llama.cpp), geração de embeddings (bge-small-en-v1.5) e retrieval RAG — com harness TypeScript, device profiles, baselines versionados e integração Turborepo/CI.

### Dentro do escopo

- Harness `BenchmarkRunner` com percentis P50/P95/P99
- Cenários BENCH-LLM-*, BENCH-EMB-*, BENCH-RAG-*, BENCH-MEM-*
- Device profiles e multiplicadores de threshold
- Baseline JSON e detecção de regressão
- Jobs CI: smoke (PR), full (nightly), release

### Fora do escopo

- Optimização de modelos → M07 AI Runtime
- Precision de conteúdo pedagógico → M10 Knowledge Packs
- UI loading states → M09 + [05_Performance.md](./05_Performance.md)

---

## 2. Contexto (Fase 1 → Fase 2)

| Fase 1 | Fase 2 | Evolução |
|--------|--------|----------|
| IDs BENCH-* | Mantidos | Rastreabilidade 1:1 |
| Harness conceptual | Implementação TS completa | `tools/benchmarks/src/harness/` |
| Device profiles | 4 profiles + multiplicador | Config JSON versionado |
| CI nightly | 3 jobs distintos | smoke / full / release |
| Comando `pnpm benchmark` | Task turbo `benchmark` | Cache desactivado |

---

## 3. Mapa NFR → Benchmark

| NFR ID | Descrição | Benchmark IDs |
|--------|-----------|---------------|
| NFR-AI-001 | Latência LLM P50/P95/P99 | BENCH-LLM-01..04 |
| NFR-AI-002 | Embeddings + retrieval | BENCH-EMB-01..03, BENCH-RAG-01..03 |
| NFR-AI-003 | RAM modelo < 3 GB | BENCH-MEM-01, BENCH-MEM-02 |
| NFR-PERF-001 | Hardware mínimo funcional | Profile `minimum` (+50% threshold) |

---

## 4. Arquitectura do Harness

```mermaid
flowchart TB
    subgraph CLI
        CMD[pnpm benchmark]
    end

    subgraph Harness["tools/benchmarks"]
        BR[BenchmarkRunner]
        DP[DeviceProfileLoader]
        RR[ResultReporter]
        MC[MemoryProfiler]
    end

    subgraph Targets
        LLM[llm-runtime]
        EMB[EmbeddingPort]
        RAG[rag-engine]
    end

    subgraph Output
        JSON[results/*.json]
        BASE[baseline-*.json]
        PR[PR comment nightly]
    end

    CMD --> BR
    BR --> DP
    BR --> LLM
    BR --> EMB
    BR --> RAG
    BR --> MC
    BR --> RR
    RR --> JSON
    RR --> BASE
    RR --> PR
```

### Estrutura de pastas

```
tools/benchmarks/
├── package.json                    # @cognilearn/benchmarks
├── turbo.json                      # task benchmark local
├── src/
│   ├── harness/
│   │   ├── benchmark-runner.ts
│   │   ├── device-profile.ts
│   │   ├── memory-profiler.ts
│   │   ├── result-reporter.ts
│   │   └── regression-checker.ts
│   ├── llm/
│   │   ├── inference.bench.ts
│   │   └── prompts/
│   │       ├── teacher-explain-past-tense.txt
│   │       ├── examiner-evaluate-fill-blank.txt
│   │       ├── reflection-session-summary.txt
│   │       └── planner-session-outline.txt
│   ├── embeddings/
│   │   └── embed.bench.ts
│   ├── rag/
│   │   └── retrieval.bench.ts
│   └── index.ts
├── fixtures/
│   ├── english-pack-sample/
│   └── retrieval-gt.json
├── profiles/
│   ├── reference-mid.json
│   ├── reference-apple.json
│   ├── minimum.json
│   └── ci-stub.json
└── results/                        # gitignored except baseline
    ├── baseline-reference-mid.json
    └── .gitkeep
```

---

## 5. Contratos TypeScript

```typescript
// tools/benchmarks/src/harness/types.ts

export interface DeviceProfile {
  id: string;
  label: string;
  cpuTier: 'low' | 'mid' | 'high';
  ramGb: number;
  /** 1.0 = reference thresholds; 1.5 = minimum hardware */
  thresholdMultiplier: number;
  platform?: 'android' | 'ios' | 'node';
}

export interface BenchmarkThresholds {
  p50Ms: number;
  p95Ms: number;
  p99Ms: number;
}

export interface BenchmarkConfig {
  id: string;
  name: string;
  iterations: number;
  warmupIterations: number;
  deviceProfile: DeviceProfile;
  thresholds: BenchmarkThresholds;
  tags: string[];
}

export interface BenchmarkResult {
  id: string;
  name: string;
  runAt: string;
  gitSha: string;
  deviceProfile: DeviceProfile;
  iterations: number;
  latenciesMs: number[];
  p50: number;
  p95: number;
  p99: number;
  passed: boolean;
  regressionPct?: number;
  extras?: Record<string, number | string>;
}

export interface BenchmarkReport {
  runId: string;
  gitSha: string;
  deviceProfileId: string;
  startedAt: string;
  finishedAt: string;
  results: BenchmarkResult[];
  summary: {
    passed: number;
    failed: number;
    warnings: number;
  };
}

export interface RegressionRule {
  warnPct: number;   // default 10
  failPct: number;   // default 20
}
```

### BenchmarkRunner

```typescript
// tools/benchmarks/src/harness/benchmark-runner.ts
import { performance } from 'node:perf_hooks';
import type { BenchmarkConfig, BenchmarkResult } from './types';

function percentile(sorted: number[], p: number): number {
  const idx = Math.ceil((p / 100) * sorted.length) - 1;
  return sorted[Math.max(0, idx)] ?? 0;
}

export class BenchmarkRunner {
  constructor(
    private readonly gitSha: string = process.env.GIT_SHA ?? 'local',
  ) {}

  async run(
    fn: () => Promise<void> | void,
    config: BenchmarkConfig,
  ): Promise<BenchmarkResult> {
    const mult = config.deviceProfile.thresholdMultiplier;

    for (let i = 0; i < config.warmupIterations; i++) {
      await fn();
    }

    const latencies: number[] = [];
    for (let i = 0; i < config.iterations; i++) {
      const start = performance.now();
      await fn();
      latencies.push(performance.now() - start);
    }

    const sorted = [...latencies].sort((a, b) => a - b);
    const p50 = percentile(sorted, 50);
    const p95 = percentile(sorted, 95);
    const p99 = percentile(sorted, 99);

    const thresholds = {
      p50Ms: config.thresholds.p50Ms * mult,
      p95Ms: config.thresholds.p95Ms * mult,
      p99Ms: config.thresholds.p99Ms * mult,
    };

    const passed = p95 <= thresholds.p95Ms && p50 <= thresholds.p50Ms;

    return {
      id: config.id,
      name: config.name,
      runAt: new Date().toISOString(),
      gitSha: this.gitSha,
      deviceProfile: config.deviceProfile,
      iterations: config.iterations,
      latenciesMs: latencies,
      p50,
      p95,
      p99,
      passed,
    };
  }
}
```

---

## 6. Device Profiles

| Profile ID | CPU | RAM | Multiplier | Uso |
|------------|-----|-----|------------|-----|
| `reference-mid` | Snapdragon 7 Gen 1 | 6 GB | 1.0 | Thresholds NFR default |
| `reference-apple` | Apple A14 | 4 GB | 1.0 | iOS baseline |
| `minimum` | SD 6xx | 4 GB | 1.5 | Deve funcionar (+50% latência) |
| `ci-stub` | Any | — | 0.1 | Smoke harness only |

```json
{
  "id": "reference-mid",
  "label": "Android mid-range reference",
  "cpuTier": "mid",
  "ramGb": 6,
  "thresholdMultiplier": 1.0,
  "platform": "android"
}
```

### Selecção de profile

```bash
# Default
pnpm benchmark

# Profile específico
BENCH_DEVICE_PROFILE=minimum pnpm benchmark

# iOS baseline
BENCH_DEVICE_PROFILE=reference-apple pnpm benchmark -- --grep BENCH-LLM
```

---

## 7. BENCH-LLM — Inferência LLM

### Modelo de referência

| Parâmetro | Valor |
|-----------|-------|
| Modelo | Qwen3 4B Instruct GGUF Q4_K_M |
| Runtime | llama.cpp via `@cognilearn/llm-runtime` |
| Context window | 4096 tokens |
| Temperature | 0.7 (benchmark); 0.0 (regression compare) |

### Cenários

| ID | Operação | Prompt tokens | Max output | P50 NFR | P95 NFR |
|----|----------|---------------|------------|---------|---------|
| BENCH-LLM-01 | Explicação pedagógica | 256 | 512 | 3000ms | 8000ms |
| BENCH-LLM-02 | Avaliação exercício | 128 | 256 | 2000ms | 5000ms |
| BENCH-LLM-03 | Reflection metacognitiva | 512 | 768 | 5000ms | 12000ms |
| BENCH-LLM-04 | Plano de sessão | 384 | 512 | 3000ms | 8000ms |

### Implementação de referência

```typescript
// tools/benchmarks/src/llm/inference.bench.ts
import { describe, it, expect, beforeAll } from 'vitest';
import { readFileSync } from 'node:fs';
import { BenchmarkRunner } from '../harness/benchmark-runner';
import { loadDeviceProfile } from '../harness/device-profile';
import { createRealLlmRuntime, isModelAvailable } from './llm-factory';
import { saveResult } from '../harness/result-reporter';

const REFERENCE_MID = loadDeviceProfile('reference-mid');

describe('BENCH-LLM', () => {
  const runner = new BenchmarkRunner();
  let llm: Awaited<ReturnType<typeof createRealLlmRuntime>>;

  beforeAll(async () => {
    if (!isModelAvailable()) {
      console.warn('LLM_MODEL_PATH not set — skipping real benchmarks');
      return;
    }
    llm = await createRealLlmRuntime();
    await llm.warmup();
  });

  it('BENCH-LLM-01: explicação P95 < 8s (reference-mid)', async () => {
    if (!llm) return;

    const prompt = readFileSync(
      new URL('./prompts/teacher-explain-past-tense.txt', import.meta.url),
      'utf-8',
    );

    const result = await runner.run(
      () =>
        llm.complete({
          prompt,
          maxTokens: 512,
          temperature: 0.7,
          templateId: 'teacher-explain',
        }),
      {
        id: 'BENCH-LLM-01',
        name: 'LLM explanation past tense',
        iterations: 10,
        warmupIterations: 2,
        deviceProfile: REFERENCE_MID,
        thresholds: { p50Ms: 3000, p95Ms: 8000, p99Ms: 15000 },
        tags: ['llm', 'p0'],
      },
    );

    saveResult(result);
    expect(result.passed).toBe(true);
  });

  it('BENCH-LLM-02: avaliação exercício P95 < 5s', async () => {
    if (!llm) return;

    const prompt = readFileSync(
      new URL('./prompts/examiner-evaluate-fill-blank.txt', import.meta.url),
      'utf-8',
    );

    const result = await runner.run(
      () =>
        llm.complete({
          prompt,
          maxTokens: 256,
          temperature: 0.3,
          templateId: 'examiner-evaluate',
        }),
      {
        id: 'BENCH-LLM-02',
        name: 'LLM exercise evaluation',
        iterations: 10,
        warmupIterations: 2,
        deviceProfile: REFERENCE_MID,
        thresholds: { p50Ms: 2000, p95Ms: 5000, p99Ms: 10000 },
        tags: ['llm', 'p0'],
      },
    );

    saveResult(result);
    expect(result.passed).toBe(true);
  });

  it('BENCH-LLM-03: reflection P95 < 12s', async () => {
    if (!llm) return;

    const prompt = readFileSync(
      new URL('./prompts/reflection-session-summary.txt', import.meta.url),
      'utf-8',
    );

    const result = await runner.run(
      () =>
        llm.complete({
          prompt,
          maxTokens: 768,
          temperature: 0.7,
          templateId: 'reflection-prompt',
        }),
      {
        id: 'BENCH-LLM-03',
        name: 'LLM reflection',
        iterations: 8,
        warmupIterations: 2,
        deviceProfile: REFERENCE_MID,
        thresholds: { p50Ms: 5000, p95Ms: 12000, p99Ms: 20000 },
        tags: ['llm', 'p1'],
      },
    );

    saveResult(result);
    expect(result.passed).toBe(true);
  });

  it('BENCH-LLM-04: plano sessão P95 < 8s', async () => {
    if (!llm) return;

    const prompt = readFileSync(
      new URL('./prompts/planner-session-outline.txt', import.meta.url),
      'utf-8',
    );

    const result = await runner.run(
      () =>
        llm.complete({
          prompt,
          maxTokens: 512,
          temperature: 0.5,
          templateId: 'planner-outline',
        }),
      {
        id: 'BENCH-LLM-04',
        name: 'LLM session plan',
        iterations: 10,
        warmupIterations: 2,
        deviceProfile: REFERENCE_MID,
        thresholds: { p50Ms: 3000, p95Ms: 8000, p99Ms: 15000 },
        tags: ['llm', 'p1'],
      },
    );

    saveResult(result);
    expect(result.passed).toBe(true);
  });
});
```

### Métricas adicionais LLM

| Métrica | Campo `extras` | Descrição |
|---------|----------------|-----------|
| `tokensPerSecond` | number | output tokens / latency |
| `timeToFirstTokenMs` | number | TTFT streaming |
| `peakRamMb` | number | Durante inferência |
| `promptTokens` | number | Tokens de entrada |
| `completionTokens` | number | Tokens gerados |

---

## 8. BENCH-EMB — Embeddings

### Modelo

| Parâmetro | Valor |
|-----------|-------|
| Modelo | bge-small-en-v1.5 |
| Dimensão | 384 |
| Batch query | 1 |
| Batch indexação | 32 |

### Cenários

| ID | Operação | Iterations | P50 | P95 |
|----|----------|------------|-----|-----|
| BENCH-EMB-01 | Embed query única | 50 | 200ms | 500ms |
| BENCH-EMB-02 | Embed batch 100 chunks | 5 | — | 10000ms |
| BENCH-EMB-03 | Indexar pack MVP (~300 conceitos) | 1 | — | 120000ms |

```typescript
// tools/benchmarks/src/embeddings/embed.bench.ts
import { describe, it, expect, beforeAll } from 'vitest';
import { BenchmarkRunner } from '../harness/benchmark-runner';
import { loadDeviceProfile } from '../harness/device-profile';
import { createEmbedder } from './embedder-factory';

describe('BENCH-EMB', () => {
  const runner = new BenchmarkRunner();
  const profile = loadDeviceProfile('reference-mid');
  let embedder: Awaited<ReturnType<typeof createEmbedder>>;

  beforeAll(async () => {
    embedder = await createEmbedder();
  });

  it('BENCH-EMB-01: query embedding P95 < 500ms', async () => {
    const result = await runner.run(
      () => embedder.embed('past tense regular verbs'),
      {
        id: 'BENCH-EMB-01',
        name: 'Single query embedding',
        iterations: 50,
        warmupIterations: 5,
        deviceProfile: profile,
        thresholds: { p50Ms: 200, p95Ms: 500, p99Ms: 800 },
        tags: ['embedding', 'p0'],
      },
    );
    expect(result.p95).toBeLessThan(500 * profile.thresholdMultiplier);
  });

  it('BENCH-EMB-02: batch 100 chunks P95 < 10s', async () => {
    const chunks = Array.from({ length: 100 }, (_, i) => `chunk-${i} content sample`);
    const result = await runner.run(
      () => embedder.embedBatch(chunks),
      {
        id: 'BENCH-EMB-02',
        name: 'Batch 100 embeddings',
        iterations: 5,
        warmupIterations: 1,
        deviceProfile: profile,
        thresholds: { p50Ms: 5000, p95Ms: 10000, p99Ms: 15000 },
        tags: ['embedding', 'p1'],
      },
    );
    expect(result.passed).toBe(true);
  });
});
```

---

## 9. BENCH-RAG — Retrieval

### Cenários

| ID | Operação | Métrica | Target |
|----|----------|---------|--------|
| BENCH-RAG-01 | Retrieval top-5 (sem embed) | P95 latency | < 200ms |
| BENCH-RAG-02 | Retrieval end-to-end (com embed) | P95 latency | < 500ms |
| BENCH-RAG-03 | Precision@5 | Accuracy | ≥ 80% |

### Ground truth fixture

```typescript
// fixtures/retrieval-gt.json (excerpt)
[
  {
    "query": "how to form past tense regular verbs",
    "expectedConceptIds": ["concept-past-tense-regular", "concept-ed-suffix"]
  },
  {
    "query": "difference between was and were",
    "expectedConceptIds": ["concept-past-be-was-were"]
  }
]
```

### Precision@5

```typescript
// tools/benchmarks/src/rag/retrieval.bench.ts
import groundTruth from '../../fixtures/retrieval-gt.json';
import { createRagEngineWithMiniPack } from './rag-factory';

describe('BENCH-RAG', () => {
  it('BENCH-RAG-03: precision@5 >= 0.80', async () => {
    const rag = await createRagEngineWithMiniPack();
    let hits = 0;

    for (const gt of groundTruth) {
      const results = await rag.retrieve({ query: gt.query, topK: 5 });
      const retrieved = results.flatMap((r) => r.conceptIds);
      const hit = gt.expectedConceptIds.some((id) => retrieved.includes(id));
      if (hit) hits++;
    }

    const precision = hits / groundTruth.length;
    expect(precision).toBeGreaterThanOrEqual(0.8);
  });
});
```

---

## 10. BENCH-MEM — Memória RAM

| ID | Métrica | Target | Profile |
|----|---------|--------|---------|
| BENCH-MEM-01 | Pico RAM modelo carregado | < 3072 MB | reference-mid |
| BENCH-MEM-02 | RAM total app em inferência | < 4096 MB | minimum |

```typescript
// tools/benchmarks/src/harness/memory-profiler.ts
export class MemoryProfiler {
  private peakMb = 0;
  private interval?: ReturnType<typeof setInterval>;

  startSampling(intervalMs = 100): void {
    this.peakMb = 0;
    this.interval = setInterval(() => {
      const rss = process.memoryUsage().rss / (1024 * 1024);
      this.peakMb = Math.max(this.peakMb, rss);
    }, intervalMs);
  }

  stopSampling(): number {
    if (this.interval) clearInterval(this.interval);
    return this.peakMb;
  }

  getPeakMb(): number {
    return this.peakMb;
  }
}
```

---

## 11. Baseline e Regressão

### Formato baseline

```json
{
  "profileId": "reference-mid",
  "recordedAt": "2026-06-01T00:00:00Z",
  "gitSha": "abc1234",
  "results": {
    "BENCH-LLM-01": { "p50": 2800, "p95": 7200, "p99": 11000 },
    "BENCH-LLM-02": { "p50": 1500, "p95": 4200, "p99": 6500 },
    "BENCH-EMB-01": { "p50": 150, "p95": 420, "p99": 580 },
    "BENCH-RAG-02": { "p50": 280, "p95": 450, "p99": 620 }
  }
}
```

### Regras de regressão

| Mudança P95 vs baseline | Acção CI | Acção release |
|---------------------------|----------|---------------|
| < +10% | Pass | Pass |
| +10% a +20% | Warning (issue) | Warning + aprovação manual |
| > +20% | Fail nightly | Fail release |

```typescript
// tools/benchmarks/src/harness/regression-checker.ts
export function checkRegression(
  current: BenchmarkResult,
  baseline: { p50: number; p95: number },
  rules: RegressionRule = { warnPct: 10, failPct: 20 },
): 'pass' | 'warn' | 'fail' {
  const regressionPct = ((current.p95 - baseline.p95) / baseline.p95) * 100;
  if (regressionPct > rules.failPct) return 'fail';
  if (regressionPct > rules.warnPct) return 'warn';
  return 'pass';
}
```

### Actualizar baseline

```bash
# Após release aprovado com benchmarks verdes
pnpm benchmark -- --update-baseline --profile reference-mid
git add tools/benchmarks/results/baseline-reference-mid.json
# Commit manual com aprovação tech lead
```

---

## 12. Comandos e Turborepo

### package.json (raiz)

```json
{
  "scripts": {
    "benchmark": "turbo run benchmark --filter=@cognilearn/benchmarks",
    "benchmark:compare": "pnpm --filter @cognilearn/benchmarks compare",
    "benchmark:smoke": "turbo run benchmark:smoke --filter=@cognilearn/benchmarks"
  }
}
```

### Execução local

```bash
# Requer modelo GGUF
export LLM_MODEL_PATH=./models/qwen3-4b-q4_k_m.gguf
export EMBED_MODEL_PATH=./models/bge-small-en-v1.5

# Suite completa
pnpm benchmark

# Subset LLM
pnpm benchmark -- --grep BENCH-LLM

# Comparar com baseline
pnpm benchmark:compare --baseline tools/benchmarks/results/baseline-reference-mid.json

# Smoke (CI — sem modelo real)
pnpm benchmark:smoke
```

### turbo.json task

```json
{
  "benchmark": {
    "dependsOn": ["^build"],
    "cache": false,
    "env": ["LLM_MODEL_PATH", "EMBED_MODEL_PATH", "BENCH_DEVICE_PROFILE"]
  },
  "benchmark:smoke": {
    "dependsOn": ["build"],
    "cache": false
  }
}
```

---

## 13. Integração CI

| Job | Trigger | Modelo | Duração max | Gate |
|-----|---------|--------|-------------|------|
| `benchmark-smoke` | PR | Stub / harness only | 2 min | Merge (sanidade) |
| `benchmark-full` | Nightly cron | Real GGUF | 45 min | Issue se fail |
| `benchmark-release` | Tag `v*` | Real + 2 profiles | 60 min | Block release |

### Workflow excerpt (nightly)

```yaml
# .github/workflows/nightly.yml (excerpt)
benchmark-full:
  runs-on: [self-hosted, llm-benchmark]
  steps:
    - uses: actions/checkout@v4
    - uses: pnpm/action-setup@v4
    - run: pnpm install --frozen-lockfile
    - run: pnpm turbo build
    - name: Run benchmarks
      env:
        LLM_MODEL_PATH: /cache/models/qwen3-4b-q4_k_m.gguf
        GIT_SHA: ${{ github.sha }}
      run: pnpm benchmark -- --fail-on-regression
    - uses: actions/upload-artifact@v4
      with:
        name: benchmark-results
        path: tools/benchmarks/results/
```

### Self-hosted runner requirements

| Recurso | Mínimo |
|---------|--------|
| RAM | 8 GB |
| CPU | 4 cores ARM64/x64 |
| Disco | 10 GB (modelos em cache) |
| Labels | `self-hosted`, `llm-benchmark` |

---

## 14. Reporting e Artefactos

```typescript
interface BenchmarkReport {
  runId: string;
  gitSha: string;
  deviceProfile: string;
  results: BenchmarkResult[];
  summary: { passed: number; failed: number; warnings: number };
}
```

| Output | Localização | Retenção |
|--------|-------------|----------|
| JSON run | `results/benchmark-{date}.json` | 90 dias CI |
| Baseline | `results/baseline-*.json` | Git tracked |
| PR comment | GitHub API nightly | Último run |
| Trend dashboard | Futuro — M12 observability | — |

---

## 15. Tabela de Decisão — Quando correr benchmarks

| Evento | Smoke | Full | Release |
|--------|-------|------|---------|
| PR tocando `llm-runtime` | ✅ | — | — |
| PR tocando `rag-engine` | ✅ | — | — |
| Merge main | — | ✅ nightly | — |
| Tag release | — | — | ✅ |
| Alteração quantização modelo | — | ✅ ad-hoc | ✅ |
| Regressão reportada | — | ✅ | — |

---

## 16. Critérios de Aceite

| ID | Critério | Verificação |
|----|----------|-------------|
| AC-M11-01-01 | Harness calcula P50/P95/P99 | Unit test runner |
| AC-M11-01-02 | 4 device profiles configurados | `profiles/*.json` |
| AC-M11-01-03 | BENCH-LLM-01..04 implementados | `pnpm benchmark --grep BENCH-LLM` |
| AC-M11-01-04 | BENCH-RAG-03 precision ≥ 0.80 | Ground truth fixture |
| AC-M11-01-05 | Regressão > 20% falha release | `regression-checker.ts` |
| AC-M11-01-06 | Smoke job < 2 min em CI | Workflow metrics |

---

## 17. Troubleshooting

| Problema | Causa provável | Solução |
|----------|----------------|---------|
| Skip all LLM benches | `LLM_MODEL_PATH` unset | Export path ou usar smoke |
| P95 flaky entre runs | Thermal throttling | Cooldown 30s entre iterations |
| Precision@5 baixa | Pack fixture desactualizado | Actualizar `retrieval-gt.json` |
| OOM em BENCH-MEM | Modelo Q8 | Usar Q4_K_M |
| CI smoke fail | Harness import error | `pnpm turbo build` primeiro |

---

## 18. Referências

- Part 10 `05_Benchmarks.md`
- M07 AI Runtime — quantização e runtime
- M06 Offline RAG — retrieval pipeline
- [05_Performance.md](./05_Performance.md) — NFR consolidados
- M12 DevOps — workflows CI

*Atualizado: Junho 2026*
