# Roadmap — CogniLearn OS

> Plano de evolução do produto em 7 fases, desde a fundação até ao ecossistema de Knowledge Packs.

---

## Visão do Roadmap

```mermaid
timeline
    title Roadmap CogniLearn OS
    section Fase 1
        Foundation : Perfil, Auth, Analytics base
                   : Documentação, CI/CD
    section Fase 2
        AI Runtime : LLM local Qwen3 4B
                   : Multi-Agent orchestrator
    section Fase 3
        Memory : Digital Twin
               : 7 tipos de memória
               : Reflection Engine
    section Fase 4
        RAG : Offline RAG pipeline
            : Knowledge Pack import
            : English Pack v1
    section Fase 5
        Learning Engine : Lesson Planner
                        : Exercise Generator
                        : Mastery Score
                        : Adaptive Learning
    section Fase 6
        Premium UI : Dashboard polido
                   : Desktop + Web
                   : Sync opcional
    section Fase 7
        Marketplace : Pack SDK
                    : Marketplace
                    : Comunidade criadores
```

---

## Resumo das Fases

| Fase | Nome | Duração est. | Entregável principal | RF/NFR |
|------|------|-------------|---------------------|--------|
| **1** | Foundation | 4–6 semanas | Perfil, auth, analytics base, CI | RF-001, RF-002, RF-009 |
| **2** | AI Runtime | 6–8 semanas | LLM local funcional, multi-agent | RF-003, NFR-AI-* |
| **3** | Memory | 6–8 semanas | Digital Twin, Memory Engine | RF-008, NFR-MEM-* |
| **4** | RAG | 6–8 semanas | RAG offline, pack import | RF-004, RF-010 |
| **5** | Learning Engine | 6–8 semanas | Aprendizado adaptativo completo | RF-005–RF-007 |
| **6** | Premium UI | 8–10 semanas | UI polida, desktop, sync | NFR-UX-*, NFR-A11Y-* |
| **7** | Marketplace | 10–12 semanas | SDK, marketplace, ecossistema | Novos RF |

**MVP = Fases 1–5** (~6 meses)  
**Release 1.0 = Fases 1–6** (~8 meses)  
**Ecossistema = Fase 7** (~10 meses)

---

## Fase 1 — Foundation

### Objectivo

Estabelecer a base de dados, autenticação, perfil de utilizador e infraestrutura de analytics — sem IA ainda.

### Entregáveis

| Entregável | Descrição | RF/NFR |
|------------|-----------|--------|
| Schema SQLite | Tabelas base via Drizzle ORM | NFR-DATA-* |
| Perfil de estudante | CRUD de perfil com metas | RF-001 |
| Auth local | PIN + biometria | RF-002 |
| Analytics base | Event model + persistência | RF-009 (parcial) |
| CI/CD pipeline | Build, test, lint automatizados | NFR-OPS-* |
| Documentação | Part 1 + Part 2 baseline | — |

### Diagrama de Dependências

```mermaid
graph TD
    F1A[SQLite + Drizzle] --> F1B[Perfil RF-001]
    F1A --> F1C[Auth RF-002]
    F1B --> F1D[Analytics Events RF-009]
    F1C --> F1B
    F1E[CI/CD] --> F1A
```

### Critérios de Conclusão

- [ ] Perfil criável e persistido
- [ ] Auth funcional (PIN + biometria)
- [ ] Analytics events gravados em SQLite
- [ ] CI verde com testes unitários
- [ ] Migrations up/down testadas

### Riscos

| Risco | Mitigação |
|-------|-----------|
| Schema instável | Review de schema antes de merge |
| Auth em múltiplas plataformas | Abstracção de biometria |

---

## Fase 2 — AI Runtime

### Objectivo

Integrar o LLM local (Qwen3 4B via llama.cpp) e o orquestrador multi-agente.

### Entregáveis

| Entregável | Descrição | RF/NFR |
|------------|-----------|--------|
| LLM Runtime | llama.cpp integrado, modelo carregável | RF-003 |
| Inference Pipeline | Queue, temperature, max tokens | NFR-AI-001 |
| Prompt Engine | Templates para cada agente | Part 3 |
| Multi-Agent Orchestrator | Coordenação Teacher/Planner/Examiner/etc. | Part 3 |
| Embeddings Runtime | bge-small-en-v1.5 local | Preparação Fase 4 |
| Performance Benchmarks | Latência P50/P95/P99 | NFR-AI-* |

