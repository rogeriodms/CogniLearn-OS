# MVP — CogniLearn OS

> Definição do Produto Mínimo Viável: escopo, stack técnica, critérios de lançamento e exclusões.

---

## Definição de MVP

O MVP do CogniLearn OS é uma **aplicação mobile** que demonstra o ciclo completo de aprendizado adaptativo com IA local, memória cognitiva e analytics — usando o **English Knowledge Pack** como conteúdo inaugural.

### Declaração de MVP

> *"Um tutor de inglês pessoal que funciona offline, lembra-se dos meus erros, adapta lições ao meu nível e mostra progresso real — tudo no meu telemóvel, sem enviar dados para a internet."*

---

## Objectivos do MVP

| # | Objectivo | Métrica de Sucesso |
|---|-----------|-------------------|
| O1 | Validar IA local como tutor viável | NPS ≥ 30 com 50 beta testers |
| O2 | Demonstrar ciclo sessão → memória → adaptação | 70% dos testers completam 5+ sessões |
| O3 | Provar modelo offline-first | 100% funcionalidades core em airplane mode |
| O4 | Estabelecer baseline de Mastery Score | Score correlaciona com auto-avaliação |
| O5 | Validar Knowledge Pack como unidade de conteúdo | English pack importável e funcional |

---

## Stack Técnica do MVP

```mermaid
graph TB
    subgraph Frontend["Frontend Mobile"]
        UI[React Native / Expo]
        DS[Design System]
        Nav[Navigation]
    end

    subgraph Backend["Backend Local"]
        API[Local API Layer]
        Agents[Multi-Agent Orchestrator]
    end

    subgraph AI["AI Runtime"]
        LLM[Qwen3 4B Instruct GGUF]
        LCPP[llama.cpp]
        EMB[bge-small-en-v1.5]
    end

    subgraph Engines["Engines"]
        LE[Learning Engine]
        ME[Memory Engine]
        RE[Reflection Engine]
        RAG[Offline RAG]
        AE[Analytics Engine]
    end

    subgraph Data["Data Layer"]
        SQL[(SQLite)]
        DRZ[Drizzle ORM]
        KG[Knowledge Graph]
        VS[Vector Store]
    end

    subgraph Content["Content"]
        EKP[English Knowledge Pack]
    end

    UI --> API
    API --> Agents
    Agents --> LE
    Agents --> ME
    Agents --> RE
    LE --> RAG
    RAG --> EMB
    Agents --> LLM
    LLM --> LCPP
    LE --> KG
    RAG --> VS
    ME --> SQL
    AE --> SQL
    DRZ --> SQL
    EKP --> KG
    EKP --> VS
```

### Componentes Detalhados

| Camada | Tecnologia | Versão | Notas |
|--------|------------|--------|-------|
| **LLM** | Qwen3 4B Instruct | GGUF Q4_K_M | ~2.5 GB quantizado |
| **Runtime** | llama.cpp | Latest stable | CPU inference, GPU opcional |
| **Embeddings** | bge-small-en-v1.5 | ONNX/GGUF | ~130 MB, 384 dims |
| **Base de dados** | SQLite | 3.40+ | WAL mode, SQLCipher |
| **ORM** | Drizzle ORM | Latest | Migrations versionadas |
| **Knowledge Pack** | English (A1–B2) | v1.0 | Pré-instalado no bundle |
| **Plataforma** | Android + iOS | API 29+ / iOS 15+ | Mobile-first |

---

## Escopo do MVP — IN

### Funcionalidades (RF-001 a RF-010)

| RF | Funcionalidade | Escopo MVP | Prioridade |
|----|----------------|------------|------------|
| RF-001 | Perfil de estudante | 1 perfil, metas básicas | P0 |
| RF-002 | Auth local | PIN + biometria | P0 |
| RF-003 | LLM local | Qwen3 4B, queue de inferência | P0 |
| RF-004 | RAG offline | Retrieval + context builder | P0 |
| RF-005 | Planeamento de lições | Planner Agent, 1 plano/sessão | P0 |
| RF-006 | Geração de exercícios | MCQ, fill-blank, resposta curta | P0 |
| RF-007 | Knowledge tracking | Mastery 0–100, grafo, decay | P0 |
| RF-008 | Digital Twin | 7 tipos de memória, reflection | P0 |
| RF-009 | Analytics local | Dashboard com 6+ métricas | P0 |
| RF-010 | Import Knowledge Pack | .ckp import + English pré-instalado | P0 |

### Agentes Multi-Agent (MVP)

| Agente | MVP | Papel |
|--------|-----|-------|
| Teacher | ✅ | Explica lições via RAG + LLM |
| Planner | ✅ | Gera plano de sessão |
| Examiner | ✅ | Gera e avalia exercícios |
| Reflection | ✅ | Resumo pós-sessão |
| Memory | ✅ | Consolida memórias no Twin |
| Motivation | ✅ | Mensagens encorajadoras contextuais |
| Analytics | ✅ | Calcula KPIs para dashboard |

### English Knowledge Pack (MVP)

| Atributo | Valor |
|----------|-------|
| Níveis | A1, A2, B1 (B2 parcial) |
| Conceitos no grafo | ~300 |
| Lições | ~40 |
| Exercícios base | ~150 |
| Tamanho | ~120 MB (com embeddings pré-computados) |
| Tópicos | Greetings, grammar basics, vocabulary, conversation |

---

## Escopo do MVP — OUT

