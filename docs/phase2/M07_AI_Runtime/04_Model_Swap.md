# 04 — Model Swap (Hot Swap)

> **Pacote:** `core/ai-runtime/src/swap/ModelSwapService.ts`

---

## 1. Objetivo

Permitir **troca de modelo em runtime** sem reiniciar a aplicação — útil para upgrades, A/B de quantização ou fallback por memória.

---

## 2. Casos de Uso

| Cenário | Acção |
|---------|-------|
| Upgrade Q4 → Q5 | Swap após download |
| OOM em mobile | Downgrade Q4 → Q3 |
| A/B test modelo | Swap controlado |
| Embedding model update | Swap separado LLM/embedding |

---

## 3. Restrições

- **Nunca** swap durante inferência activa
- Queue bloqueia novos requests durante swap
- Sessão de estudo em curso: aguardar fim ou cancelar streams

```mermaid
stateDiagram-v2
    [*] --> Idle
    Idle --> Swapping: swapTo(newModel)
    Swapping --> Loading: unload old
    Loading --> Ready: load new
    Ready --> Idle
    Swapping --> Error: failed
    Error --> Idle: rollback
```

---

## 4. Contratos

```typescript
export interface ModelSwapService {
  swapTo(config: ModelLoadConfig): Promise<SwapResult>;
  canSwap(): boolean;
  getCurrentModel(): ModelDescriptor;
  rollback(): Promise<void>;
}

export interface SwapResult {
  success: boolean;
  previousModel: string;
  newModel: string;
  durationMs: number;
  error?: string;
}

export interface ModelDescriptor {
  modelId: string;
  modelPath: string;
  quantization: QuantizationType;
  contextSize: number;
  loadedAt: Date;
}
```

---

## 5. Algoritmo

```typescript
async function swapTo(config: ModelLoadConfig): Promise<SwapResult> {
  if (!this.canSwap()) {
    throw new SwapError('INFERENCE_ACTIVE', 'Aguarde fim da inferência');
  }

  const previous = this.getCurrentModel();
  const startMs = Date.now();

  await this.inferenceQueue.pause();

  try {
    await this.provider.unload();
    await this.provider.load(config);

    this.currentDescriptor = {
      modelId: path.basename(config.modelPath, '.gguf'),
      modelPath: config.modelPath,
      quantization: detectQuantization(config.modelPath),
      contextSize: config.contextSize,
      loadedAt: new Date(),
    };

    return {
      success: true,
      previousModel: previous.modelId,
      newModel: this.currentDescriptor.modelId,
      durationMs: Date.now() - startMs,
    };
  } catch (error) {
    await this.rollbackTo(previous);
    return {
      success: false,
      previousModel: previous.modelId,
      newModel: config.modelPath,
      durationMs: Date.now() - startMs,
      error: String(error),
    };
  } finally {
    await this.inferenceQueue.resume();
  }
}

function canSwap(): boolean {
  return !this.inferenceQueue.isBusy() && !this.streamController.hasActiveStreams();
}
```

---

## 6. Rollback

Mantém descriptor do modelo anterior em memória por 5 minutos:

```typescript
async function rollback(): Promise<void> {
  if (!this.previousDescriptor) throw new SwapError('NO_ROLLBACK', 'Sem modelo anterior');
  await this.swapTo({ modelPath: this.previousDescriptor.modelPath, ... });
}
```

---

## 7. Eventos

```typescript
type ModelSwapEvent =
  | { type: 'SwapStarted'; from: string; to: string }
  | { type: 'SwapCompleted'; result: SwapResult }
  | { type: 'SwapFailed'; error: string };
```

UI mostra progress indicator durante swap (~10–30 s).

---

## 8. Critérios de Aceite

| ID | Critério | Verificação |
|----|----------|-------------|
| AC-M07-04-01 | Swap completa sem restart app | Integration |
| AC-M07-04-02 | Bloqueado durante inferência | Unit |
| AC-M07-04-03 | Rollback restaura modelo anterior | Integration |
| AC-M07-04-04 | Queue pausa e retoma | Integration |
| AC-M07-04-05 | Eventos emitidos | Unit |

---

## 9. Referências

- [01_llama_cpp.md](./01_llama_cpp.md)
- [05_Quantization.md](./05_Quantization.md)

---

*Hot swap permite evoluir modelos sem fricção para o utilizador.*