### Diagrama

```mermaid
graph LR
    F2A[llama.cpp] --> F2B[Qwen3 4B GGUF]
    F2B --> F2C[Inference Pipeline]
    F2C --> F2D[Prompt Engine]
    F2D --> F2E[Multi-Agent Orchestrator]
    F2F[bge-small-en-v1.5] --> F2G[Embeddings Service]
    F2E --> F2H[Agent: Teacher]
    F2E --> F2I[Agent: Planner]
    F2E --> F2J[Agent: Examiner]
    F2E --> F2K[Agent: Reflection]
    F2E --> F2L[Agent: Memory]
    F2E --> F2M[Agent: Motivation]
    F2E --> F2N[Agent: Analytics]
```

### Critérios de Conclusão

- [ ] Inferência local sem rede (AC-SEC-001)
- [ ] Latência P95 < 10s para 256 tokens
- [ ] 7 agentes invocáveis via orchestrator
- [ ] Benchmarks documentados
- [ ] Zero OOM em hardware mínimo (4GB RAM)

### Riscos

| Risco | Mitigação |
|-------|-----------|
| Latência inaceitável | Quantização Q4_K_M; batch size 1 |
| llama.cpp instável em mobile | Testes em dispositivos reais |
| Modelo demasiado grande | Download opcional vs embarcado |

---

## Fase 3 — Memory

### Objectivo

Implementar a Memory Engine com Digital Twin e os 7 tipos de memória cognitiva.

### Entregáveis

| Entregável | Descrição | RF/NFR |
|------------|-----------|--------|
| Digital Twin | Modelo computacional do utilizador | RF-008 |
| Episodic Memory | Registo de sessões | NFR-MEM-002 |
| Semantic Memory | Conceitos aprendidos | NFR-MEM-002 |
| Procedural Memory | Padrões de aprendizado | NFR-MEM-002 |
| Error Memory | Padrões de erro | NFR-MEM-002 |
| Goal Memory | Metas e progresso | NFR-MEM-002 |
| Preference Memory | Preferências inferidas | NFR-MEM-002 |
| Review Memory | Schedule spaced repetition | NFR-MEM-002 |
| Reflection Engine | Pós-sessão synthesis | RF-008 |
| Consolidation | Merge e decay de memórias | Part 4 |

### Diagrama

```mermaid
graph TB
  Session[Sessão completada] --> Reflection
  Reflection --> Episodic[Memória Episódica]
  Reflection --> Error[Memória de Erros]
  Reflection --> Semantic[Memória Semântica]
  Episodic --> Twin[Digital Twin]
  Error --> Twin
  Semantic --> Twin
  Procedural[Memória Procedural] --> Twin
  Goals[Memória de Metas] --> Twin
  Prefs[Memória de Preferências] --> Twin
  Reviews[Memória de Revisões] --> Twin
  Twin --> Planner[Planner Agent]
  Twin --> Teacher[Teacher Agent]
  Twin --> Examiner[Examiner Agent]
```

### Critérios de Conclusão

- [ ] Twin criado com perfil (AC-RF008-01)
- [ ] Twin actualizado após cada sessão (AC-RF008-02)
- [ ] 7 tipos de memória persistidos
- [ ] Erros sessão N referenciados em N+1 (AC-RF008-03)
- [ ] Export/eliminação de Twin funcional

---

## Fase 4 — RAG

### Objectivo

Pipeline completo de RAG offline e importação de Knowledge Packs.

### Entregáveis

| Entregável | Descrição | RF/NFR |
|------------|-----------|--------|
| Document Ingestion | Parser de lições do pack | RF-010 |
| Chunking | Divisão semântica | Part 6 |
| Vector Index | Índice vectorial local | RF-004 |
| Retrieval | Top-K com similaridade coseno | RF-004 |
| Context Builder | Montagem de prompt com contexto | RF-004 |
| Knowledge Pack Schema | manifest.json v1.0 | NFR-COMPAT-002 |
| Pack Import | Validação + indexação de .ckp | RF-010 |
| English Pack v1 | Pack inaugural A1–B1 | RF-010 |

### Diagrama

