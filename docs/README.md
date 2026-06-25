# CogniLearn OS — Documentação Completa

> **Sistema Operacional Cognitivo para Aprendizado**  
> Plataforma universal de aprendizado baseada em IA local, memória cognitiva e personalização profunda.

---

## Fase 2 — Engenharia Completa (NOVO)

A documentação de **implementação** está em [`docs/phase2/`](./phase2/README.md):

| | Fase 1 (`CogniLearnOS_Part*`) | Fase 2 (`phase2/M*`) |
|---|-------------------------------|----------------------|
| **Propósito** | Visão, arquitetura, especificações | Engenharia implementável |
| **Documentos** | 112 | **96** |
| **Linhas** | ~38.600 | **~50.100** |
| **Profundidade** | Specs de alto nível | Contratos TS, algoritmos, DDL, prompts Cursor |

**Começar implementação:** [`phase2/M15_Cursor_Development_Guide/`](./phase2/M15_Cursor_Development_Guide/00_README.md)  
**Arquitetura do framework:** [`phase2/00_Framework_Architecture.md`](./phase2/00_Framework_Architecture.md)

---

## O que é o CogniLearn OS?

O CogniLearn OS **não é um aplicativo de inglês**. É um **motor universal de aprendizado** alimentado por Inteligência Artificial local, capaz de ensinar qualquer domínio do conhecimento através de **Knowledge Packs**.

O sistema funciona como um **professor particular inteligente** que:

- Compreende e lembra do aluno (Digital Twin)
- Identifica dificuldades e mede evolução
- Adapta conteúdo, exercícios e revisões
- Opera **100% offline** após configuração inicial
- Nunca envia dados para servidores externos

### Stack Técnica (MVP)

| Componente | Tecnologia |
|------------|------------|
| LLM | Qwen3 4B Instruct (GGUF, Q4_K_M) |
| Runtime | llama.cpp |
| Embeddings | bge-small-en-v1.5 |
| Persistência | SQLite + Drizzle ORM |
| Mobile | React Native + Expo |
| Monorepo | Turborepo + pnpm |

---

## Mapa da Documentação

A documentação está organizada em **10 partes** e **111 documentos**, cobrindo desde a visão de produto até critérios de aceitação e testes.

```mermaid
graph TB
    subgraph Foundation["🏛️ Fundação"]
        P1[Part 1 — Foundation]
    end

    subgraph Architecture["🏗️ Arquitetura"]
        P2[Part 2 — Architecture]
    end

    subgraph Engines["⚙️ Engines"]
        P3[Part 3 — Local AI]
        P4[Part 4 — Memory Engine]
        P5[Part 5 — Learning Engine]
        P6[Part 6 — Offline RAG]
        P9[Part 9 — Analytics Engine]
    end

    subgraph Platform["📱 Plataforma"]
        P7[Part 7 — Mobile UI]
        P8[Part 8 — Data Layer]
    end

    subgraph Quality["✅ Qualidade"]
        P10[Part 10 — Quality & Testing]
    end

    P1 --> P2
    P2 --> P3 & P4 & P5 & P6 & P7 & P8
    P3 & P4 & P5 & P6 --> P9
    P1 & P2 & P3 & P4 & P5 & P6 & P7 & P8 & P9 --> P10
```

---

## Índice por Parte

### Parte 1 — Foundation

Define **por que** o CogniLearn OS existe, **para quem** e **o que** deve fazer.

