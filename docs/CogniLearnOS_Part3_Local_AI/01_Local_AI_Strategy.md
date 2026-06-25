# Estratégia de IA Local

## Objetivo

Definir a estratégia de inteligência artificial do CogniLearn OS: por que processar localmente, como equilibrar qualidade e recursos, e qual roadmap de evolução seguir sem comprometer a privacidade e a experiência offline.

## Contexto de Produto

O CogniLearn OS é uma plataforma de aprendizagem adaptativa que personaliza conteúdo através de um **Digital Twin**, **Memory Engine**, **Planner** e **RAG offline**. A IA não é um chatbot genérico — é o motor que:

- Explica conceitos no nível certo para cada aluno
- Gera exercícios calibrados à dificuldade atual
- Reflete sobre sessões e consolida aprendizagens
- Alimenta analytics e recomendações

Para cumprir a promessa de **aprendizagem privada e disponível sem internet**, a inferência principal deve residir no dispositivo.

## Decisão Arquitetural (ADR-002, ADR-003)

| ADR | Decisão | Rationale |
|-----|---------|-----------|
| ADR-002 | Qwen3 4B Instruct GGUF | Melhor relação qualidade/tamanho/latência em hardware consumer |
| ADR-003 | llama.cpp como runtime | Maduro, cross-platform, suporte GGUF nativo, WASM para mobile |
| ADR-005 | Providers substituíveis | Permite evoluir para outros runtimes sem reescrever domínio |

## Cloud vs Local — Análise Comparativa

### Por que Local (escolha primária)

| Vantagem | Impacto no produto |
|----------|-------------------|
| **Privacidade** | Dados pedagógicos sensíveis nunca transitam para terceiros |
| **Offline** | Estudo em avião, áreas rurais, restrições escolares |
| **Custo previsível** | Sem faturação por token; modelo comprado/bundled uma vez |
| **Latência estável** | Sem dependência de rede para respostas interativas |
| **Controlo total** | Versionamento de modelo, prompts e comportamento |

### Limitações aceites

| Limitação | Mitigação |
|-----------|-----------|
| Modelos menores que cloud SOTA | RAG offline + prompts especializados + multi-agent |
| Consumo de RAM/CPU | Quantização Q4_K_M, context pruning, lazy loading |
| Atualizações de modelo | Knowledge Packs versionados; modelo base atualizável |
| Geração longa mais lenta | Streaming, limites de `max_tokens`, cache KV |

### Quando Cloud pode ser opcional (futuro)

- Sincronização de progresso entre dispositivos (não inferência)
- Download de Knowledge Packs e modelos maiores
- **Nunca** como requisito para funcionalidade core de aprendizagem

## Modelo Primário: Qwen3 4B Instruct

### Características relevantes

```
Modelo:     Qwen3-4B-Instruct
Formato:    GGUF
Quantização: Q4_K_M (recomendada para MVP)
Parâmetros: ~4B (efetivos após quantização ~2.5 GB)
Contexto:   32K tokens nativos
Idiomas:    Multilingue com forte suporte a EN; PT via prompt/RAG
Licença:    Apache 2.0 (verificar release específico)
```

### Por que 4B e não 7B/13B?

| Critério | 4B Q4_K_M | 7B+ |
|----------|-----------|-----|
| RAM mínima | ~4 GB | ~8 GB+ |
| Latência mobile | Aceitável com WASM/GPU | Frequentemente inviável |
| Qualidade instrução | Suficiente com RAG | Melhor raw, mas custo alto |
| Tamanho download | ~2.5 GB | ~4–8 GB |

Para o MVP, **4B com RAG e agentes especializados** supera um modelo maior sem contexto pedagógico.

## Padrão Single-Model Multi-Agent

Em vez de carregar múltiplos modelos (um por agente), o CogniLearn OS usa **um único modelo** com **system prompts distintos**:

```
┌──────────────────────────────────────────┐
│           Qwen3 4B (única instância)     │
├──────────────────────────────────────────┤
│  AgentRouter                             │
│    ├─ Teacher    (system: TEACHER_V1)    │
│    ├─ Planner    (system: PLANNER_V1)    │
│    ├─ Examiner   (system: EXAMINER_V1)   │
│    ├─ Reflection (system: REFLECT_V1)    │
│    ├─ Memory     (system: MEMORY_V1)     │
│    ├─ Motivation (system: MOTIVATION_V1) │
│    └─ Analytics  (system: ANALYTICS_V1)  │
└──────────────────────────────────────────┘
```

**Benefícios:**

- Uma única carga de modelo na RAM
- KV cache reutilizável entre turnos do mesmo agente
- Manutenção simplificada (um artefato GGUF)
- Troca de modelo afeta todos os agentes uniformemente

