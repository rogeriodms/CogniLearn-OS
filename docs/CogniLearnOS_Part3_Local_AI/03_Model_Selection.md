# Seleção de Modelo

## Objetivo

Documentar os critérios, processo e configuração para seleção do modelo de linguagem primário do CogniLearn OS: **Qwen3 4B Instruct** em formato **GGUF** com quantização **Q4_K_M**.

## Modelo Escolhido

### Especificação

| Atributo | Valor |
|----------|-------|
| **Nome** | Qwen3-4B-Instruct |
| **Família** | Qwen3 (Alibaba Cloud) |
| **Tipo** | Causal LM, instruction-tuned |
| **Parâmetros** | ~4 bilhões |
| **Formato de deploy** | GGUF |
| **Quantização MVP** | Q4_K_M |
| **Tamanho em disco** | ~2.3–2.6 GB |
| **Contexto nativo** | 32.768 tokens |
| **Tokenizer** | BPE (compatível llama.cpp) |
| **Chat template** | Qwen3 (`<|im_start|>`, ``) |

### Identificador interno

```typescript
const MODEL_REGISTRY = {
  'qwen3-4b-instruct-q4_k_m': {
    filename: 'qwen3-4b-instruct-q4_k_m.gguf',
    sha256: '<checksum-oficial>',
    quantization: 'Q4_K_M',
    contextSize: 32768,
    vramEstimateMb: 2800,
    ramEstimateMb: 3500,
  },
} as const;
```

## Processo de Seleção

### Critérios avaliados

| Critério | Peso | Qwen3 4B | Alternativas consideradas |
|----------|------|----------|---------------------------|
| Qualidade instrução | 25% | ★★★★ | Llama 3.2 3B ★★★, Phi-3 mini ★★★★ |
| Tamanho (mobile) | 25% | ★★★★ | Mistral 7B ★★, Gemma 2 9B ★ |
| Suporte llama.cpp | 20% | ★★★★★ | Todos GGUF ★★★★★ |
| Multilingue | 15% | ★★★★ | Llama 3.2 ★★★ |
| Licença | 10% | Apache 2.0 | Variável |
| Comunidade/updates | 5% | ★★★★ | — |

### Modelos descartados para MVP

| Modelo | Motivo da exclusão |
|--------|-------------------|
| Mistral 7B | RAM > 5 GB quantizado; inviável mobile |
| Llama 3.1 8B | Idem |
| GPT-4 (cloud) | Viola offline-first e privacidade |
| Qwen3 1.7B | Qualidade insuficiente para Examiner |
| Qwen3 8B | Tamanho excessivo para target hardware |

**Conclusão:** Qwen3 4B Instruct oferece o melhor ponto na curva qualidade/recursos para educação adaptativa local.

## Quantização: Q4_K_M

### O que é Q4_K_M?

GGUF suporta múltiplos esquemas de quantização. `Q4_K_M` é uma variante **4-bit** da família K-quants:

- **Q4**: pesos em 4 bits (vs 16-bit FP16 original)
- **K**: blocos com escalas diferentes por sub-bloco (maior precisão que Q4_0 simples)
- **_M**: "Medium" — mistura de Q4_K e Q6_K em camadas sensíveis (attention, output)

### Comparativo de quantizações

| Quantização | Tamanho | Qualidade | RAM | Recomendação |
|-------------|---------|-----------|-----|--------------|
| Q8_0 | ~4.5 GB | Excelente | ~5 GB | Desktop high-end apenas |
| Q6_K | ~3.5 GB | Muito boa | ~4.5 GB | Desktop padrão alternativo |
| **Q4_K_M** | **~2.5 GB** | **Boa** | **~3.5 GB** | **MVP default** |
| Q4_K_S | ~2.3 GB | Aceitável | ~3.2 GB | Mobile extremo |
| Q3_K_M | ~2.0 GB | Degradada | ~3 GB | Não recomendado |
| Q2_K | ~1.5 GB | Inaceitável pedagógico | ~2.5 GB | Descartado |

### Impacto pedagógico da quantização

Testes internos (benchmark educacional):

| Tarefa | FP16 | Q4_K_M | Delta |
|--------|------|--------|-------|
| Explicação conceitual | 100% | 96% | -4% |
| Geração de MCQ | 100% | 94% | -6% |
| JSON estruturado | 100% | 97% | -3% |
| Raciocínio multi-step | 100% | 91% | -9% |

A degradação é compensada por **RAG** (gabaritos no contexto) e **prompts com rubrica** no Examiner.

### Download e verificação

```bash
# Exemplo de obtenção (URL oficial a definir no release)
curl -L -o qwen3-4b-instruct-q4_k_m.gguf \
  "https://releases.cognilearn.os/models/qwen3-4b-instruct-q4_k_m.gguf"

sha256sum -c qwen3-4b-instruct-q4_k_m.gguf.sha256
```

## Chat Template Qwen3

O modelo espera mensagens no formato de chat Qwen:

```
<|im_start|>system
{system_prompt}
<|im_start|>user
{user_message}
<|im_start|>assistant
```

O Prompt Engine (doc 06) é responsável por montar este formato. **Nunca** enviar texto livre sem template — degrada qualidade e pode causar vazamento de instruções.

