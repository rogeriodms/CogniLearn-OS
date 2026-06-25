# CogniLearn OS — Parte 1: Foundation

> **Sistema Operacional Cognitivo para Aprendizado**  
> Documentação fundacional que define visão, requisitos, personas, jornadas, MVP e roadmap.

---

## Propósito desta Parte

A **Parte 1 — Foundation** estabelece o alicerce conceitual e de produto do CogniLearn OS. Antes de arquitetura, implementação ou testes, esta seção responde às perguntas fundamentais:

- **Por que** o CogniLearn OS existe?
- **Para quem** ele foi concebido?
- **O que** ele deve fazer (requisitos funcionais)?
- **Como** ele deve se comportar (requisitos não funcionais)?
- **Qual** é o escopo do MVP e a evolução planejada?

Esta documentação serve como **fonte única de verdade** para decisões de produto, engenharia e qualidade em todo o monorepo.

---

## Índice de Documentos

| # | Documento | Descrição | Público-alvo |
|---|-----------|-----------|--------------|
| 00 | [README](./00_README.md) | Índice e orientação desta parte | Todos |
| 01 | [Vision](./01_Vision.md) | Visão estratégica e missão de longo prazo | Liderança, stakeholders |
| 02 | [Product Vision](./02_Product_Vision.md) | Proposta de valor e posicionamento de produto | Produto, design, marketing |
| 03 | [Problem Statement](./03_Problem_Statement.md) | Problemas que motivam o projeto | Produto, investidores |
| 04 | [Principles](./04_Principles.md) | Princípios de design e engenharia | Engenharia, arquitetura |
| 05 | [Functional Requirements](./05_Functional_Requirements.md) | RF-001 a RF-010 com critérios | Produto, QA, engenharia |
| 06 | [Non-Functional Requirements](./06_Non_Functional_Requirements.md) | Performance, privacidade, offline | Arquitetura, SRE, segurança |
| 07 | [Personas](./07_Personas.md) | Perfis detalhados de utilizadores | UX, produto, conteúdo |
| 08 | [User Journey](./08_User_Journey.md) | Jornadas end-to-end com diagramas | UX, produto, QA |
| 09 | [MVP](./09_MVP.md) | Escopo mínimo viável e stack técnica | Engenharia, produto |
| 10 | [Roadmap](./10_Roadmap.md) | Fases de evolução do produto | Roadmap, liderança |

---

## Visão Resumida

O **CogniLearn OS** é um sistema operacional cognitivo para aprendizado universal, construído sobre três pilares inegociáveis:

```mermaid
graph TB
    subgraph Pilares["Pilares Fundamentais"]
        A[Offline-First]
        B[Privacy-First]
        C[Local AI Only]
    end

    subgraph Capacidades["Capacidades Centrais"]
        D[Knowledge Packs]
        E[Digital Twin]
        F[Memory Engine]
        G[Learning Engine]
        H[Multi-Agent System]
    end

    A --> D
    B --> E
    C --> F
    D --> G
    E --> G
    F --> H
    G --> H
```

| Pilar | Significado | Implicação técnica |
|-------|-------------|-------------------|
| **Offline-First** | Funciona sem internet após setup inicial | SQLite local, assets embarcados, sync opcional futuro |
| **Privacy-First** | Dados do utilizador nunca saem do dispositivo por defeito | Sem telemetria obrigatória, sem APIs de inferência externas |
| **Local AI Only** | Toda inferência LLM ocorre no dispositivo | Qwen3 4B via llama.cpp, embeddings bge-small-en-v1.5 |

---

## Arquitetura Conceitual de Alto Nível

```mermaid
flowchart LR
    subgraph UI["Camada de Interface"]
        Dashboard
        SessaoAprendizado
        ImportKP[Import Knowledge Pack]
    end

    subgraph Agents["Multi-Agent"]
        Teacher
        Planner
        Examiner
        Reflection
        Memory
        Motivation
        Analytics
    end

    subgraph Engines["Motores Cognitivos"]
        LE[Learning Engine]
        ME[Memory Engine]
        RE[Reflection Engine]
        RAG[Offline RAG]
    end

    subgraph Data["Camada de Dados"]
        SQLite[(SQLite)]
        KG[Knowledge Graph]
        DT[Digital Twin]
    end

    UI --> Agents
    Agents --> Engines
    Engines --> Data
    RAG --> KG
    ME --> DT
    LE --> KG
```

---

## Relação com Outras Partes da Documentação