| Documento | Conteúdo |
|-----------|----------|
| [00_README](./CogniLearnOS_Part1_Foundation/00_README.md) | Índice, pilares, glossário |
| [01_Vision](./CogniLearnOS_Part1_Foundation/01_Vision.md) | Visão estratégica e missão |
| [02_Product_Vision](./CogniLearnOS_Part1_Foundation/02_Product_Vision.md) | Proposta de valor e posicionamento |
| [03_Problem_Statement](./CogniLearnOS_Part1_Foundation/03_Problem_Statement.md) | Problemas que motivam o projeto |
| [04_Principles](./CogniLearnOS_Part1_Foundation/04_Principles.md) | Princípios de design e engenharia |
| [05_Functional_Requirements](./CogniLearnOS_Part1_Foundation/05_Functional_Requirements.md) | RF-001 a RF-010 com critérios de aceitação |
| [06_Non_Functional_Requirements](./CogniLearnOS_Part1_Foundation/06_Non_Functional_Requirements.md) | Performance, privacidade, offline |
| [07_Personas](./CogniLearnOS_Part1_Foundation/07_Personas.md) | 5 personas detalhadas |
| [08_User_Journey](./CogniLearnOS_Part1_Foundation/08_User_Journey.md) | 6 jornadas com diagramas |
| [09_MVP](./CogniLearnOS_Part1_Foundation/09_MVP.md) | Escopo MVP e gates de lançamento |
| [10_Roadmap](./CogniLearnOS_Part1_Foundation/10_Roadmap.md) | 7 fases de evolução |

**Comece aqui se:** é novo no projeto ou precisa entender a visão.

---

### Parte 2 — Architecture

Define **como** o sistema é estruturado tecnicamente.

| Documento | Conteúdo |
|-----------|----------|
| [00_README](./CogniLearnOS_Part2_Architecture/00_README.md) | Índice e ordem de leitura |
| [01_Architecture_Overview](./CogniLearnOS_Part2_Architecture/01_Architecture_Overview.md) | Visão geral da arquitetura |
| [02_Monorepo](./CogniLearnOS_Part2_Architecture/02_Monorepo.md) | Turborepo, 12 pacotes, CI |
| [03_Clean_Architecture](./CogniLearnOS_Part2_Architecture/03_Clean_Architecture.md) | Camadas domain/application/infrastructure |
| [04_DDD](./CogniLearnOS_Part2_Architecture/04_DDD.md) | Bounded contexts, agregados, eventos |
| [05_C4_Context](./CogniLearnOS_Part2_Architecture/05_C4_Context.md) | Diagrama C4 Nível 1 |
| [06_C4_Containers](./CogniLearnOS_Part2_Architecture/06_C4_Containers.md) | Diagrama C4 Nível 2 |
| [07_Dependency_Rules](./CogniLearnOS_Part2_Architecture/07_Dependency_Rules.md) | Regras de dependência entre pacotes |
| [08_ADRs](./CogniLearnOS_Part2_Architecture/08_ADRs.md) | 12 Architecture Decision Records |
| [09_Offline_First](./CogniLearnOS_Part2_Architecture/09_Offline_First.md) | Estratégia offline-first |
| [10_Implementation_Order](./CogniLearnOS_Part2_Architecture/10_Implementation_Order.md) | Ordem de implementação (7 fases) |

**Comece aqui se:** vai implementar ou revisar arquitetura.

---

### Parte 3 — Local AI

Motor de IA local: LLM, multi-agente e inferência offline.

| Documento | Conteúdo |
|-----------|----------|
| [00_README](./CogniLearnOS_Part3_Local_AI/00_README.md) | Índice, stack, agentes |
| [01_Local_AI_Strategy](./CogniLearnOS_Part3_Local_AI/01_Local_AI_Strategy.md) | Estratégia offline-first, single-model multi-agent |
| [02_LLM_Runtime](./CogniLearnOS_Part3_Local_AI/02_LLM_Runtime.md) | Integração llama.cpp, carregamento GGUF |
| [03_Model_Selection](./CogniLearnOS_Part3_Local_AI/03_Model_Selection.md) | Qwen3 4B, quantização Q4_K_M |
| [04_Context_Management](./CogniLearnOS_Part3_Local_AI/04_Context_Management.md) | Janela 32K, token budgets por agente |
| [05_Multi_Agent](./CogniLearnOS_Part3_Local_AI/05_Multi_Agent.md) | 7 agentes especializados |
| [06_Prompt_Engine](./CogniLearnOS_Part3_Local_AI/06_Prompt_Engine.md) | Templates de prompt por agente |
| [07_Inference_Pipeline](./CogniLearnOS_Part3_Local_AI/07_Inference_Pipeline.md) | Pipeline de inferência |
| [08_Performance](./CogniLearnOS_Part3_Local_AI/08_Performance.md) | TTFT, TPS, KV cache |
| [09_Security](./CogniLearnOS_Part3_Local_AI/09_Security.md) | Prompt injection, validação |
| [10_Future_Evolution](./CogniLearnOS_Part3_Local_AI/10_Future_Evolution.md) | LoRA, model routing |
| [11_Reflection_Engine](./CogniLearnOS_Part3_Local_AI/11_Reflection_Engine.md) | **Análise pós-sessão** |

