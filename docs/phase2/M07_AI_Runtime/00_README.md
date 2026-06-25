# M07 — AI Runtime

> **Módulo:** `core/ai-runtime/`  
> **Runtime:** llama.cpp + GGUF  
> **Modelo principal:** Qwen3 4B Instruct (Q4_K_M)

---

## 1. Objetivo

Encapsular inferência LLM local: carregamento GGUF, streaming, gestão de contexto, hot swap e quantização — interface única para M08 Multi-Agent e M06 Embeddings.

---

## 2. Documentos

| # | Documento | Foco |
|---|-----------|------|
| 01 | [llama.cpp](./01_llama_cpp.md) | Integração completa |
| 02 | [Context Management](./02_Context_Management.md) | Budgets, truncamento |
| 03 | [Streaming](./03_Streaming.md) | Token-by-token |
| 04 | [Model Swap](./04_Model_Swap.md) | Hot swap |
| 05 | [Quantization](./05_Quantization.md) | Q4_K_M etc |

---

## 3. Arquitetura

```mermaid
flowchart TB
    subgraph ai-runtime
        ISP[InferenceService]
        LCP[LlamaCppProvider]
        CM[ContextManager]
        IQ[InferenceQueue]
        TC[TokenCounter]
    end

    M08[Multi-Agent] --> ISP
    M06[RAG Embeddings] --> LCP
    ISP --> CM
    ISP --> IQ
    CM --> TC
    IQ --> LCP
    LCP --> LLM[llama.cpp GGUF]
```

---

## 4. ILLMProvider

```typescript
export interface ILLMProvider {
  load(config: ModelLoadConfig): Promise<void>;
  isReady(): boolean;
  complete(request: CompletionRequest): Promise<CompletionResponse>;
  stream(request: CompletionRequest): AsyncIterable<TokenChunk>;
  unload(): Promise<void>;
  getStats(): RuntimeStats;
}
```

---

## 5. Configuração por Plataforma

| Plataforma | nGpuLayers | nThreads | contextSize |
|------------|------------|----------|-------------|
| Linux desktop | 0–35 CUDA | cores-1 | 32768 |
| macOS Apple Silicon | -1 Metal | 4 | 32768 |
| Windows | 0–35 | cores-1 | 32768 |
| Mobile (futuro) | 0 | 2–4 | 8192 |

---

## 6. Critérios de Aceite

| ID | Critério | Verificação |
|----|----------|-------------|
| AC-M07-00-01 | Inferência offline funcional | E2E |
| AC-M07-00-02 | Teacher streaming < 2s first token | Benchmark |
| AC-M07-00-03 | JSON agents com temperature ≤ 0.4 | Integration |
| AC-M07-00-04 | `ILLMProvider` exportado | Unit |
| AC-M07-00-05 | OOM → mensagem acçãoável | Integration |

---

## 7. Referências

- Fase 1 Part 3 Local AI
- M08 Multi-Agent

---

*O AI Runtime é a fundação de inferência local — um modelo, múltiplos agentes.*
