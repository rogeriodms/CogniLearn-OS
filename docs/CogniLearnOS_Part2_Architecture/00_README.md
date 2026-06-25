# CogniLearn OS — Parte 2: Arquitetura

> Documentação de referência arquitetural do CogniLearn OS — sistema operativo de aprendizagem adaptativa com IA local, offline-first e arquitetura modular.

---

## Propósito desta Parte

A **Parte 2** define *como* o CogniLearn OS é estruturado tecnicamente. Enquanto a [Parte 1 — Foundation](../CogniLearnOS_Part1_Foundation/00_README.md) estabelece visão, requisitos e princípios de produto, esta parte traduz esses princípios em decisões concretas de engenharia: monorepo, camadas, bounded contexts, diagramas C4, regras de dependência, ADRs e ordem de implementação.

O objetivo é que qualquer engenheiro que entre no projeto consiga responder, em menos de uma hora de leitura:

1. **Onde** cada responsabilidade vive no código.
2. **Por que** cada decisão técnica foi tomada.
3. **Como** os pacotes se comunicam sem violar Clean Architecture nem DDD.
4. **Em que ordem** construir o sistema para chegar ao MVP com risco controlado.

---

## Público-alvo

| Perfil | Uso recomendado |
|--------|-----------------|
| Engenheiro backend/domínio | Foco em `03`, `04`, `07`, `08` |
| Engenheiro mobile/UI | Foco em `02`, `06`, `09`, `10` |
| Arquiteto / tech lead | Leitura completa, especialmente `01`, `05`, `06`, `08` |
| Product / QA | `01`, `05`, `10` para entender escopo e marcos |

---

## Índice de Documentos

| # | Documento | Conteúdo principal |
|---|-----------|-------------------|
| 00 | **README** (este ficheiro) | Navegação, glossário, ligações cruzadas |
| 01 | [Architecture Overview](./01_Architecture_Overview.md) | Visão geral, objetivos, restrições, stack |
| 02 | [Monorepo](./02_Monorepo.md) | Estrutura Turborepo, `apps/`, `packages/` |
| 03 | [Clean Architecture](./03_Clean_Architecture.md) | Camadas domain/application/infrastructure/ui |
| 04 | [DDD](./04_DDD.md) | Bounded contexts, agregados, eventos de domínio |
| 05 | [C4 Context](./05_C4_Context.md) | Diagrama de contexto do sistema |
| 06 | [C4 Containers](./06_C4_Containers.md) | Diagrama de contentores e pacotes |
| 07 | [Dependency Rules](./07_Dependency_Rules.md) | Regras de dependência e inversão |
| 08 | [ADRs](./08_ADRs.md) | Architecture Decision Records completos |
| 09 | [Offline First](./09_Offline_First.md) | Estratégia offline, sync, resiliência |
| 10 | [Implementation Order](./10_Implementation_Order.md) | Marcos, fases e ordem de construção |

---

## Ordem de Leitura Recomendada

### Leitura rápida (30 min)

```
01 → 02 → 05 → 06
```

### Leitura completa para implementação

```
01 → 02 → 03 → 04 → 07 → 08 → 09 → 10
```

### Antes de abrir um PR de arquitetura

```
07 → 08 → documento do bounded context afetado (Partes 3–9)
```

---

## Relação com Outras Partes da Documentação

```mermaid
flowchart LR
    P1[Parte 1<br/>Foundation] --> P2[Parte 2<br/>Arquitetura]
    P2 --> P3[Parte 3<br/>Local AI]
    P2 --> P4[Parte 4<br/>Memory Engine]
    P2 --> P5[Parte 5<br/>Learning Engine]
    P2 --> P6[Parte 6<br/>Offline RAG]
    P2 --> P7[Parte 7<br/>Mobile UI]
    P2 --> P8[Parte 8<br/>Data Layer]
    P2 --> P9[Parte 9<br/>Analytics]
    P2 --> P10[Parte 10<br/>Quality & Testing]
```

| Parte | Ligação com Arquitetura |
|-------|------------------------|
| Parte 3 — Local AI | Detalha `llm-runtime`, Qwen3, llama.cpp (ADR-002, ADR-003) |
| Parte 4 — Memory Engine | Bounded context `memory-engine`, eventos (ADR-008) |
| Parte 5 — Learning Engine | Bounded context `learning-engine`, orquestração pedagógica |
| Parte 6 — Offline RAG | `rag-engine`, `content-engine`, Knowledge Packs (ADR-010) |
| Parte 7 — Mobile UI | Camada UI, `apps/mobile`, UX offline |
| Parte 8 — Data Layer | SQLite, Drizzle, repositórios (ADR-004, ADR-006) |
| Parte 9 — Analytics Engine | Eventos, KPIs, privacy-by-design |
| Parte 10 — Quality | Testes por camada, gates de CI |

---

## Stack Tecnológica (Resumo)

