# 01 — Integração llama.cpp

> **Pacote:** `core/ai-runtime/src/providers/LlamaCppProvider.ts`  
> **Binding:** node-llama-cpp

---

## 1. Objetivo

Especificação completa da integração **llama.cpp** como runtime de inferência local no CogniLearn OS.

---

## 2. Stack

```
Application → InferenceService → ILLMProvider → LlamaCppProvider
    → node-llama-cpp → llama.cpp (lib) → GGUF
```

```mermaid
flowchart TB
    subgraph Application
        AR[Agent Router M08]
        RAG[RAG Embeddings M06]
    end

    subgraph ai-runtime
        IS[InferenceService]
        IQ[InferenceQueue]
        LCP[LlamaCppProvider]
    end

    subgraph Native
        NLC[node-llama-cpp]
        LLM[llama.cpp]
    end

    AR --> IS
    RAG --> LCP
    IS --> IQ --> LCP --> NLC --> LLM
```

---

## 3. Interface ILLMProvider

```typescript
export interface ILLMProvider {
  load(config: ModelLoadConfig): Promise<void>;
  isReady(): boolean;
  complete(request: CompletionRequest): Promise<CompletionResponse>;
  stream(request: CompletionRequest): AsyncIterable<TokenChunk>;
  unload(): Promise<void>;
  getStats(): RuntimeStats;
  getHealth(): RuntimeHealth;
}

export interface ModelLoadConfig {
  modelPath: string;
  contextSize: number;
  nGpuLayers: number;
  nThreads: number;
  useMmap: boolean;
  flashAttention: boolean;
  embeddingModelPath?: string;
}

export interface CompletionRequest {
  prompt: string;
  maxTokens: number;
  temperature: number;
  topP: number;
  topK: number;
  repeatPenalty: number;
  stopSequences: string[];
  seed?: number;
}

export interface CompletionResponse {
  text: string;
  tokensGenerated: number;
  promptTokens: number;
  finishReason: 'stop' | 'length' | 'error';
  durationMs: number;
}

export interface TokenChunk {
  text: string;
  tokenIndex: number;
  isLast: boolean;
}

export interface RuntimeStats {
  totalInferences: number;
  avgDurationMs: number;
  tokensPerSecond: number;
  memoryUsageMb: number;
}

export interface RuntimeHealth {
  status: 'ready' | 'loading' | 'error' | 'unloaded';
  modelId: string;
  contextSize: number;
  memoryUsageMb: number;
  lastInferenceMs: number | null;
  errorMessage?: string;
}
```

---

## 4. Ciclo de Vida

```mermaid
stateDiagram-v2
    [*] --> Unloaded
    Unloaded --> Validating: load()
    Validating --> Loading: GGUF válido
    Validating --> Error: inválido
    Loading --> Ready: contexto criado
    Loading --> Error: OOM
    Ready --> Inferring: complete/stream
    Inferring --> Ready: done
    Ready --> Unloaded: unload()
    Error --> Unloaded: retry
```

### Passos de load

```typescript
class LlamaCppProvider implements ILLMProvider {
  private model: LlamaModel | null = null;
  private context: LlamaContext | null = null;
  private loadPromise: Promise<void> | null = null;

  async load(config: ModelLoadConfig): Promise<void> {
    if (this.isReady()) return;
    if (this.loadPromise) return this.loadPromise;
    this.loadPromise = this._doLoad(config);
    return this.loadPromise;
  }

  private async _doLoad(config: ModelLoadConfig): Promise<void> {
  // 1. Validar checksum SHA256
    await validateGgufChecksum(config.modelPath);

  // 2. Verificar metadata architecture
    const meta = await readGgufMetadata(config.modelPath);
    if (!SUPPORTED_ARCHITECTURES.includes(meta.architecture)) {
      throw new InferenceError('INVALID_GGUF', meta.architecture);
    }

  // 3. Carregar modelo
    this.model = await loadModel({
      modelPath: config.modelPath,
      gpuLayers: config.nGpuLayers,
      useMmap: config.useMmap,
    });

  // 4. Criar contexto
    this.context = await this.model.createContext({
      contextSize: config.contextSize,
      threads: config.nThreads,
      batchSize: 512,
    });

  // 5. Warm-up
    await this.complete({
      prompt: '<|im_start|>system\nping\n<|im_start|>assistant\n',
      maxTokens: 1,
      temperature: 0,
      topP: 1,
      topK: 1,
      repeatPenalty: 1,
      stopSequences: [],
    });
  }

  isReady(): boolean {
    return this.model !== null && this.context !== null;
  }
}
```

