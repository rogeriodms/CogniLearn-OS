# Visão Geral da Arquitetura

## Introdução

O **CogniLearn OS** é um sistema operativo de aprendizagem pessoal que combina pedagogia adaptativa, memória de longo prazo e inferência de IA **100% local** no dispositivo do utilizador. A arquitetura foi desenhada para estudantes que precisam de aprender em condições de conectividade limitada, com forte ênfase em privacidade, personalização e substituibilidade dos componentes de IA.

Este documento apresenta a visão arquitetural de alto nível: objetivos, restrições, padrões adoptados, fluxos principais e como as peças do monorepo colaboram para entregar valor pedagógico sem depender de serviços cloud.

---

## Objetivos Arquiteturais

### Objetivos Primários

| # | Objetivo | Métrica de sucesso |
|---|----------|-------------------|
| O1 | **Offline-first** | 100% das funcionalidades MVP operam sem rede |
| O2 | **Privacidade** | Zero telemetria obrigatória; dados só no dispositivo |
| O3 | **Substituibilidade de IA** | Trocar modelo GGUF sem alterar domínio |
| O4 | **Modularidade** | Cada engine evolui e testa-se isoladamente |
| O5 | **Time-to-feedback** | Primeira resposta do tutor em < 3s (dispositivo médio) |

### Objetivos Secundários

- Suportar múltiplos Knowledge Packs (inglês, AWS, Node.js, etc.) sem refactor.
- Permitir evolução futura para sync opcional multi-dispositivo.
- Manter superfície de testes unitários > 80% no domínio e aplicação.
- Garantir que novos engenheiros compreendam fronteiras em < 1 semana.

---

## Restrições e Premissas

### Restrições Técnicas

1. **Plataforma inicial**: iOS e Android via React Native / Expo.
2. **Sem backend obrigatório**: Não existe API central no MVP.
3. **Modelo LLM**: Qwen3 4B Instruct GGUF quantizado (Q4_K_M) — ver ADR-002.
4. **Runtime de inferência**: llama.cpp com bindings nativos — ver ADR-003.
5. **Persistência**: SQLite único por instalação — ver ADR-004.
6. **ORM**: Drizzle para type-safety e migrações — ver ADR-006.

### Restrições de Produto

- Idioma de conteúdo MVP: inglês (Knowledge Pack English).
- Um perfil de aprendiz por instalação no MVP.
- Sem colaboração social ou classrooms no MVP.

### Premissas

- Dispositivos alvo têm ≥ 6 GB RAM e armazenamento livre ≥ 4 GB.
- O utilizador aceita download inicial do modelo (~2,5 GB) e dos packs.
- Expo dev client ou build nativo para bindings llama.cpp.

---

## Padrões Arquiteturais Adoptados

```mermaid
flowchart TB
    subgraph patterns [Padrões]
        CA[Clean Architecture]
        DDD[Domain-Driven Design]
        HF[Hexagonal / Ports & Adapters]
        ED[Event-Driven<br/>comunicação interna]
        OF[Offline-First]
    end

    CA --> DDD
    DDD --> HF
    HF --> ED
    OF --> CA
```

| Padrão | Onde se aplica | Benefício |
|--------|---------------|-----------|
| Clean Architecture | Todos os `packages/*` | Domínio testável e framework-agnostic |
| DDD | Cada engine = bounded context | Modelos coerentes, linguagem ubíqua |
| Ports & Adapters | `llm-runtime`, repositórios, RAG | Substituição de implementações |
| Event-Driven | `memory-engine`, `analytics-engine` | Desacoplamento e audit trail local |
| CQRS leve | Queries de dashboard vs. commands de sessão | Performance em leituras analíticas |
| Offline-First | Toda a stack | Resiliência e privacidade |

---

## Visão Lógica do Sistema