**Comece aqui se:** trabalha com LLM, prompts ou agentes.

---

### Parte 4 — Memory Engine

Memória cognitiva inspirada no cérebro humano e Digital Twin.

| Documento | Conteúdo |
|-----------|----------|
| [00_README](./CogniLearnOS_Part4_Memory_Engine/00_README.md) | Índice e fluxos |
| [01_Memory_Overview](./CogniLearnOS_Part4_Memory_Engine/01_Memory_Overview.md) | Arquitetura de memória |
| [02_Episodic_Memory](./CogniLearnOS_Part4_Memory_Engine/02_Episodic_Memory.md) | Memória de sessões e eventos |
| [03_Semantic_Memory](./CogniLearnOS_Part4_Memory_Engine/03_Semantic_Memory.md) | Factos e conhecimentos |
| [04_Procedural_Memory](./CogniLearnOS_Part4_Memory_Engine/04_Procedural_Memory.md) | Hábitos e preferências |
| [05_Error_Memory](./CogniLearnOS_Part4_Memory_Engine/05_Error_Memory.md) | Erros recorrentes |
| [06_Digital_Twin](./CogniLearnOS_Part4_Memory_Engine/06_Digital_Twin.md) | **Modelo completo do aluno** |
| [07_Memory_Consolidation](./CogniLearnOS_Part4_Memory_Engine/07_Memory_Consolidation.md) | Pipeline de consolidação |
| [08_Review_Strategy](./CogniLearnOS_Part4_Memory_Engine/08_Review_Strategy.md) | SM-2, repetição espaçada |
| [09_Local_Storage_Model](./CogniLearnOS_Part4_Memory_Engine/09_Local_Storage_Model.md) | Schema SQLite de memória |
| [10_Memory_API](./CogniLearnOS_Part4_Memory_Engine/10_Memory_API.md) | Interfaces TypeScript |

**Comece aqui se:** trabalha com memória, Digital Twin ou revisões.

---

### Parte 5 — Learning Engine

Cérebro pedagógico: planeamento, grafo de conhecimento e adaptação.

| Documento | Conteúdo |
|-----------|----------|
| [00_README](./CogniLearnOS_Part5_Learning_Engine/00_README.md) | Índice e princípios |
| [01_Learning_Overview](./CogniLearnOS_Part5_Learning_Engine/01_Learning_Overview.md) | Visão geral do engine |
| [02_Lesson_Planner](./CogniLearnOS_Part5_Learning_Engine/02_Lesson_Planner.md) | Algoritmo de planeamento |
| [03_Knowledge_Graph](./CogniLearnOS_Part5_Learning_Engine/03_Knowledge_Graph.md) | Grafo, pré-requisitos, unlock |
| [04_Mastery_Score](./CogniLearnOS_Part5_Learning_Engine/04_Mastery_Score.md) | Fórmula 0–100 |
| [05_Adaptive_Difficulty](./CogniLearnOS_Part5_Learning_Engine/05_Adaptive_Difficulty.md) | Zona de desenvolvimento proximal |
| [06_Exercise_Generator](./CogniLearnOS_Part5_Learning_Engine/06_Exercise_Generator.md) | Tipos de exercício |
| [07_Gamification](./CogniLearnOS_Part5_Learning_Engine/07_Gamification.md) | Streaks, XP, badges (local) |
| [08_Goal_Management](./CogniLearnOS_Part5_Learning_Engine/08_Goal_Management.md) | Metas e priorização |
| [09_Session_Flow](./CogniLearnOS_Part5_Learning_Engine/09_Session_Flow.md) | Fluxo completo de sessão |
| [10_Learning_API](./CogniLearnOS_Part5_Learning_Engine/10_Learning_API.md) | Interfaces TypeScript |