| Parte | Título | Relação com Foundation |
|-------|--------|------------------------|
| Part 2 | Architecture | Implementa os princípios e requisitos definidos aqui |
| Part 3 | Local AI | Detalha o runtime LLM referenciado nos RF-003 e NFR-AI |
| Part 4 | Memory Engine | Implementa RF-008 (Digital Twin) e memórias cognitivas |
| Part 5 | Learning Engine | Implementa RF-005, RF-006, RF-007 |
| Part 6 | Offline RAG | Implementa RF-004 e RF-010 |
| Part 7 | Mobile UI | Materializa jornadas e personas em interface |
| Part 8 | Data Layer | Persistência SQLite/Drizzle referenciada no MVP |
| Part 9 | Analytics Engine | Implementa RF-009 com analytics local |
| Part 10 | Quality & Testing | Critérios de aceitação vinculados aos RF/NFR |

---

## Convenções desta Documentação

### Identificadores de Requisitos

- **RF-xxx** — Requisito Funcional (ver [05_Functional_Requirements.md](./05_Functional_Requirements.md))
- **NFR-xxx** — Requisito Não Funcional (ver [06_Non_Functional_Requirements.md](./06_Non_Functional_Requirements.md))
- **AC-xxx** — Critério de Aceitação (referenciado em [Part 10 — Acceptance Criteria](../CogniLearnOS_Part10_Quality_Testing/09_Acceptance_Criteria.md))

### Prioridades

| Prioridade | Significado |
|------------|-------------|
| **P0** | Bloqueante para MVP — sem isso não há release |
| **P1** | Essencial pós-MVP na fase imediata |
| **P2** | Desejável — roadmap de médio prazo |
| **P3** | Futuro — visão de longo prazo |

### Estado dos Documentos

| Estado | Descrição |
|--------|-----------|
| `draft` | Em elaboração, sujeito a revisão |
| `review` | Pronto para revisão de stakeholders |
| `approved` | Aprovado como baseline |
| `deprecated` | Substituído por versão mais recente |

**Estado atual desta parte:** `review` (baseline v1.0 — Junho 2026)

---

## Stack Técnica do MVP (Referência Rápida)

| Componente | Tecnologia | Notas |
|------------|------------|-------|
| LLM | Qwen3 4B Instruct (GGUF) | Inferência via llama.cpp |
| Embeddings | bge-small-en-v1.5 | Vetorização local para RAG |
| Base de dados | SQLite | Persistência offline-first |
| ORM | Drizzle ORM | Type-safe, migrations versionadas |
| Conteúdo inicial | English Knowledge Pack | Primeiro pack oficial |
| Aprendizado | Adaptive Learning | Dificuldade e pacing adaptativos |
| Interface | Dashboard | Visão consolidada de progresso |

---

## Glossário Essencial

| Termo | Definição |
|-------|-----------|
| **Knowledge Pack** | Pacote de conteúdo estruturado (lições, exercícios, grafo de conhecimento) importável offline |
| **Digital Twin** | Representação computacional do perfil cognitivo do utilizador |
| **Mastery Score** | Pontuação 0–100 de domínio por conceito ou skill |
| **Memory Engine** | Subsistema que gere memórias episódicas, semânticas, procedimentais, preferências, metas, erros e revisões |
| **Reflection Engine** | Processamento pós-sessão para consolidação e insights |
| **Offline RAG** | Retrieval-Augmented Generation executado inteiramente no dispositivo |

---

## Como Utilizar Esta Documentação

### Para Product Owners

1. Comece por [03_Problem_Statement.md](./03_Problem_Statement.md) e [02_Product_Vision.md](./02_Product_Vision.md)
2. Valide escopo em [09_MVP.md](./09_MVP.md)
3. Priorize entregas com [10_Roadmap.md](./10_Roadmap.md)

### Para Engenheiros

1. Leia [04_Principles.md](./04_Principles.md) — regras inegociáveis
2. Implemente contra [05_Functional_Requirements.md](./05_Functional_Requirements.md) e [06_Non_Functional_Requirements.md](./06_Non_Functional_Requirements.md)
3. Consulte Part 2 (Architecture) para decisões técnicas detalhadas

### Para UX/Design

1. Estude [07_Personas.md](./07_Personas.md)
2. Mapeie fluxos em [08_User_Journey.md](./08_User_Journey.md)
3. Alinhe wireframes com jornadas e RF correspondentes

### Para QA

1. Derive casos de teste dos RF com coluna **Critérios de Aceitação**
2. Valide NFR com benchmarks da Part 10
3. Execute regressão contra AC vinculados em cada release

---

## Histórico de Versões

| Versão | Data | Autor | Alterações |
|--------|------|-------|------------|
| 1.0 | 2026-06-25 | CogniLearn Team | Baseline completa da Parte 1 Foundation |

---

## Contribuição e Revisão

Alterações nesta parte exigem:

1. **Impact assessment** — quais RF/NFR são afetados?
2. **Cross-reference update** — Partes 2–10 precisam de atualização?
3. **Aprovação** — Product Owner + Tech Lead para mudanças em RF/NFR P0

Para propostas de alteração, abra issue com tag `docs:foundation` e referencie o documento e secção afetados.
