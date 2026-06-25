# 03 — Streaming

> **Pacote:** `core/ai-runtime/src/streaming/`  
> **Consumidor principal:** Teacher Agent (M08)

---

## 1. Objetivo

Documentar inferência **token-by-token** para UX responsiva: protocolo de chunks, backpressure, cancelamento e integração UI.

---

## 2. Arquitetura

```mermaid
sequenceDiagram
    participant UI
    participant IS as InferenceService
    participant LCP as LlamaCppProvider
    participant LLM as llama.cpp

    UI->>IS: stream(agent, prompt)
    IS->>LCP: stream(request)
    loop tokens
        LCP->>LLM: next token
        LLM-->>LCP: token
        LCP-->>IS: TokenChunk
        IS-->>UI: onToken(chunk)
    end
    IS-->>UI: onComplete(response)
```

---

## 3. Contratos

```typescript
export interface StreamingInferenceService {
  stream(request: StreamingRequest): AsyncIterable<TokenChunk>;
  cancel(streamId: string): void;
}

export interface StreamingRequest extends CompletionRequest {
  streamId: string;
  agent: AgentType;
  onToken?: (chunk: TokenChunk) => void;
  onComplete?: (response: CompletionResponse) => void;
  onError?: (error: InferenceError) => void;
}

export interface TokenChunk {
  streamId: string;
  text: string;
  tokenIndex: number;
  isLast: boolean;
  timestampMs: number;
}
```

---

## 4. Implementação

```typescript
async function* stream(request: CompletionRequest): AsyncIterable<TokenChunk> {
  this.assertReady();
  let tokenIndex = 0;

  const session = await this.context!.evaluate({
    ...request,
    onToken: (token: string) => {
      // internal buffer
    },
  });

  for await (const token of session) {
    yield {
      streamId: request.streamId,
      text: token,
      tokenIndex: tokenIndex++,
      isLast: false,
      timestampMs: Date.now(),
    };
  }

  yield {
    streamId: request.streamId,
    text: '',
    tokenIndex,
    isLast: true,
    timestampMs: Date.now(),
  };
}
```

---

## 5. Agentes com Streaming

| Agente | Streaming | Razão |
|--------|-----------|-------|
| Teacher | **Sim** | UX conversacional |
| Motivation | Opcional | Mensagens curtas |
| Planner | Não | JSON blocking |
| Examiner | Não | JSON blocking |
| Reflection | Não | JSON blocking |
| Memory | Não | JSON blocking |
| Analytics | Não | JSON blocking |

---

## 6. Cancelamento

```typescript
class StreamController {
  private aborted = new Set<string>();

  cancel(streamId: string): void {
    this.aborted.add(streamId);
    this.context?.stopGeneration();
  }

  isAborted(streamId: string): boolean {
    return this.aborted.has(streamId);
  }
}
```

UI: botão "Parar" → `cancel(streamId)` → partial response preservada no histórico.

---

## 7. Backpressure

Buffer máximo 50 tokens na fila UI. Se UI lenta, pausar geração (`context.pause()`).

---

## 8. Métricas

| Métrica | Target |
|---------|--------|
| Time to first token (TTFT) | < 2 s desktop |
| Tokens/segundo | > 15 desktop CPU |
| Cancel latency | < 200 ms |

---

## 9. Integração SDK React Native

```typescript
const stream = learningEngine.streamTeacherResponse({
  sessionId,
  message: userInput,
});

for await (const chunk of stream) {
  setResponse(prev => prev + chunk.text);
  if (chunk.isLast) break;
}
```

---

## 10. Critérios de Aceite

| ID | Critério | Verificação |
|----|----------|-------------|
| AC-M07-03-01 | Teacher emite tokens incrementais | E2E |
| AC-M07-03-02 | Cancel interrompe geração | Integration |
| AC-M07-03-03 | TTFT < 2s desktop | Benchmark |
| AC-M07-03-04 | isLast=true no chunk final | Unit |
| AC-M07-03-05 | Partial response no histórico após cancel | Integration |

---

## 11. Referências

- [01_llama_cpp.md](./01_llama_cpp.md)
- M08 [01_Teacher.md](../M08_Multi_Agent/01_Teacher.md)

---

*Streaming transforma inferência batch em diálogo fluido — essencial para o Teacher.*
