# LLM Runtime — llama.cpp

## Objetivo

Especificar a integração do CogniLearn OS com **llama.cpp** como runtime de inferência local: carregamento de modelos GGUF, ciclo de vida da instância, API interna e configuração por plataforma.

## Visão Geral da Integração

O llama.cpp é o motor C/C++ que executa modelos no formato GGUF com otimizações para CPU, GPU (CUDA, Metal, Vulkan) e WASM. No CogniLearn OS, é encapsulado atrás da interface `ILLMProvider` para manter o domínio desacoplado.

```
┌─────────────────────────────────────────────────────────┐
│  Application Layer (Learning, Memory, RAG)              │
├─────────────────────────────────────────────────────────┤
│  AgentRouter → PromptEngine → InferenceService          │
├─────────────────────────────────────────────────────────┤
│  ILLMProvider (interface)                               │
│    └─ LlamaCppProvider (implementação)                  │
├─────────────────────────────────────────────────────────┤
│  node-llama-cpp / llama-cpp-node / WASM binding        │
├─────────────────────────────────────────────────────────┤
│  llama.cpp (lib)                                        │
│    ├─ Model loader (GGUF)                               │
│    ├─ Context manager                                   │
│    ├─ Sampling                                          │
│    └─ KV cache                                          │
└─────────────────────────────────────────────────────────┘
```

## Interface `ILLMProvider`

Contrato interno que abstrai o runtime:

```typescript
interface ILLMProvider {
  /** Carrega modelo GGUF do path local */
  load(config: ModelLoadConfig): Promise<void>;

  /** Verifica se modelo está carregado e pronto */
  isReady(): boolean;

  /** Inferência completa (blocking) */
  complete(request: CompletionRequest): Promise<CompletionResponse>;

  /** Inferência com streaming de tokens */
  stream(request: CompletionRequest): AsyncIterable<TokenChunk>;

  /** Liberta recursos (modelo + contexto) */
  unload(): Promise<void>;

  /** Estatísticas de runtime */
  getStats(): RuntimeStats;
}

interface ModelLoadConfig {
  modelPath: string;           // ex: ~/.cognilearn/models/qwen3-4b-q4_k_m.gguf
  contextSize: number;         // default: 32768
  nGpuLayers: number;          // 0 = CPU only
  nThreads: number;              // cores para CPU inference
  useMmap: boolean;              // memory-map do ficheiro GGUF
  flashAttention: boolean;       // quando suportado
}

interface CompletionRequest {
  prompt: string;
  maxTokens: number;
  temperature: number;           // 0.0–2.0
  topP: number;                  // nucleus sampling
  topK: number;
  repeatPenalty: number;
  stopSequences: string[];
  seed?: number;                 // reprodutibilidade em testes
}

interface CompletionResponse {
  text: string;
  tokensGenerated: number;
  promptTokens: number;
  finishReason: 'stop' | 'length' | 'error';
  durationMs: number;
}
```

## Carregamento do Modelo

### Fluxo de inicialização

```mermaid
stateDiagram-v2
    [*] --> Unloaded
    Unloaded --> Validating: load() chamado
    Validating --> Loading: ficheiro GGUF válido
    Validating --> Error: ficheiro inválido/ausente
    Loading --> Ready: contexto criado
    Loading --> Error: OOM / falha runtime
    Ready --> Inferring: complete() / stream()
    Inferring --> Ready: inferência concluída
    Ready --> Unloaded: unload()
    Error --> Unloaded: retry ou fallback
```

### Passos detalhados

1. **Validação do artefato**
   - Verificar checksum SHA256 do GGUF
   - Confirmar metadata: `general.architecture`, `qwen3` ou equivalente
   - Validar tamanho mínimo esperado (~2.3 GB para Q4_K_M)

2. **Resolução de path**
   ```typescript
   const modelPath = path.join(
     appDataDir,
     'models',
     'qwen3-4b-instruct-q4_k_m.gguf'
   );
   ```

3. **Criação do contexto llama.cpp**
   - `n_ctx`: tamanho da janela (32768 ou valor reduzido em mobile)
   - `n_batch`: 512 (default) para prompt processing
   - `n_ubatch`: micro-batch para pipeline paralelo

4. **Warm-up opcional**
   - Uma inferência curta (`maxTokens: 1`) para pré-aquecer caches
   - Reduz latência do primeiro request real do utilizador

### Configuração por plataforma

| Plataforma | Binding | nGpuLayers | nThreads | contextSize |
|------------|---------|------------|----------|-------------|
| Linux desktop | node-llama-cpp | 0–35 (CUDA) | CPU cores - 1 | 32768 |
| macOS Apple Silicon | node-llama-cpp | -1 (Metal) | 4 | 32768 |
| Windows | node-llama-cpp | 0–35 (CUDA/Vulkan) | CPU cores - 1 | 32768 |
| Mobile (futuro) | WASM | 0 | 2–4 | 8192–16384 |

## Gestão do Ciclo de Vida

### Singleton com lazy loading