**Comece aqui se:** trabalha com pedagogia, exercícios ou sessões.

---

### Parte 6 — Offline RAG

Retrieval-Augmented Generation 100% local para Knowledge Packs.

| Documento | Conteúdo |
|-----------|----------|
| [00_README](./CogniLearnOS_Part6_Offline_RAG/00_README.md) | Índice e pipeline |
| [01_RAG_Overview](./CogniLearnOS_Part6_Offline_RAG/01_RAG_Overview.md) | Arquitetura RAG |
| [02_Document_Ingestion](./CogniLearnOS_Part6_Offline_RAG/02_Document_Ingestion.md) | PDF, MD, TXT |
| [03_Chunking](./CogniLearnOS_Part6_Offline_RAG/03_Chunking.md) | Estratégias de chunking |
| [04_Embeddings](./CogniLearnOS_Part6_Offline_RAG/04_Embeddings.md) | bge-small-en-v1.5 |
| [05_Vector_Index](./CogniLearnOS_Part6_Offline_RAG/05_Vector_Index.md) | Índice vetorial |
| [06_Retrieval](./CogniLearnOS_Part6_Offline_RAG/06_Retrieval.md) | Top-k híbrido |
| [07_Ranking](./CogniLearnOS_Part6_Offline_RAG/07_Ranking.md) | BM25 + cosine |
| [08_Knowledge_Packs](./CogniLearnOS_Part6_Offline_RAG/08_Knowledge_Packs.md) | **manifest.json, English Pack** |
| [09_Context_Builder](./CogniLearnOS_Part6_Offline_RAG/09_Context_Builder.md) | Montagem de contexto |
| [10_RAG_API](./CogniLearnOS_Part6_Offline_RAG/10_RAG_API.md) | Interfaces TypeScript |

**Comece aqui se:** trabalha com conteúdo, ingestão ou Knowledge Packs.

---

### Parte 7 — Mobile UI

Interface mobile offline-first com React Native + Expo.

| Documento | Conteúdo |
|-----------|----------|
| [00_README](./CogniLearnOS_Part7_Mobile_UI/00_README.md) | Índice e stack |
| [01_Mobile_Architecture](./CogniLearnOS_Part7_Mobile_UI/01_Mobile_Architecture.md) | Camadas e módulos nativos |
| [02_Design_System](./CogniLearnOS_Part7_Mobile_UI/02_Design_System.md) | Cores, tipografia, tokens |
| [03_Navigation](./CogniLearnOS_Part7_Mobile_UI/03_Navigation.md) | React Navigation |
| [04_State_Management](./CogniLearnOS_Part7_Mobile_UI/04_State_Management.md) | Zustand + TanStack Query |
| [05_Screens](./CogniLearnOS_Part7_Mobile_UI/05_Screens.md) | 9 ecrãs com wireframes |
| [06_Component_Library](./CogniLearnOS_Part7_Mobile_UI/06_Component_Library.md) | Catálogo de componentes |
| [07_Accessibility](./CogniLearnOS_Part7_Mobile_UI/07_Accessibility.md) | WCAG 2.1 AA |
| [08_Animations](./CogniLearnOS_Part7_Mobile_UI/08_Animations.md) | Reanimated, reduced motion |
| [09_Offline_UX](./CogniLearnOS_Part7_Mobile_UI/09_Offline_UX.md) | Estados offline, download |
| [10_UI_API](./CogniLearnOS_Part7_Mobile_UI/10_UI_API.md) | Hooks e ViewModels |

**Comece aqui se:** trabalha com UI/UX ou frontend mobile.

---

### Parte 8 — Data Layer

Persistência local com SQLite, Drizzle ORM e encriptação.