| Feature | Razão da exclusão | Fase futura |
|---------|-------------------|-------------|
| Multi-perfil | Complexidade UX | P2 |
| Sync cloud | Viola offline-first como default | Fase 6+ |
| Desktop / Web | Mobile-first no MVP | Fase 6 |
| Marketplace de packs | Requer ecossistema | Fase 7 |
| SDK para criadores | Requer schema estável | Fase 7 |
| Packs não-English | Foco no pack inaugural | Pós-MVP |
| Gamificação avançada | Mastery é a métrica core | P2 |
| Social / multiplayer | Fora do escopo individual | P3 |
| Áudio TTS/STT | Complexidade + tamanho | P2 |
| OAuth / SSO | Auth local suficiente | P3 |
| Export PDF de relatórios | JSON export suficiente | P1 |
| Modelos LLM alternativos | Um modelo no MVP | P2 |

---

## Critérios de Lançamento (Definition of Done)

### Gate 1 — Funcionalidade

- [ ] Todos os RF-001 a RF-010 implementados
- [ ] Todos os AC associados passam em CI
- [ ] 7 agentes operacionais
- [ ] English Knowledge Pack funcional
- [ ] Ciclo completo: onboarding → sessão → reflection → dashboard

### Gate 2 — Qualidade

- [ ] Crash-free rate ≥ 99%
- [ ] Zero chamadas de inferência externa (security test)
- [ ] E2E offline passa (airplane mode)
- [ ] Performance dentro dos NFR (AI-001, PERF-001)
- [ ] Cobertura de testes ≥ 70% em módulos core

### Gate 3 — Experiência

- [ ] Onboarding ≤ 5 ecrãs, < 10 min até primeira lição
- [ ] Dashboard renderiza < 2s
- [ ] Loading states para operações > 500ms
- [ ] Zero stack traces visíveis ao utilizador
- [ ] Beta test com ≥ 20 utilizadores, NPS ≥ 20

### Gate 4 — Operacional

- [ ] Build reproduzível (CI/CD)
- [ ] Migrations testadas (up + down)
- [ ] Documentação Part 1–10 actualizada
- [ ] APK/IPA < 500 MB

---

## Arquitectura MVP Simplificada

```mermaid
C4Context
    title CogniLearn OS MVP - Contexto

    Person(user, "Estudante", "Aprende inglês offline")
    System(clos, "CogniLearn OS", "Tutor IA local")
    System_Ext(file, "Ficheiro .ckp", "Knowledge Pack externo")

    Rel(user, clos, "Estuda, pratica, consulta progresso")
    Rel(user, file, "Importa pack")
    Rel(file, clos, "Importação local")
```

---

## Timeline MVP Estimada

```mermaid
gantt
    title MVP Timeline (Fases 1-5)
    dateFormat YYYY-MM
    section Foundation
        RF-001 Perfil           :2026-06, 2w
        RF-002 Auth             :2026-06, 2w
        RF-009 Analytics base   :2026-07, 3w
    section AI Runtime
        RF-003 LLM local        :2026-07, 4w
        Multi-Agent base        :2026-08, 3w
    section Memory
        RF-008 Digital Twin     :2026-08, 4w
        Memory Engine           :2026-09, 3w
    section RAG
        RF-004 RAG offline      :2026-09, 4w
        RF-010 Pack import      :2026-10, 2w
    section Learning
        RF-005 Lesson plan      :2026-10, 3w
        RF-006 Exercises        :2026-10, 3w
        RF-007 Mastery          :2026-11, 3w
    section Polish
        E2E + Beta              :2026-11, 4w
        Release MVP             :2026-12, 2w
```

---

## Riscos do MVP

| Risco | Prob. | Impacto | Mitigação |
|-------|-------|---------|-----------|
| Latência LLM inaceitável em hardware alvo | Média | Alto | Benchmark contínuo; quantização agressiva |
| Qualidade pedagógica insuficiente | Média | Alto | Multi-agent; curadoria do English pack |
| Tamanho do bundle > 500 MB | Alta | Médio | Download opcional de modelo |
| Complexidade de integração multi-agent | Média | Alto | Orquestrador simples; testes de integração |
| Adoption baixa pós-beta | Média | Alto | Foco em Ana/Carla personas; onboarding polido |

---

## Métricas Pós-Lançamento (Primeiros 30 Dias)

| Métrica | Target | Acção se abaixo |
|---------|--------|-----------------|
| Instalações | 500+ | Marketing targeted |
| D1 retention | ≥ 50% | Melhorar onboarding |
| D7 retention | ≥ 40% | Melhorar primeira sessão |
| Sessões/utilizador | ≥ 3/semana | Notificações locais (opt-in) |
| NPS | ≥ 30 | Entrevistas com detratores |
| Crash rate | < 1% | Hotfix prioritário |
| Mastery growth | ≥ 3 pts/sem | Revisar algoritmo |

---

## Dependências Externas

| Dependência | Tipo | Risco | Alternativa |
|-------------|------|-------|-------------|
| llama.cpp | Open source | Baixo | Fork interno |
| Qwen3 4B weights | Open weights | Baixo | Modelo alternativo 3-4B |
| bge-small-en-v1.5 | Open source | Baixo | MiniLM alternativo |
| Drizzle ORM | Open source | Baixo | Prisma (mais pesado) |
| App Store / Play Store | Distribuição | Médio | APK sideload para beta |

**Nota:** Nenhuma dependência de API paga ou serviço cloud obrigatório.

---

## Referências

- Requisitos funcionais: [05_Functional_Requirements.md](./05_Functional_Requirements.md)
- Requisitos não funcionais: [06_Non_Functional_Requirements.md](./06_Non_Functional_Requirements.md)
- Roadmap completo: [10_Roadmap.md](./10_Roadmap.md)
- Arquitectura: [Part 2 — Architecture](../CogniLearnOS_Part2_Architecture/00_README.md)
- Critérios de aceitação: [Part 10](../CogniLearnOS_Part10_Quality_Testing/09_Acceptance_Criteria.md)