| Camada | Tecnologia | Pacote / Local |
|--------|-----------|----------------|
| Mobile | React Native + Expo | `apps/mobile` |
| Linguagem | TypeScript (strict) | Todo o monorepo |
| Build / cache | Turborepo | Raiz do monorepo |
| Persistência | SQLite | `packages/shared` + infra por engine |
| ORM | Drizzle ORM | ADR-006 |
| Inferência LLM | llama.cpp (bindings nativos) | `packages/llm-runtime` |
| Modelo principal | Qwen3 4B Instruct GGUF Q4_K_M | ADR-002 |
| Embeddings | bge-small-en-v1.5 (local) | `packages/rag-engine` |
| Vetores | Índice local (SQLite + extensão ou flat) | `packages/rag-engine` |
| Estado leve | MMKV (preferências, cache quente) | `apps/mobile` |

---

## Estrutura do Monorepo (Visão Rápida)

```
CogniLearn-OS/
├── apps/
│   └── mobile/                 # App React Native / Expo
├── packages/
│   ├── shared/                 # Tipos, utilitários, contratos transversais
│   ├── llm-runtime/            # Abstração e bindings llama.cpp
│   ├── content-engine/         # Ingestão e gestão de Knowledge Packs
│   ├── rag-engine/             # Chunking, embeddings, retrieval
│   ├── memory-engine/          # Memória episódica, semântica, procedural
│   ├── learning-engine/        # Sessões, exercícios, mastery
│   ├── planner-engine/         # Planeamento de lições e rotas de estudo
│   ├── teacher-engine/         # Explicações, tutoring, scaffolding
│   ├── examiner-engine/        # Avaliação, quizzes, rubricas
│   ├── reflection-engine/      # Metacognição, journaling
│   ├── analytics-engine/       # KPIs, eventos, dashboards locais
│   └── digital-twin/           # Modelo do aprendiz (agregação cross-engine)
├── docs/                       # Documentação (esta parte)
├── turbo.json
├── package.json
└── tsconfig.base.json
```

---

## Princípios Arquiteturais (Herança da Parte 1)

Estes princígos governam todas as decisões documentadas nesta parte:

1. **Offline by default** — Nenhuma funcionalidade core depende de rede.
2. **Local data only** — Dados do aprendiz permanecem no dispositivo.
3. **Replaceable AI runtime** — LLM e embeddings são plugáveis via portas.
4. **Clean Architecture** — Domínio independente de frameworks.
5. **DDD** — Linguagem ubíqua e bounded contexts explícitos.
6. **Testability** — Casos de uso testáveis sem dispositivo nem GPU.
7. **Extensibility** — Novos Knowledge Packs e engines sem refactor global.

---

## Glossário Arquitetural

| Termo | Definição |
|-------|-----------|
| **Bounded Context** | Fronteira explícita de modelo de domínio com linguagem própria |
| **Engine** | Pacote `packages/*-engine` com lógica de domínio + aplicação |
| **Port** | Interface no domínio/aplicação que a infraestrutura implementa |
| **Adapter** | Implementação concreta de uma port (SQLite, llama.cpp, etc.) |
| **Knowledge Pack** | Pacote de conteúdo versionado com manifest, chunks e embeddings |
| **Digital Twin** | Representação agregada e evolutiva do perfil do aprendiz |
| **ADR** | Architecture Decision Record — registo imutável de decisão técnica |
| **Offline-first** | Design onde online é otimização, não pré-requisito |

---

## Convenções de Documentação

- Diagramas em **Mermaid** embutidos nos ficheiros `.md`.
- Identificadores de ADR no formato `ADR-NNN`.
- Bounded contexts referenciados pelo nome do pacote (`memory-engine`, não "Memory").
- Camadas referenciadas como `domain`, `application`, `infrastructure`, `ui`.
- Código de exemplo em TypeScript quando ilustrar contratos; paths relativos ao monorepo.

---

## Manutenção desta Parte

| Evento | Ação |
|--------|------|
| Novo pacote em `packages/` | Atualizar `02`, `06`, `07`, `10` |
| Nova decisão técnica relevante | Adicionar ADR em `08` (nunca editar ADRs aceites) |
| Mudança de modelo LLM | Novo ADR; referenciar em `01` e Parte 3 |
| Novo bounded context | Atualizar `04`, `06`, `07` |
| Marco de MVP concluído | Atualizar `10` com estado real vs. planeado |

---

## Critérios de "Pronto" para Arquitetura

Antes de considerar a arquitetura base estável para o MVP:

- [ ] Todos os pacotes listados em `02` existem com estrutura de camadas em `03`.
- [ ] Nenhuma dependência proibida em `07` (validada por script de CI).
- [ ] ADRs `001`–`010` aceites e sem conflito entre si.
- [ ] App mobile arranca offline com SQLite migrado e modelo GGUF carregável.
- [ ] Pelo menos um Knowledge Pack (English) importável end-to-end.
- [ ] Fluxo mínimo: sessão de aprendizagem → memória → analytics local.

---

## Contacto e Contribuição

Alterações arquiteturais significativas **exigem** ADR antes da implementação. PRs que introduzem dependências entre pacotes devem incluir justificação explícita e atualização de `07_Dependency_Rules.md` quando aplicável.

Para dúvidas sobre escopo de produto, consultar a Parte 1. Para detalhes de implementação de um engine específico, consultar a parte correspondente (3–9).