| Documento | Conteúdo |
|-----------|----------|
| [00_README](./CogniLearnOS_Part8_Data_Layer/00_README.md) | Índice e 15 tabelas |
| [01_Data_Architecture](./CogniLearnOS_Part8_Data_Layer/01_Data_Architecture.md) | Arquitetura de dados |
| [02_SQLite_Schema](./CogniLearnOS_Part8_Data_Layer/02_SQLite_Schema.md) | **DDL completo** |
| [03_Drizzle_ORM](./CogniLearnOS_Part8_Data_Layer/03_Drizzle_ORM.md) | Schema TypeScript |
| [04_Repositories](./CogniLearnOS_Part8_Data_Layer/04_Repositories.md) | Padrão Repository |
| [05_Migrations](./CogniLearnOS_Part8_Data_Layer/05_Migrations.md) | Drizzle Kit |
| [06_Caching](./CogniLearnOS_Part8_Data_Layer/06_Caching.md) | LRU in-memory |
| [07_Backup](./CogniLearnOS_Part8_Data_Layer/07_Backup.md) | Export/restore |
| [08_Encryption](./CogniLearnOS_Part8_Data_Layer/08_Encryption.md) | SQLCipher, AES-GCM |
| [09_Data_Flow](./CogniLearnOS_Part8_Data_Layer/09_Data_Flow.md) | Diagramas de fluxo |
| [10_Data_API](./CogniLearnOS_Part8_Data_Layer/10_Data_API.md) | Ports e bootstrap |

**Comece aqui se:** trabalha com persistência, schema ou migrações.

---

### Parte 9 — Analytics Engine

Métricas e insights 100% locais, sem telemetria.

| Documento | Conteúdo |
|-----------|----------|
| [00_README](./CogniLearnOS_Part9_Analytics_Engine/00_README.md) | Índice e princípios |
| [01_Analytics_Overview](./CogniLearnOS_Part9_Analytics_Engine/01_Analytics_Overview.md) | Arquitetura analytics |
| [02_KPIs](./CogniLearnOS_Part9_Analytics_Engine/02_KPIs.md) | KPIs principais |
| [03_Dashboards](./CogniLearnOS_Part9_Analytics_Engine/03_Dashboards.md) | Vista do aprendiz |
| [04_Mastery_Tracking](./CogniLearnOS_Part9_Analytics_Engine/04_Mastery_Tracking.md) | Evolução de mastery |
| [05_Retention](./CogniLearnOS_Part9_Analytics_Engine/05_Retention.md) | Curvas de retenção |
| [06_Recommendations](./CogniLearnOS_Part9_Analytics_Engine/06_Recommendations.md) | Motor de recomendações |
| [07_Event_Model](./CogniLearnOS_Part9_Analytics_Engine/07_Event_Model.md) | 15+ tipos de evento |
| [08_Privacy](./CogniLearnOS_Part9_Analytics_Engine/08_Privacy.md) | Zero telemetria |
| [09_Reports](./CogniLearnOS_Part9_Analytics_Engine/09_Reports.md) | Relatórios PDF locais |
| [10_Analytics_API](./CogniLearnOS_Part9_Analytics_Engine/10_Analytics_API.md) | Interfaces TypeScript |

**Comece aqui se:** trabalha com métricas, dashboards ou relatórios.

---

### Parte 10 — Quality & Testing

Estratégia de testes, benchmarks e critérios de aceitação.

| Documento | Conteúdo |
|-----------|----------|
| [00_README](./CogniLearnOS_Part10_Quality_Testing/00_README.md) | Índice e pirâmide |
| [01_Test_Strategy](./CogniLearnOS_Part10_Quality_Testing/01_Test_Strategy.md) | Pirâmide 65/25/10% |
| [02_Unit_Tests](./CogniLearnOS_Part10_Quality_Testing/02_Unit_Tests.md) | Vitest por pacote |
| [03_Integration_Tests](./CogniLearnOS_Part10_Quality_Testing/03_Integration_Tests.md) | Memory+Learning, RAG |
| [04_E2E](./CogniLearnOS_Part10_Quality_Testing/04_E2E.md) | Maestro, fluxos offline |
| [05_Benchmarks](./CogniLearnOS_Part10_Quality_Testing/05_Benchmarks.md) | LLM, embedding, RAG |
| [06_Performance](./CogniLearnOS_Part10_Quality_Testing/06_Performance.md) | Targets NFR |
| [07_Security_Tests](./CogniLearnOS_Part10_Quality_Testing/07_Security_Tests.md) | Prompt injection, crypto |
| [08_CI_Quality_Gates](./CogniLearnOS_Part10_Quality_Testing/08_CI_Quality_Gates.md) | 9 gates, coverage |
| [09_Acceptance_Criteria](./CogniLearnOS_Part10_Quality_Testing/09_Acceptance_Criteria.md) | **49 AC → RF-001–010** |
| [10_Quality_API](./CogniLearnOS_Part10_Quality_Testing/10_Quality_API.md) | `@cognilearn/testing` |