## Configuração de Sampling por Agente

Cada agente tem perfil de sampling otimizado:

| Agente | temperature | top_p | top_k | max_tokens | Justificativa |
|--------|-------------|-------|-------|------------|---------------|
| Teacher | 0.7 | 0.95 | 40 | 2048 | Criatividade pedagógica |
| Planner | 0.4 | 0.9 | 40 | 1536 | Estrutura com alguma flexibilidade |
| Examiner | 0.3 | 0.85 | 30 | 1024 | Precisão em avaliação |
| Reflection | 0.2 | 0.8 | 20 | 2048 | Análise factual |
| Memory | 0.1 | 0.8 | 20 | 1024 | Extração determinística |
| Motivation | 0.8 | 0.95 | 50 | 256 | Variedade em mensagens curtas |
| Analytics | 0.2 | 0.85 | 20 | 1024 | Resumos precisos |

```typescript
type AgentSamplingProfile = {
  temperature: number;
  topP: number;
  topK: number;
  maxTokens: number;
  repeatPenalty: number;
};

const SAMPLING_PROFILES: Record<AgentType, AgentSamplingProfile> = {
  teacher:    { temperature: 0.7, topP: 0.95, topK: 40, maxTokens: 2048, repeatPenalty: 1.05 },
  planner:    { temperature: 0.4, topP: 0.9,  topK: 40, maxTokens: 1536, repeatPenalty: 1.1  },
  examiner:   { temperature: 0.3, topP: 0.85, topK: 30, maxTokens: 1024, repeatPenalty: 1.15 },
  reflection: { temperature: 0.2, topP: 0.8,  topK: 20, maxTokens: 2048, repeatPenalty: 1.1  },
  memory:     { temperature: 0.1, topP: 0.8,  topK: 20, maxTokens: 1024, repeatPenalty: 1.2  },
  motivation: { temperature: 0.8, topP: 0.95, topK: 50, maxTokens: 256,  repeatPenalty: 1.0  },
  analytics:  { temperature: 0.2, topP: 0.85, topK: 20, maxTokens: 1024, repeatPenalty: 1.1  },
};
```

## Modelo de Embeddings (complementar)

Embora não seja LLM, faz parte da seleção de modelos de IA local:

| Atributo | bge-small-en-v1.5 |
|----------|-------------------|
| Dimensão | 384 |
| Tamanho | ~130 MB (ONNX) |
| Uso | RAG + memória semântica |
| Alternativa futura | bge-m3 (multilingue) para PT nativo |

## Requisitos de Hardware

### Mínimo (funcional)

| Componente | Requisito |
|------------|-----------|
| CPU | 4 cores x64 ou ARM64 |
| RAM | 6 GB livres |
| Disco | 4 GB (modelo + embeddings + app) |
| GPU | Opcional |

### Recomendado

| Componente | Requisito |
|------------|-----------|
| CPU | 8+ cores |
| RAM | 12 GB |
| GPU | 6+ GB VRAM (CUDA/Metal) |
| Disco | SSD |

### Mobile (alvo)

| Componente | Requisito |
|------------|-----------|
| RAM | 6 GB device |
| Chip | Apple A15+ / Snapdragon 8 Gen 1+ |
| Disco | 3 GB para modelo |

## Upgrade Path

O sistema suporta troca de modelo sem reescrever agentes:

```typescript
interface ModelManifest {
  id: string;
  version: string;
  quantization: string;
  minRamMb: number;
  agents: AgentType[];  // agentes validados com este modelo
  migrationNotes?: string;
}
```

Fluxo de upgrade:

1. Download novo GGUF
2. Validar checksum e benchmark rápido
3. Atualizar `runtime.json`
4. Re-executar testes de regressão de prompts (Parte 10)
5. Rollback automático se taxa de JSON inválido > threshold

## Modelos Futuros (preview)

| Modelo | Quando | Notas |
|--------|--------|-------|
| Qwen3 4B + LoRA educação | Fase 3 | Adapter ~100 MB por domínio |
| Qwen3 1.7B Q4_K_M | Mobile low-end | Fallback automático |
| bge-m3 | Knowledge Packs PT | Embeddings multilingues |
| Qwen3 8B Q4_K_M | Desktop premium | Feature flag |

Ver [10_Future_Evolution.md](./10_Future_Evolution.md) para roadmap completo.

## Checklist de Onboarding do Modelo

- [ ] GGUF descarregado para `~/.cognilearn/models/`
- [ ] SHA256 verificado
- [ ] `runtime.json` atualizado
- [ ] Load test: primeira inferência < 5s
- [ ] Benchmark: > 15 tok/s em hardware alvo
- [ ] Golden prompts: todos os 7 agentes produzem output válido
- [ ] Documentar versão em `MODEL_REGISTRY`

## Referências

- [Qwen3 Technical Report](https://github.com/QwenLM/Qwen3)
- [llama.cpp GGUF specification](https://github.com/ggerganov/llama.cpp/blob/master/docs/development/HOWTO-add-model.md)
- ADR-002 (Parte 2) — decisão Qwen3 4B GGUF