```mermaid
flowchart LR
    CKP[.ckp file] --> Validate[Validação schema]
    Validate --> Extract[Extrair conteúdo]
    Extract --> Chunk[Chunking]
    Chunk --> Embed[Embeddings bge]
    Embed --> Index[Vector Index]
    Extract --> KG[Knowledge Graph]
    
    Query[Query do Agent] --> EmbedQ[Embed query]
    EmbedQ --> Search[Top-K search]
    Search --> Context[Context Builder]
    Context --> LLM[LLM + contexto]
```

### Critérios de Conclusão

- [ ] English pack pré-instalado e funcional
- [ ] Import de .ckp externo offline
- [ ] Retrieval top-5 relevante
- [ ] Indexação < 2 min para pack MVP
- [ ] RAG 100% offline

---

## Fase 5 — Learning Engine

### Objectivo

Motor de aprendizado adaptativo completo: planeamento, exercícios, mastery.

### Entregáveis

| Entregável | Descrição | RF/NFR |
|------------|-----------|--------|
| Lesson Planner | Planner Agent + pré-requisitos | RF-005 |
| Exercise Generator | 3 tipos de exercício | RF-006 |
| Adaptive Difficulty | Calibração por mastery | RF-006 |
| Mastery Score | Algoritmo 0–100 com decay | RF-007 |
| Knowledge Graph traversal | Pré-requisitos e dependências | RF-007 |
| Session Flow | Ciclo lição → exercício → reflection | Part 5 |
| Dashboard completo | Todas as métricas RF-009 | RF-009 |

### Diagrama

```mermaid
stateDiagram-v2
    [*] --> Plan: Planner Agent
    Plan --> Learn: Teacher + RAG
    Learn --> Practice: Examiner
    Practice --> Evaluate: LLM avalia
    Evaluate --> Practice: Mais exercícios
    Evaluate --> Reflect: Sessão completa
    Reflect --> UpdateMastery: Mastery Score
    UpdateMastery --> UpdateTwin: Memory Engine
    UpdateTwin --> [*]: Dashboard
```

### Critérios de Conclusão (MVP Release)

- [ ] Ciclo completo funcional offline
- [ ] Mastery calculado e visualizado
- [ ] Plano adapta após 3 sessões
- [ ] 3 tipos de exercício operacionais
- [ ] Todos os AC RF-001 a RF-010 passam
- [ ] Beta test com NPS ≥ 20

---

## Fase 6 — Premium UI

### Objectivo

Experiência de utilizador polida, novas plataformas e sync opcional.

### Entregáveis

| Entregável | Descrição | Prioridade |
|------------|-----------|------------|
| Design System v2 | Componentes polidos, animações | P1 |
| Dashboard avançado | Gráficos, filtros, trends | P1 |
| Acessibilidade | WCAG AA, screen readers | P1 |
| Desktop App | Electron ou Tauri | P1 |
| Web App | PWA offline-capable | P2 |
| Sync opcional | Backup/restore cloud (opt-in) | P2 |
| Onboarding v2 | Tutoriais interactivos | P1 |
| Tema escuro | Dark mode | P2 |
| Notificações locais | Lembretes de estudo (opt-in) | P2 |

### Sync Opcional (Detalhe)

```mermaid
flowchart LR
    Device[Dispositivo Local] -->|opt-in| Encrypt[Encriptar dados]
    Encrypt -->|HTTPS| Cloud[Cloud Storage]
    Cloud -->|restore| Decrypt[Desencriptar]
    Decrypt --> Device

    style Cloud fill:#fff3e0,stroke:#ef6c00
```

**Princípios do sync:**
- Opt-in explícito (P-02)
- Dados encriptados end-to-end
- Local é sempre source of truth
- Sync nunca bloqueia funcionalidade

### Critérios de Conclusão

- [ ] WCAG AA em ecrãs principais
- [ ] Desktop funcional (Windows, macOS, Linux)
- [ ] Sync opt-in testado
- [ ] NPS ≥ 30

---

## Fase 7 — Marketplace

### Objectivo

Ecossistema aberto de Knowledge Packs com SDK para criadores.

### Entregáveis

| Entregável | Descrição | Prioridade |
|------------|-----------|------------|
| Knowledge Pack SDK | Ferramentas de authoring | P1 |
| Pack Validator | CLI de validação de .ckp | P0 |
| Marketplace UI | Browse, download, rating | P1 |
| Pack Signing | Assinatura digital de packs | P1 |
| Creator Dashboard | Métricas de adopção (opt-in) | P2 |
| Revenue Share | Modelo de monetização | P2 |
| Pack categories | Organização por domínio | P1 |
| Community packs | Packs de contribuidores | P2 |