**Comece aqui se:** trabalha com QA, CI ou validação de requisitos.

---

## Guia de Leitura por Papel

| Papel | Caminho recomendado |
|-------|---------------------|
| **Product Manager** | P1 → P5 (Session Flow) → P9 (KPIs) |
| **Software Architect** | P1 → P2 → P8 → P3 |
| **Backend Engineer** | P2 → P4 → P5 → P6 → P8 |
| **AI/ML Engineer** | P3 → P6 → P5 (Exercise Generator) |
| **Mobile Developer** | P2 → P7 → P8 → P10 (E2E) |
| **UX Designer** | P1 (Personas, Journey) → P7 |
| **QA Engineer** | P1 (RF) → P10 → P5 (Session Flow) |
| **Technical Writer** | P1 → todas as `*_API.md` |

---

## Conceitos-Chave

| Conceito | Definição | Documento principal |
|----------|-----------|---------------------|
| **Digital Twin** | Representação cognitiva do aluno | [P4/06](./CogniLearnOS_Part4_Memory_Engine/06_Digital_Twin.md) |
| **Knowledge Pack** | Pacote de conhecimento importável | [P6/08](./CogniLearnOS_Part6_Offline_RAG/08_Knowledge_Packs.md) |
| **Mastery Score** | Domínio de um conceito (0–100) | [P5/04](./CogniLearnOS_Part5_Learning_Engine/04_Mastery_Score.md) |
| **Memory Engine** | 7 tipos de memória cognitiva | [P4/01](./CogniLearnOS_Part4_Memory_Engine/01_Memory_Overview.md) |
| **Learning Engine** | Planeamento pedagógico adaptativo | [P5/01](./CogniLearnOS_Part5_Learning_Engine/01_Learning_Overview.md) |
| **Reflection Engine** | Análise pós-sessão | [P3/11](./CogniLearnOS_Part3_Local_AI/11_Reflection_Engine.md) |
| **Multi-Agent** | 7 agentes com um único LLM | [P3/05](./CogniLearnOS_Part3_Local_AI/05_Multi_Agent.md) |
| **Offline RAG** | Retrieval local para contexto | [P6/01](./CogniLearnOS_Part6_Offline_RAG/01_RAG_Overview.md) |

---

## Fluxo de Sessão de Aprendizado

```mermaid
sequenceDiagram
    participant U as Utilizador
    participant UI as Mobile UI
    participant LE as Learning Engine
    participant PA as Planner Agent
    participant TA as Teacher Agent
    participant EA as Examiner Agent
    participant RE as Reflection Engine
    participant ME as Memory Engine
    participant DT as Digital Twin

    U->>UI: Inicia sessão
    UI->>LE: requestSession()
    LE->>DT: getLearnerState()
    LE->>PA: planLesson(twin, goals, graph)
    PA-->>LE: LessonPlan
    LE->>TA: deliverWarmUp()
    TA-->>U: Exercício warm-up
    LE->>TA: deliverLesson()
    TA-->>U: Conteúdo + explicação
    LE->>EA: generateExercises()
    EA-->>U: Prática
    U->>EA: Respostas
    EA-->>LE: EvaluationResult
    LE->>RE: reflect(session)
    RE->>ME: consolidate(memories)
    ME->>DT: updateTwin()
    LE-->>UI: SessionSummary
    UI-->>U: Dashboard atualizado
```

---

## Estrutura do Monorepo

