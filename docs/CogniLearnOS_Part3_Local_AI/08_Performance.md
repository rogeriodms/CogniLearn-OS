# Performance da IA Local

## Objetivo

Definir estratégias de otimização de **latência**, **throughput** e **consumo de recursos** para inferência local com llama.cpp e Qwen3 4B Q4_K_M no CogniLearn OS.

## Métricas-Chave

| Métrica | Definição | Alvo MVP (desktop) | Alvo v1.0 |
|---------|-----------|-------------------|-----------|
| **TTFT** | Time To First Token | < 2.0s | < 0.8s (GPU) |
| **TPS** | Tokens por segundo (generation) | > 15 | > 40 |
| **Prompt processing** | Tokens/segundo no prefill | > 500 | > 2000 |
| **RAM pico** | Memória durante inferência | < 5 GB | < 4 GB |
| **Cold start** | Tempo até primeiro `isReady()` | < 10s | < 5s |
| **Context build** | Montagem sem inferência | < 200ms | < 100ms |

## Profiling

### Instrumentação por fase

```typescript
interface PerformanceSpan {
  name: string;
  startMs: number;
  endMs: number;
  metadata?: Record<string, number>;
}

class PipelineProfiler {
  private spans: PerformanceSpan[] = [];

  start(name: string): () => void {
    const startMs = performance.now();
    return () => {
      this.spans.push({ name, startMs, endMs: performance.now() });
    };
  }

  report(): PerformanceReport {
    return {
      spans: this.spans,
      totalMs: this.spans.reduce((s, x) => s + (x.endMs - x.startMs), 0),
    };
  }
}
```

### Spans monitorizados

| Span | Componente |
|------|------------|
| `context.twin_load` | Digital Twin query |
| `context.memory_query` | Embedding search |
| `context.rag_retrieval` | Vector index |
| `context.truncation` | Token budget |
| `prompt.build` | Prompt Engine |
| `inference.prefill` | Prompt processing llama.cpp |
| `inference.generation` | Token generation |
| `validation.schema` | Zod parse |
| `post.memory_write` | SQLite persist |

## Otimizações de Runtime llama.cpp

### 1. GPU Offload

```json
{
  "nGpuLayers": -1,
  "flashAttention": true
}
```

| Plataforma | nGpuLayers | Ganho típico |
|------------|------------|--------------|
| Apple M2 | -1 (all) | 3–5× TPS |
| NVIDIA RTX 3060 | 35 | 4–6× TPS |
| CPU only | 0 | baseline |

### 2. Threading CPU

```typescript
const nThreads = Math.max(1, os.cpus().length - 1);
```

Hyperthreading: usar cores físicos, não lógicos, para inferência CPU.

### 3. Memory Mapping (mmap)

```json
{ "useMmap": true }
```

Carrega pesos do GGUF via mmap — startup mais rápido, RAM sob demanda.

### 4. Batch e Micro-batch

```
n_batch: 512    # prompt processing
n_ubatch: 512   # pipeline paralelo
```

Valores maiores aceleram prefill mas aumentam RAM. Reduzir em mobile:

```
n_batch: 256
n_ubatch: 128
```

### 5. KV Cache Quantization

Quando suportado pelo llama.cpp:

```json
{ "cacheTypeK": "q8_0", "cacheTypeV": "q8_0" }
```

Reduz RAM do cache em ~50% com impacto mínimo na qualidade.

## Otimizações de Contexto

### Prefix caching (Fase 2)

Reutilizar KV cache quando prefixo do prompt é idêntico:

```
[System + Twin + Memories]  ← cacheável
[RAG + History + User]      ← variável
```

Ganho estimado: 30–40% no TTFT do Teacher em turnos consecutivos.

### Digital Twin compacto

Manter resumo sempre < 800 tokens:

```typescript
function compactTwin(twin: DigitalTwin): string {
  return [
    `Mastery: ${twin.mastery.global.toFixed(2)}`,
    `Goal: ${twin.goals.active?.title}`,
    `Weak: ${twin.mastery.weakestTopics(3).join(', ')}`,
    `Style: ${twin.preferences.learningStyle}`,
    `Last session: ${twin.sessions.last?.score}`,
  ].join('\n');
}
```

### RAG: limitar chunks upfront

Retrieval retorna max 10 chunks; Context Manager reduz para 5–7 se necessário. Evita processar texto que será descartado.

## Otimizações de Prompt