O modelo é carregado **uma vez** por sessão da aplicação:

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
    this.model = await loadModel({ modelPath: config.modelPath });
    this.context = await this.model.createContext({
      contextSize: config.contextSize,
      threads: config.nThreads,
      gpuLayers: config.nGpuLayers,
    });
  }
}
```

### Unload e gestão de memória

- `unload()` destrói contexto e modelo, liberta RAM
- Chamado em: shutdown da app, troca de modelo, pressão de memória (mobile)
- **Nunca** unload durante inferência ativa

### Health check

```typescript
interface RuntimeHealth {
  status: 'ready' | 'loading' | 'error' | 'unloaded';
  modelId: string;
  contextSize: number;
  memoryUsageMb: number;
  lastInferenceMs: number | null;
  errorMessage?: string;
}
```

## Inferência: Complete vs Stream

### Complete (blocking)

Usado por agentes que produzem JSON estruturado (Reflection, Memory, Analytics):

```typescript
const response = await llm.complete({
  prompt: builtPrompt,
  maxTokens: 1024,
  temperature: 0.3,      // baixa para outputs estruturados
  topP: 0.9,
  topK: 40,
  repeatPenalty: 1.1,
  stopSequences: ['', '</json>'],
});
```

### Stream (token-by-token)

Usado pelo Teacher para UX responsiva:

```typescript
for await (const chunk of llm.stream({
  prompt: builtPrompt,
  maxTokens: 2048,
  temperature: 0.7,
  topP: 0.95,
  topK: 40,
  repeatPenalty: 1.05,
  stopSequences: [''],
})) {
  ui.appendToken(chunk.text);
}
```

## KV Cache

O llama.cpp mantém cache de attention entre tokens. Implicações:

| Cenário | Comportamento |
|---------|---------------|
| Mesmo agente, turnos consecutivos | Reutilizar contexto se prompt prefix igual |
| Troca de agente | Novo contexto (system prompt diferente) |
| Contexto cheio | Truncar secções de baixa prioridade (doc 04) |
| Reset explícito | `context.clear()` entre sessões de estudo |

### Prefix caching (otimização futura)

Se Digital Twin + Memory não mudaram entre turnos do Teacher, reutilizar KV cache do prefixo comum — redução de até 40% na latência de prompt processing.

## Tratamento de Erros

| Erro | Causa | Ação |
|------|-------|------|
| `MODEL_NOT_FOUND` | GGUF ausente | Guiar download; fallback mensagem estática |
| `OUT_OF_MEMORY` | RAM insuficiente | Reduzir contextSize; sugerir quantização menor |
| `INFERENCE_TIMEOUT` | Geração travada | Abortar; retry com maxTokens menor |
| `INVALID_GGUF` | Ficheiro corrompido | Re-download; verificar checksum |
| `CONTEXT_OVERFLOW` | Prompt excede n_ctx | Truncar via ContextManager antes de enviar |

```typescript
class InferenceError extends Error {
  constructor(
    public code: InferenceErrorCode,
    message: string,
    public recoverable: boolean = true
  ) {
    super(message);
  }
}
```

## Logging e Observabilidade

Métricas registadas por inferência (SQLite local + export opcional):

```typescript
interface InferenceLog {
  id: string;
  agentId: AgentType;
  promptTokens: number;
  completionTokens: number;
  durationMs: number;
  temperature: number;
  finishReason: string;
  timestamp: Date;
  sessionId?: string;
}
```

**Não registar** conteúdo completo do prompt em produção (privacidade). Apenas metadados e hashes.

## Build e Distribuição

### Empacotamento do modelo

```
~/.cognilearn/
├── models/
│   ├── qwen3-4b-instruct-q4_k_m.gguf
│   └── qwen3-4b-instruct-q4_k_m.gguf.sha256
├── embeddings/
│   └── bge-small-en-v1.5.onnx
└── config/
    └── runtime.json
```

### runtime.json

```json
{
  "llm": {
    "modelId": "qwen3-4b-instruct",
    "quantization": "Q4_K_M",
    "contextSize": 32768,
    "nGpuLayers": -1,
    "nThreads": 6
  },
  "sampling": {
    "teacher": { "temperature": 0.7, "maxTokens": 2048 },
    "planner": { "temperature": 0.4, "maxTokens": 1536 },
    "examiner": { "temperature": 0.3, "maxTokens": 1024 },
    "reflection": { "temperature": 0.2, "maxTokens": 2048 },
    "memory": { "temperature": 0.1, "maxTokens": 1024 },
    "motivation": { "temperature": 0.8, "maxTokens": 256 },
    "analytics": { "temperature": 0.2, "maxTokens": 1024 }
  }
}
```

## Testes do Runtime

| Teste | Descrição |
|-------|-----------|
| `load_valid_model` | Carrega GGUF de teste; assert isReady |
| `complete_basic` | Prompt simples; assert texto não vazio |
| `stream_tokens` | Assert ≥1 chunk recebido |
| `unload_frees_memory` | Assert memoryUsageMb ≈ 0 |
| `context_overflow_rejected` | Prompt > n_ctx; assert erro antes de inferir |
| `reproducible_seed` | Mesmo seed → mesmo output (regressão) |

## Dependências

```json
{
  "dependencies": {
    "node-llama-cpp": "^3.x"
  }
}
```

Alternativa WASM para React Native / Capacitor documentada em Parte 7 (Mobile UI).

## Próximos Documentos

- [03_Model_Selection.md](./03_Model_Selection.md) — escolha e quantização do Qwen3 4B
- [07_Inference_Pipeline.md](./07_Inference_Pipeline.md) — pipeline completo end-to-end