```mermaid
flowchart TB
    subgraph ui [Camada UI]
        Mobile[apps/mobile<br/>React Native / Expo]
    end

    subgraph orchestration [Orquestração Pedagógica]
        LE[learning-engine]
        PE[planner-engine]
        TE[teacher-engine]
        EE[examiner-engine]
        RE[reflection-engine]
    end

    subgraph intelligence [Inteligência Local]
        LLM[llm-runtime]
        RAG[rag-engine]
        CE[content-engine]
    end

    subgraph cognition [Cognição & Estado]
        ME[memory-engine]
        DT[digital-twin]
        AE[analytics-engine]
    end

    subgraph foundation [Fundação]
        DB[(SQLite + Drizzle)]
        SH[shared]
    end

    Mobile --> LE
    Mobile --> AE
    LE --> PE
    LE --> TE
    LE --> EE
    LE --> RE
    TE --> LLM
    TE --> RAG
    RAG --> CE
    LE --> ME
    ME --> DT
    ME --> AE
    LE --> AE
    ME --> DB
    RAG --> DB
    AE --> DB
    LE --> SH
    LLM --> SH
```

---

## Fluxo Principal: Sessão de Aprendizagem

O fluxo abaixo descreve o caminho feliz de uma sessão adaptativa — da intenção do utilizador à persistência de memória e analytics.

```mermaid
sequenceDiagram
    actor U as Utilizador
    participant UI as apps/mobile
    participant LE as learning-engine
    participant PL as planner-engine
    participant ME as memory-engine
    participant RAG as rag-engine
    participant LLM as llm-runtime
    participant TE as teacher-engine
    participant AE as analytics-engine

    U->>UI: Inicia sessão
    UI->>LE: StartSession(command)
    LE->>PL: PlanNextActivity(learnerContext)
    PL->>ME: GetMasterySnapshot()
    ME-->>PL: MasterySnapshot
    PL-->>LE: ActivityPlan
    LE->>AE: emit(SessionStarted)

    loop Atividades da sessão
        LE->>TE: GenerateExplanation(topic)
        TE->>RAG: RetrieveContext(query)
        RAG-->>TE: ContextChunks
        TE->>LLM: Complete(prompt + context)
        LLM-->>TE: Response
        TE-->>LE: TutorMessage
        LE->>UI: Render activity
        U->>UI: Responde exercício
        UI->>LE: SubmitAnswer
        LE->>ME: RecordAttempt(event)
        ME->>AE: emit(AttemptRecorded)
    end

    LE->>ME: ConsolidateSession()
  LE->>AE: emit(SessionCompleted)
    LE-->>UI: SessionSummary
```

---

## Separação de Responsabilidades por Engine

| Pacote | Responsabilidade única | Não deve |
|--------|------------------------|----------|
| `learning-engine` | Orquestrar sessões e estado da lição | Chamar llama.cpp directamente |
| `planner-engine` | Decidir *o que* estudar a seguir | Persistir em SQLite |
| `teacher-engine` | Gerar explicações e scaffolding | Calcular mastery scores |
| `examiner-engine` | Avaliar respostas e rubricas | Planear curriculum |
| `reflection-engine` | Metacognição e prompts reflexivos | Indexar documentos RAG |
| `memory-engine` | Memória episódica/semântica/procedural | Renderizar UI |
| `rag-engine` | Retrieval e ranking de contexto | Gerir Knowledge Pack files |
| `content-engine` | Import/validação de Knowledge Packs | Inferência LLM |
| `llm-runtime` | Carregar modelo, tokenizar, inferir | Lógica pedagógica |
| `analytics-engine` | Agregar eventos, KPIs, relatórios | Alterar domínio de memória |
| `digital-twin` | Vista unificada do perfil do aprendiz | Duplicar regras de mastery |
| `shared` | Tipos, erros, utilitários puros | Lógica de negócio |

---

## Camadas Transversais

Todos os engines seguem a mesma estrutura interna (detalhada em `03_Clean_Architecture.md`):

```
packages/<engine>/
├── src/
│   ├── domain/           # Entidades, VOs, eventos, portas
│   ├── application/      # Casos de uso, DTOs, orquestração
│   ├── infrastructure/   # Drizzle repos, adapters llama, filesystem
│   └── index.ts          # API pública do pacote
```

A camada **UI** vive exclusivamente em `apps/mobile`, que consome apenas APIs públicas dos pacotes (tipicamente camada `application` via facades).

---

## Modelo de Dados Conceptual