```
cognilearn-os/
├── apps/
│   └── mobile/                 # React Native + Expo
├── packages/
│   ├── learning-engine/        # Motor pedagógico
│   ├── memory-engine/          # Memória cognitiva
│   ├── rag-engine/             # RAG offline
│   ├── planner-engine/         # Planeamento de aulas
│   ├── teacher-engine/         # Agente professor
│   ├── examiner-engine/        # Agente avaliador
│   ├── reflection-engine/      # Análise pós-sessão
│   ├── analytics-engine/       # Métricas locais
│   ├── digital-twin/           # Modelo do aluno
│   ├── llm-runtime/            # llama.cpp bindings
│   ├── content-engine/         # Knowledge Packs
│   └── shared/                 # Tipos, utils, eventos
└── docs/                       # Esta documentação
```

---

## Requisitos Funcionais (Resumo)

| ID | Requisito | Parte principal |
|----|-----------|-----------------|
| RF-001 | Perfil do estudante | P8, P4 |
| RF-002 | Autenticação local | P8, P7 |
| RF-003 | LLM local | P3 |
| RF-004 | RAG offline | P6 |
| RF-005 | Planeamento de aulas | P5 |
| RF-006 | Geração de exercícios | P5, P3 |
| RF-007 | Rastreamento de conhecimento | P5, P4 |
| RF-008 | Digital Twin | P4 |
| RF-009 | Analytics | P9 |
| RF-010 | Import de Knowledge Pack | P6 |

Detalhes completos: [05_Functional_Requirements](./CogniLearnOS_Part1_Foundation/05_Functional_Requirements.md)  
Critérios de aceitação: [09_Acceptance_Criteria](./CogniLearnOS_Part10_Quality_Testing/09_Acceptance_Criteria.md)

---

## Roadmap de Implementação

| Fase | Nome | Entregáveis principais |
|------|------|------------------------|
| **F1** | Foundation | Monorepo, CI, schema SQLite |
| **F2** | AI Runtime | llama.cpp, Qwen3 4B, prompts |
| **F3** | Memory | Digital Twin, SM-2, consolidação |
| **F4** | RAG | Ingestão, embeddings, English Pack |
| **F5** | Learning | Planner, grafo, exercícios, sessão |
| **F6** | Premium UI | Design system, 9 ecrãs, offline UX |
| **F7** | Marketplace | SDK, sync opcional, novos packs |

Detalhes: [10_Roadmap](./CogniLearnOS_Part1_Foundation/10_Roadmap.md) | [10_Implementation_Order](./CogniLearnOS_Part2_Architecture/10_Implementation_Order.md)

---

## Princípios Inegociáveis

1. **Offline First** — funciona sem internet após setup
2. **Privacy First** — dados nunca saem do dispositivo por defeito
3. **Explainability** — decisões pedagógicas são explicáveis
4. **Clean Architecture** — domínio independente de frameworks
5. **Domain Driven Design** — bounded contexts claros
6. **SOLID** — código testável e extensível
7. **Modularidade** — engines substituíveis
8. **IA Substituível** — trocar modelo sem alterar negócio
9. **Evolução Contínua** — preparado para desktop, web, marketplace

---

## Estatísticas da Documentação

| Métrica | Valor |
|---------|-------|
| Partes | 10 |
| Documentos | 111 |
| Linhas totais | ~25.000+ |
| ADRs | 12 |
| Requisitos funcionais | 10 (RF-001–010) |
| Critérios de aceitação | 49 |
| Personas | 5 |
| Agentes IA | 7 |
| Tipos de memória | 7 |
| Tabelas SQLite | 15 |

---

## Contribuir

Ao adicionar ou alterar documentação:

1. Manter consistência com os **princípios** (P1/04)
2. Atualizar **referências cruzadas** entre partes
3. Incluir **critérios de aceitação** quando aplicável
4. Usar **diagramas Mermaid** para fluxos complexos
5. Documentar **interfaces TypeScript** nos ficheiros `*_API.md`
6. Respeitar a visão **offline-first** e **privacy-first**

---

*Última atualização: Junho 2025 — CogniLearn OS v0.1 (documentação MVP)*
