# Parte 3 — Local AI

## Visão Geral

A **Parte 3** define o subsistema de inteligência artificial local do CogniLearn OS: runtime, modelos, orquestração multi-agente, gestão de contexto, pipeline de inferência e o **Reflection Engine**. Todo o processamento de linguagem natural ocorre **no dispositivo**, sem dependência de APIs cloud para o núcleo pedagógico.

### Princípios Fundamentais

| Princípio | Descrição |
|-----------|-----------|
| **Offline-first** | Inferência 100% local via llama.cpp; rede opcional apenas para sync e atualizações |
| **Single-model multi-agent** | Um único modelo (Qwen3 4B Instruct GGUF) serve todos os agentes via prompts especializados |
| **Orçamento de tokens** | Janela de contexto finita (32K) gerida com prioridades e truncamento inteligente |
| **Substituibilidade** | Interface `ILLMProvider` permite trocar runtime ou modelo sem alterar domínio |
| **Privacidade por design** | Dados do aluno nunca saem do dispositivo durante inferência |

### Stack Tecnológica

```
┌─────────────────────────────────────────────────────────┐
│  CogniLearn OS — Local AI Stack                         │
├─────────────────────────────────────────────────────────┤
│  LLM        │ Qwen3 4B Instruct GGUF (Q4_K_M)          │
│  Runtime    │ llama.cpp (via node-llama-cpp / binding) │
│  Embeddings │ bge-small-en-v1.5 (RAG + memória)        │
│  Storage    │ SQLite (metadados de sessão e cache)     │
└─────────────────────────────────────────────────────────┘
```

### Índice de Documentos

| # | Documento | Conteúdo |
|---|-----------|----------|
| 01 | [Local AI Strategy](./01_Local_AI_Strategy.md) | Estratégia, trade-offs cloud vs local, roadmap |
| 02 | [LLM Runtime](./02_LLM_Runtime.md) | Integração llama.cpp, carregamento de modelo, lifecycle |
| 03 | [Model Selection](./03_Model_Selection.md) | Qwen3 4B, quantização Q4_K_M, critérios de escolha |
| 04 | [Context Management](./04_Context_Management.md) | Janela de contexto, prioridades, token budgets |
| 05 | [Multi-Agent](./05_Multi_Agent.md) | Padrão single-model, papéis dos 7 agentes |
| 06 | [Prompt Engine](./06_Prompt_Engine.md) | Templates por agente, variáveis, versionamento |
| 07 | [Inference Pipeline](./07_Inference_Pipeline.md) | Fluxo completo, diagrama Mermaid, estados |
| 08 | [Performance](./08_Performance.md) | Latência, batching, cache KV, profiling |
| 09 | [Security](./09_Security.md) | Sandboxing, validação de saída, prompt injection |
| 10 | [Future Evolution](./10_Future_Evolution.md) | Modelos futuros, LoRA, edge GPU |
| 11 | [Reflection Engine](./11_Reflection_Engine.md) | Análise pós-sessão, perguntas, outputs para memória |

### Relação com Outras Partes

```
Part 1 (Foundation)     → Requisitos e visão de produto
Part 2 (Architecture)   → ADRs, containers, Clean Architecture
Part 3 (Local AI)       → ← ESTE MÓDULO
Part 4 (Memory Engine)  → Destino dos outputs do Reflection Engine
Part 5 (Learning Engine)→ Orquestra sessões que consomem agentes
Part 6 (Offline RAG)    → Contexto recuperado injetado no prompt
Part 8 (Data Layer)     → Persistência SQLite compartilhada
Part 9 (Analytics)      → Agente Analytics e KPIs derivados
```

### Agentes do Sistema

O CogniLearn OS opera com **sete agentes especializados**, todos executados sobre o mesmo modelo:

1. **Teacher** — Explica conceitos, responde dúvidas, adapta linguagem
2. **Planner** — Gera e ajusta planos de estudo personalizados
3. **Examiner** — Cria e avalia exercícios e provas
4. **Reflection** — Analisa sessões concluídas (Reflection Engine)
5. **Memory** — Extrai e estrutura fatos para o Memory Engine
6. **Motivation** — Mensagens de encorajamento e gestão de streaks
7. **Analytics** — Resume métricas e gera insights para dashboards

### Fluxo de Sessão (Resumo)

```mermaid
sequenceDiagram
    participant U as Utilizador
    participant L as Learning Engine
    participant P as Planner Agent
    participant T as Teacher Agent
    participant E as Examiner Agent
    participant R as Reflection Engine
    participant M as Memory Engine

    U->>L: Inicia sessão
    L->>P: Solicita plano da sessão
    P-->>L: Plano (warm-up, lição, prática)
    L->>T: Executa lição
    T-->>U: Explicações interativas
    L->>E: Gera avaliação
    E-->>L: Resultados
    L->>R: Trigger pós-sessão
    R-->>M: Insights + updates
    M-->>L: Digital Twin atualizado
```

### Convenções desta Documentação

- **Tokens**: referência à unidade de subword do tokenizer do Qwen3
- **Context window**: 32.768 tokens (configurável, default do modelo)
- **Agent**: papel lógico com system prompt dedicado; não é um processo separado
- **Inference**: uma chamada completa ao llama.cpp (prompt → completion)
- Código de exemplo em **TypeScript** salvo indicação contrária
- Diagramas em **Mermaid** quando aplicável

### Pré-requisitos de Leitura

Recomenda-se ler antes:

- Parte 1 — `02_Product_Vision.md`, `09_MVP.md`
- Parte 2 — `01_Architecture_Overview.md`, `08_ADRs.md`
- Parte 5 — `09_Session_Flow.md`

### Glossário Rápido

| Termo | Definição |
|-------|-----------|
| GGUF | Formato de modelo quantizado para llama.cpp |
| Q4_K_M | Quantização 4-bit com mistura K-quants (balanço qualidade/tamanho) |
| KV cache | Cache de key-value attention para acelerar tokens subsequentes |
| System prompt | Instruções fixas que definem o comportamento do agente |
| Digital Twin | Representação computacional do estado do aluno (Parte 4) |
| RAG | Retrieval-Augmented Generation — contexto de documentos externos |

### Estado da Implementação

| Componente | Status MVP | Notas |
|------------|------------|-------|
| llama.cpp binding | Planeado | node-llama-cpp ou WASM para mobile |
| Qwen3 4B Q4_K_M | Planeado | ~2.5 GB em disco |
| Multi-agent routing | Planeado | Prompt Engine + AgentRouter |
| Reflection Engine | Especificado | Ver doc 11 |
| Embeddings bge-small | Planeado | Parte 6 |

### Contribuição

Ao alterar contratos de inferência ou templates de agente:

1. Atualizar documento correspondente nesta parte
2. Alinhar interfaces em `packages/ai-runtime/`
3. Verificar impacto na Parte 4 (Memory) e Parte 5 (Learning)
4. Executar benchmarks de latência (doc 08) antes de merge