| Técnica | Impacto |
|---------|---------|
| System prompts concisos | -200 tokens por chamada |
| JSON schema inline vs verbose | -100 tokens |
| Few-shot mínimos (1–2 exemplos) | Qualidade mantida, -500 tokens |
| Remover redundância Twin/Memory | -300 tokens |

### Cache de templates renderizados

Templates estáticos (sem variáveis dinâmicas) podem ser pré-renderizados na inicialização.

## Streaming e UX

### Teacher: streaming obrigatório

```typescript
const STREAM_CONFIG = {
  emitIntervalMs: 50,      // batch tokens para UI
  minCharsBeforeEmit: 3,   // evitar flicker
};
```

Percepção de latência: utilizador vê resposta em ~500ms mesmo com TTFT de 2s.

### Agentes estruturados: sem streaming

Planner, Examiner, Reflection, Memory aguardam JSON completo — streaming não beneficia UX.

## Gestão de Memória

### Lazy loading do modelo

```typescript
// Modelo carrega no primeiro request, não no boot da app
app.on('firstInferenceRequest', () => llmProvider.load(config));
```

### Unload sob pressão (mobile)

```typescript
app.on('memoryWarning', async () => {
  if (!inferenceQueue.isBusy()) {
    await llmProvider.unload();
    modelLoaded = false;
  }
});
```

### Embeddings em processo separado

bge-small pode correr em worker thread para não bloquear inferência LLM.

## Batching de Operações Não-Críticas

| Operação | Estratégia |
|----------|------------|
| Analytics | Batch noturno; 1 inferência/semana |
| Memory consolidation | Após sessão; async |
| Motivation | Fire-and-forget; prioridade baixa |
| Embedding index update | Debounce 5s após imports |

## Benchmarks

### Harness de benchmark

```typescript
async function runBenchmark(): Promise<BenchmarkResult> {
  const prompts = loadGoldenPrompts();
  const results: InferenceBenchmark[] = [];

  for (const { agent, prompt, expectedTokens } of prompts) {
    const start = performance.now();
    const response = await llm.complete({
      prompt,
      ...SAMPLING_PROFILES[agent],
    });
    results.push({
      agent,
      promptTokens: response.promptTokens,
      completionTokens: response.tokensGenerated,
      durationMs: performance.now() - start,
      tps: response.tokensGenerated / ((performance.now() - start) / 1000),
    });
  }

  return aggregate(results);
}
```

### Baseline esperado (Qwen3 4B Q4_K_M)

| Hardware | TTFT | TPS | Cold start |
|----------|------|-----|------------|
| M2 Pro 16GB | 0.6s | 45 | 4s |
| i7-12700 16GB CPU | 1.8s | 18 | 8s |
| RTX 3060 12GB | 0.4s | 55 | 5s |
| RPi 5 8GB | 8s | 4 | 25s |

RPi não é alvo MVP; documentado para referência.

## Degradação Graciosa

Quando hardware insuficiente:

```typescript
interface DegradationLevel {
  level: 0 | 1 | 2 | 3;
  contextScale: number;    // 1.0, 0.75, 0.5, 0.25
  maxHistoryTurns: number;
  disableStreaming: boolean;
  skipAgents: AgentType[]; // ex: analytics em level 3
}

function detectDegradation(stats: RuntimeStats): DegradationLevel {
  if (stats.tps < 5) return DEGRADATION_L3;
  if (stats.tps < 10) return DEGRADATION_L2;
  if (stats.memoryUsageMb > 4500) return DEGRADATION_L1;
  return DEGRADATION_L0;
}
```

## CI Performance Gates

Parte 10 define gates; resumo:

| Gate | Condição | Ação |
|------|----------|------|
| `tps_regression` | TPS < 90% baseline | Warning |
| `ttft_regression` | TTFT > 150% baseline | Fail CI |
| `ram_regression` | RAM > 110% baseline | Warning |
| `golden_prompt_drift` | Output structure changed | Fail CI |

## Checklist de Otimização

- [ ] `nGpuLayers` configurado para plataforma
- [ ] `nThreads` = cores físicos - 1
- [ ] `useMmap: true`
- [ ] Twin compacto < 800 tokens
- [ ] RAG max 10 chunks no retrieval
- [ ] Teacher com streaming ativo
- [ ] Inferências sequenciais (concurrency: 1)
- [ ] Analytics/Motivation em async
- [ ] Benchmark baseline registado no CI

## Próximo Documento

[09_Security.md](./09_Security.md) — segurança da IA local.