---

## 5. Path Resolution

```typescript
function resolveModelPath(modelId: string): string {
  return path.join(appDataDir, 'models', `${modelId}.gguf`);
}

// Default MVP
const DEFAULT_MODEL = 'qwen3-4b-instruct-q4_k_m.gguf';
// ~/.cognilearn/models/qwen3-4b-instruct-q4_k_m.gguf
```

---

## 6. Inferência Complete

```typescript
async complete(request: CompletionRequest): Promise<CompletionResponse> {
  this.assertReady();
  const startMs = Date.now();

  const result = await this.context!.evaluate({
    prompt: request.prompt,
    maxTokens: request.maxTokens,
    temperature: request.temperature,
    topP: request.topP,
    topK: request.topK,
    repeatPenalty: request.repeatPenalty,
    stopOnTokens: request.stopSequences,
    seed: request.seed,
  });

  return {
    text: result.text,
    tokensGenerated: result.tokensGenerated,
    promptTokens: result.promptTokens,
    finishReason: result.finishReason,
    durationMs: Date.now() - startMs,
  };
}
```

### Perfis por agente

| Agente | temperature | maxTokens |
|--------|-------------|-----------|
| Teacher | 0.7 | 2048 |
| Planner | 0.4 | 1536 |
| Examiner | 0.3 | 1024 |
| Reflection | 0.2 | 2048 |
| Memory | 0.1 | 1024 |
| Motivation | 0.8 | 256 |
| Analytics | 0.2 | 1024 |

---

## 7. KV Cache

| Cenário | Comportamento |
|---------|---------------|
| Mesmo agente, prefix igual | Reutilizar cache |
| Troca agente | Novo contexto |
| Contexto cheio | Truncar via ContextManager |
| Nova sessão estudo | `context.clear()` |

---

## 8. Tratamento de Erros

| Código | Causa | Acção |
|--------|-------|-------|
| `MODEL_NOT_FOUND` | GGUF ausente | Guiar download |
| `OUT_OF_MEMORY` | RAM insuficiente | Reduzir n_ctx / quant menor |
| `INFERENCE_TIMEOUT` | Travado | Abort + retry menor |
| `INVALID_GGUF` | Corrompido | Re-download |
| `CONTEXT_OVERFLOW` | Prompt > n_ctx | Truncar antes |

```typescript
export class InferenceError extends Error {
  constructor(
    public code: InferenceErrorCode,
    message: string,
    public recoverable: boolean = true,
  ) {
    super(message);
  }
}
```

---

## 9. InferenceQueue

```typescript
class InferenceQueue {
  private pQueue = new PQueue({ concurrency: 1 });

  async process<T>(fn: () => Promise<T>, priority: 1 | 2 | 3): Promise<T> {
    return this.pQueue.add(fn, { priority });
  }
}
```

Prioridades: high=1 (Teacher), normal=2, low=3 (Motivation).

---

## 10. Embeddings no mesmo runtime

```typescript
// Segundo modelo para bge-small-en-v1.5
async loadEmbeddingModel(path: string): Promise<void> {
  this.embeddingModel = await loadModel({ modelPath: path, gpuLayers: 0 });
}
```

Ver M06 [02_Embeddings.md](../M06_Offline_RAG/02_Embeddings.md).

---

## 11. Critérios de Aceite

| ID | Critério | Verificação |
|----|----------|-------------|
| AC-M07-01-01 | load() + isReady() funcional | Integration |
| AC-M07-01-02 | complete() retorna finishReason | Unit |
| AC-M07-01-03 | Warm-up reduz latência 1º token | Benchmark |
| AC-M07-01-04 | unload() liberta memória | Integration |
| AC-M07-01-05 | Erros tipados com código | Unit |
| AC-M07-01-06 | Queue serializa inferências | Unit |
| AC-M07-01-07 | SHA256 validado no load | Unit |

---

## 12. Referências

- Fase 1 `02_LLM_Runtime.md`
- [03_Streaming.md](./03_Streaming.md)
- [05_Quantization.md](./05_Quantization.md)

---

*llama.cpp é o motor de inferência — encapsulado para o framework permanecer desacoplado do runtime nativo.*