**Trade-off:** cada agente não pode ter fine-tune separado no MVP; compensado por prompts ricos e few-shot examples no template.

## Embeddings: bge-small-en-v1.5

Embora não seja um LLM, faz parte da stack de IA local:

| Uso | Descrição |
|-----|-----------|
| RAG (Parte 6) | Indexação e retrieval de Knowledge Packs |
| Memória semântica (Parte 4) | Similaridade entre conceitos e episódios |
| Deduplicação | Evitar memórias redundantes na consolidação |

Dimensão do vetor: **384**. Runtime: ONNX ou llama.cpp embedding mode, conforme plataforma.

## Orçamento Global de Recursos

### Desktop (referência)

| Recurso | Alocação típica |
|---------|-----------------|
| RAM modelo | 2.5–3.5 GB |
| RAM embeddings | 200–400 MB |
| RAM SQLite + app | 500 MB–1 GB |
| Contexto ativo | até 8K tokens prompt + 2K completion |
| Threads CPU | `n_threads = cores físicos - 1` |

### Mobile (alvo futuro)

| Recurso | Alocação típica |
|---------|-----------------|
| RAM modelo | 2.5 GB (quantização obrigatória) |
| Contexto ativo | 4K prompt + 1K completion |
| GPU | Metal/Vulkan quando disponível |

## Pipeline de Qualidade

Garantir que a IA local produz output pedagógico confiável:

1. **Prompts versionados** — cada agente tem template com schema de saída
2. **Validação estruturada** — JSON schema ou regex para outputs machine-readable
3. **Guardrails** — filtros pós-geração (tamanho, tom, conteúdo inadequado)
4. **Fallback determinístico** — templates estáticos se inferência falhar
5. **Testes de regressão** — golden prompts com expected structure (Parte 10)

## Integração com o Ecossistema

```mermaid
flowchart LR
    subgraph LocalAI [Parte 3 - Local AI]
        LLM[llama.cpp + Qwen3]
        PE[Prompt Engine]
        AR[Agent Router]
    end

    subgraph Consumers [Consumidores]
        LE[Learning Engine]
        ME[Memory Engine]
        RAG[Offline RAG]
        AN[Analytics]
    end

    LE --> AR
    AR --> PE
    PE --> LLM
    RAG --> PE
    ME --> PE
    LLM --> ME
    LLM --> AN
```

## Roadmap por Fase

### Fase 1 — MVP (atual)

- [x] Especificação completa (esta documentação)
- [ ] Binding llama.cpp funcional
- [ ] Carregamento Qwen3 4B Q4_K_M
- [ ] Agentes Teacher, Planner, Examiner
- [ ] Reflection Engine básico
- [ ] Token budget manager

### Fase 2 — Consolidação

- [ ] Todos os 7 agentes em produção
- [ ] Streaming de respostas na UI
- [ ] Profiling e otimização (doc 08)
- [ ] Cache de prompts frequentes

### Fase 3 — Evolução

- [ ] Suporte a modelos 7B em desktop high-end
- [ ] LoRA adapters por domínio (matemática, línguas)
- [ ] GPU acceleration mobile
- [ ] Avaliação A/B de quantizações

## Métricas de Sucesso

| Métrica | Alvo MVP | Alvo v1.0 |
|---------|----------|-----------|
| Time-to-first-token | < 2s desktop | < 1s com GPU |
| Tokens/segundo | > 15 CPU | > 40 GPU |
| Taxa de JSON válido (agentes estruturados) | > 95% | > 99% |
| Uso RAM pico | < 5 GB | < 4 GB mobile |
| Disponibilidade offline | 100% core features | 100% |

## Riscos e Mitigações

| Risco | Probabilidade | Mitigação |
|-------|---------------|-----------|
| Qualidade insuficiente em PT | Média | RAG em PT, prompts bilíngues, fine-tune futuro |
| Hardware insuficiente | Alta (mobile antigo) | Degradar contexto, modelo menor, aviso ao utilizador |
| Alucinações em avaliação | Média | Examiner com rubrica + validação cruzada com gabarito RAG |
| Prompt injection | Baixa | Sanitização, system prompt hardened (doc 09) |

## Conclusão

A estratégia de IA local do CogniLearn OS aposta em **um modelo compacto, bem orquestrado e enriquecido por contexto** (RAG + Memory + Digital Twin) em vez de modelos cloud genéricos. O padrão single-model multi-agent maximiza recursos limitados enquanto preserva especialização comportamental via Prompt Engine.

Próximo passo: [02_LLM_Runtime.md](./02_LLM_Runtime.md) — detalhes de integração com llama.cpp.