```mermaid
erDiagram
    LEARNER ||--o{ SESSION : has
    SESSION ||--o{ ATTEMPT : contains
    LEARNER ||--o{ MASTERY_RECORD : tracks
    LEARNER ||--|| DIGITAL_TWIN : modeled_by
    KNOWLEDGE_PACK ||--o{ DOCUMENT : contains
    DOCUMENT ||--o{ CHUNK : split_into
    CHUNK ||--o{ EMBEDDING : has
    LEARNER ||--o{ EPISODIC_MEMORY : remembers
    LEARNER ||--o{ ANALYTICS_EVENT : generates

    LEARNER {
        string id PK
        string displayName
        datetime createdAt
    }
    SESSION {
        string id PK
        string learnerId FK
        string packId FK
        datetime startedAt
        datetime endedAt
    }
    MASTERY_RECORD {
        string conceptId PK
        float score
        datetime updatedAt
    }
```

A implementação física está na Parte 8 (Data Layer); aqui o diagrama serve para alinhar linguagem entre bounded contexts.

---

## Requisitos Não-Funcionais Arquiteturais

| Categoria | Requisito | Implicação arquitetural |
|-----------|-----------|------------------------|
| Performance | Inferência < 3s (prompt médio) | Quantização Q4_K_M, contexto RAG limitado |
| Performance | Arranque app < 5s | Lazy load do modelo LLM |
| Fiabilidade | Zero perda de progresso | Transacções SQLite, write-ahead |
| Segurança | Dados locais encriptados em repouso | SQLCipher ou OS keystore (fase 2) |
| Manutenibilidade | ADR para decisões | Pasta `08_ADRs.md` |
| Testabilidade | CI sem GPU | Mocks de `LlmPort`, `EmbeddingPort` |
| Portabilidade | iOS + Android | Abstrações nativas em `llm-runtime` |

---

## Integração com IA Local

A estratégia de IA segue três princípios:

1. **Uma porta, múltiplos adapters** — `LlmPort` no domínio; `LlamaCppAdapter` na infra.
2. **RAG antes do LLM** — Contexto recuperado localmente reduz alucinações e tokens.
3. **Modelo substituível** — Manifest do modelo em config; ADR-005 para providers alternativos.

Pipeline de inferência (resumo):

```
Query do tutor
    → planner define necessidade de contexto
    → rag-engine retrieval (top-k chunks)
    → teacher-engine monta prompt estruturado
    → llm-runtime inferência
    → pós-processamento (citações, safety local)
    → resposta ao learning-engine
```

Detalhes completos na Parte 3 (Local AI).

---

## Evolução Planeada (Pós-MVP)

| Fase | Capacidade | Impacto arquitetural |
|------|-----------|---------------------|
| v0.2 | Sync opcional (CRDT ou last-write-wins) | Novo bounded context `sync-engine` |
| v0.3 | Múltiplos perfis / household | Multi-tenancy no SQLite |
| v0.4 | Modelos maiores (8B) com offload GPU | Pluggable backends em `llm-runtime` |
| v0.5 | Marketplace de Knowledge Packs | Assinatura de packs, CDN opcional |
| v1.0 | Extensões (widgets, Siri shortcuts) | Módulos nativos adicionais |

Cada fase acima requer ADR antes de implementação.

---

## Riscos Arquiteturais e Mitigações

| Risco | Probabilidade | Impacto | Mitigação |
|-------|--------------|---------|-----------|
| Performance LLM em dispositivos low-end | Alta | Alto | Fallback para respostas template; modelo menor |
| Tamanho do bundle + modelo | Média | Alto | Download sob demanda; OTA só para JS |
| Complexidade do monorepo | Média | Médio | Turborepo, regras CI de dependência |
| Drift entre engines | Média | Alto | `shared` mínimo; eventos tipados |
| Migrações SQLite corruptas | Baixa | Crítico | Backup automático; testes de migração |

---

## Resumo

O CogniLearn OS é um **monorepo TypeScript offline-first** organizado em **engines de domínio** (bounded contexts DDD), cada um com **Clean Architecture** interna. A app mobile orquestra sessões de aprendizagem; a inteligência corre localmente via **llama.cpp + Qwen3** com **RAG** sobre **Knowledge Packs**; o estado do aprendiz persiste em **SQLite/Drizzle** e alimenta **memória**, **digital twin** e **analytics** locais.

Os documentos seguintes desta parte detalham cada facet desta visão: estrutura do monorepo (`02`), camadas (`03`), domínio (`04`), diagramas C4 (`05`–`06`), regras (`07`), decisões (`08`), offline (`09`) e ordem de construção (`10`).
