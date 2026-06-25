# Evolução Futura da IA Local

## Objetivo

Descrever o roadmap de evolução do subsistema de IA local do CogniLearn OS: novos modelos, técnicas avançadas, hardware emergente e integrações futuras, mantendo compatibilidade com a arquitetura atual.

## Horizonte Temporal

| Fase | Período | Foco |
|------|---------|------|
| **MVP** | Atual | Qwen3 4B, 7 agentes, llama.cpp CPU/GPU |
| **v1.0** | +3–6 meses | Streaming, prefix cache, mobile WASM |
| **v1.5** | +6–12 meses | LoRA, bge-m3, model routing |
| **v2.0** | +12–18 meses | Multi-model opcional, edge NPU |

## Evolução de Modelos

### Curto prazo (v1.0)

| Mudança | Benefício | Esforço |
|---------|-----------|---------|
| Qwen3 4B Q6_K em desktop | +3% qualidade | Baixo (swap GGUF) |
| Prompt templates v1.1 | Melhor JSON compliance | Médio |
| bge-small → bge-m3 | Embeddings multilingues (PT) | Médio |

### Médio prazo (v1.5)

| Mudança | Benefício | Esforço |
|---------|-----------|---------|
| LoRA por domínio | Especialização sem modelo completo | Alto |
| Qwen3 1.7B fallback mobile | Suporte low-end devices | Médio |
| Model routing automático | Escolhe 4B vs 1.7B por hardware | Médio |

### Longo prazo (v2.0)

| Mudança | Benefício | Esforço |
|---------|-----------|---------|
| Qwen3 8B premium tier | Qualidade desktop high-end | Baixo (já suportado) |
| Modelos open-weight 2026+ | Acompanhar SOTA local | Variável |
| Fine-tune proprietário | Domínio educação PT | Muito alto |

## LoRA Adapters

### Conceito

Low-Rank Adaptation permite especializar comportamento sem carregar modelo completo adicional:

```
Base: qwen3-4b-instruct-q4_k_m.gguf (~2.5 GB)
  + math-education-lora.gguf (~80 MB)
  + language-pt-lora.gguf (~80 MB)
```

### Arquitetura proposta

```typescript
interface LoRAAdapter {
  id: string;
  domain: 'mathematics' | 'languages' | 'sciences' | 'general';
  filename: string;
  sha256: string;
  compatibleBaseModels: string[];
}

class LoRAManager {
  async loadAdapter(adapter: LoRAAdapter): Promise<void>;
  async unloadAdapter(adapterId: string): Promise<void>;
  getActiveAdapters(): LoRAAdapter[];
}
```

### Quando aplicar

| Agente | LoRA recomendado |
|--------|------------------|
| Teacher | Domínio da lição atual |
| Examiner | Domínio da avaliação |
| Planner, Reflection, Memory | Base model (sem LoRA) |
| Motivation, Analytics | Base model |

Troca de adapter entre fases da sessão: < 500ms (unload + load).

## Model Routing Inteligente

```typescript
interface ModelRouter {
  selectModel(context: RoutingContext): ModelManifest;
}

interface RoutingContext {
  platform: 'desktop' | 'mobile' | 'tablet';
  availableRamMb: number;
  hasGpu: boolean;
  agent: AgentType;
  taskComplexity: 'low' | 'medium' | 'high';
}
```

### Regras de routing (v1.5)

| Condição | Modelo |
|----------|--------|
| mobile + RAM < 4GB | Qwen3 1.7B Q4_K_M |
| mobile + RAM ≥ 6GB | Qwen3 4B Q4_K_M |
| desktop + GPU | Qwen3 4B Q6_K ou 8B Q4_K_M |
| agent=motivation | Sempre menor modelo disponível |
| agent=reflection + sessão longa | Modelo maior se RAM permite |

## Hardware Emergente

### Apple Neural Engine / Core ML

- Conversão GGUF → Core ML para inferência NPU
- Ganho estimado: 2× TPS vs Metal GPU em M-series
- Esforço: alto; depende de tooling maduro

### Qualcomm Hexagon / Snapdragon NPU

- llama.cpp com backend QNN
- Alvo: tablets e phones Android premium
- Timeline: v2.0+

### WebGPU

- Inferência em browser/PWA sem app nativo
- llama.cpp WASM + WebGPU backend
- Timeline: experimental v1.5

## Técnicas Avançadas de Inferência

### Speculative Decoding

Modelo draft pequeno (1.7B) propõe tokens; modelo principal (4B) valida:

```
TPS efetivo: ~1.5–2×
Custo: +1.7B RAM durante inferência
Viável: desktop com 16GB+
```

### Prompt Caching Avançado

Além de KV cache:
- Cache de embeddings de memórias frequentes
- Cache de RAG results por topicId (TTL 1h)
- Cache de Twin summary (invalidate on session end)

### Quantização Dinâmica

Detetar pressão de RAM em runtime e degradar quantização:

```
Q4_K_M → Q4_K_S → Q3_K_M (emergency)
```

Requer pré-carregar múltiplos GGUF ou quantização on-the-fly (experimental).

## Multi-Model (v2.0)

Opcionalmente, dois modelos em paralelo em hardware premium:

| Modelo | Agentes | RAM |
|--------|---------|-----|
| Qwen3 4B (fast) | Teacher, Motivation | ~3.5 GB |
| Qwen3 8B (quality) | Reflection, Examiner, Planner | ~6 GB |

**Total:** ~9.5 GB — apenas desktop 16GB+.

```typescript
class MultiModelRuntime {
  private fastModel: ILLMProvider;
  private qualityModel: ILLMProvider;

  getProvider(agent: AgentType): ILLMProvider {
    return QUALITY_AGENTS.includes(agent)
      ? this.qualityModel
      : this.fastModel;
  }
}
```

## Embeddings Evolutivos

| Versão | Modelo | Dim | Uso |
|--------|--------|-----|-----|
| MVP | bge-small-en-v1.5 | 384 | EN knowledge packs |
| v1.0 | bge-m3 | 1024 | Multilingual |
| v1.5 | Fine-tuned bge-m3-edu | 1024 | Domínio educação |

Migração: re-indexar Knowledge Packs e memórias semânticas ao trocar modelo de embeddings.

## Avaliação Contínua de Modelos

### Benchmark educacional interno

Conjunto de 200 prompts golden cobrindo:
- 50 explicações (Teacher)
- 50 planos (Planner)
- 50 exercícios (Examiner)
- 50 reflexões (Reflection)

Métricas:
- JSON validity rate
- Rubric score (LLM-as-judge offline ou human eval)
- Latência P50/P95

### A/B testing de templates e modelos

```typescript
interface Experiment {
  id: string;
  variants: {
    name: string;
    modelId?: string;
    templateVersion?: string;
  }[];
  allocation: number[];  // ex: [0.5, 0.5]
  metrics: string[];
}
```

Opt-in apenas; dados agregados localmente.

## Integração Cloud Opcional (não inferência)

Funcionalidades cloud **complementares**, nunca substitutas:

| Feature | Descrição |
|---------|-----------|
| Model download CDN | Distribuição de GGUF e LoRA |
| Knowledge Pack marketplace | Packs curados por editores |
| Cross-device sync | Progresso via API (Parte 8) |
| Federated benchmarks | Contribuir métricas anonimizadas |

Inferência permanece local — princípio inegociável.

## Compatibilidade Retroativa

Ao evoluir:

1. `ILLMProvider` interface estável
2. `AgentType` enum extensível (novos agentes)
3. Templates versionados com rollback
4. Memory schemas com migration (Parte 4)
5. `MODEL_REGISTRY` com múltiplas entradas

```typescript
interface ModelCompatibility {
  minAppVersion: string;
  maxAppVersion?: string;
  migrationScript?: string;
}
```

## Riscos da Evolução

| Risco | Mitigação |
|-------|-----------|
| Fragmentação de modelos | Model registry centralizado |
| Regressão de qualidade | Benchmark gate no CI |
| RAM explosion multi-model | Feature flags; hardware detection |
| LoRA incompatível | Validação no load; checksum |
| Embedding migration costly | Background re-index; dual-read period |

## Roadmap Visual

```mermaid
timeline
    title Evolução IA Local CogniLearn OS
    section MVP
        Qwen3 4B Q4_K_M : llama.cpp : 7 agentes
    section v1.0
        Streaming UI : Prefix KV cache : Mobile WASM
    section v1.5
        LoRA adapters : bge-m3 : Model routing
    section v2.0
        Multi-model desktop : NPU backends : WebGPU
```

## Conclusão

A arquitetura atual (single-model multi-agent + llama.cpp + interface substituível) foi desenhada para evoluir incrementalmente sem reescritas. Cada fase adiciona capacidade sem comprometer offline-first ou privacidade.

Documento complementar: [11_Reflection_Engine.md](./11_Reflection_Engine.md) — especificação detalhada do agente Reflection (MVP).