### Diagrama do Ecossistema

```mermaid
graph TB
    Creator[Criador de Conteúdo] --> SDK[Knowledge Pack SDK]
    SDK --> Pack[.ckp pack]
    Pack --> Validate[Validator CLI]
    Validate --> Market[Marketplace]
    Market --> User[Estudante]
    User --> Import[Import local]
    Import --> CLOS[CogniLearn OS]
    
    subgraph Futuro["Monetização Futura"]
        Market --> Payment[Pagamento]
        Payment --> Creator
    end
```

### Critérios de Conclusão

- [ ] SDK documentado com exemplo funcional
- [ ] ≥ 3 packs de terceiros validados
- [ ] Marketplace browseable offline (cache)
- [ ] Pack signing verificado na importação

---

## Mapa de Dependências Entre Fases

```mermaid
graph TD
    F1[Fase 1: Foundation] --> F2[Fase 2: AI Runtime]
    F1 --> F3[Fase 3: Memory]
    F2 --> F4[Fase 4: RAG]
    F2 --> F5[Fase 5: Learning Engine]
    F3 --> F5
    F4 --> F5
    F5 --> MVP[MVP Release]
    MVP --> F6[Fase 6: Premium UI]
    F6 --> F7[Fase 7: Marketplace]
    F4 --> F7
```

---

## Evolução de RF por Fase

| RF | F1 | F2 | F3 | F4 | F5 | F6 | F7 |
|----|----|----|----|----|----|----|-----|
| RF-001 Perfil | ✅ | | | | | enhance | |
| RF-002 Auth | ✅ | | | | | | |
| RF-003 LLM | | ✅ | | | | | alt models |
| RF-004 RAG | | | | ✅ | | | |
| RF-005 Planner | | | | | ✅ | | |
| RF-006 Exercises | | | | | ✅ | | |
| RF-007 Mastery | | | | | ✅ | | |
| RF-008 Twin | | | ✅ | | | | |
| RF-009 Analytics | base | | | | ✅ | premium | |
| RF-010 Pack Import | | | | ✅ | | | marketplace |

---

## Novos Requisitos Futuros (Pós-MVP)

| RF | Descrição | Fase |
|----|-----------|------|
| RF-011 | Sync cloud opt-in | 6 |
| RF-012 | Multi-perfil | 6 |
| RF-013 | Desktop/Web platform | 6 |
| RF-014 | TTS/STT local | 6+ |
| RF-015 | Knowledge Pack SDK | 7 |
| RF-016 | Marketplace browse/install | 7 |
| RF-017 | Pack signing/verification | 7 |
| RF-018 | Modelos LLM alternativos | 6+ |
| RF-019 | Gamificação avançada | 6+ |
| RF-020 | Export PDF relatórios | 6 |

---

## Métricas de Sucesso por Fase

| Fase | Métrica chave | Target |
|------|---------------|--------|
| 1 | CI verde, perfil funcional | 100% |
| 2 | Inferência local P95 < 10s | ✅ |
| 3 | Twin actualizado pós-sessão | 100% |
| 4 | RAG retrieval relevante | top-5 precision ≥ 80% |
| 5 | MVP beta NPS | ≥ 20 |
| 6 | Release 1.0 NPS | ≥ 30 |
| 7 | Packs de terceiros | ≥ 3 |

---

## Princípios do Roadmap

1. **Cada fase entrega valor independente** — não há fase "preparatória" sem entregável utilizável
2. **MVP é Fases 1–5** — release ao mercado após Learning Engine
3. **Não antecipar fases** — Marketplace só após UI polida e schema estável
4. **Feedback loop** — beta test ao fim de cada fase, não só no MVP
5. **Documentação sincronizada** — cada fase actualiza docs correspondentes (Part 1–10)

---

## Referências

- MVP: [09_MVP.md](./09_MVP.md)
- Requisitos funcionais: [05_Functional_Requirements.md](./05_Functional_Requirements.md)
- Arquitectura: [Part 2 — Implementation Order](../CogniLearnOS_Part2_Architecture/10_Implementation_Order.md)
- Visão: [01_Vision.md](./01_Vision.md)
