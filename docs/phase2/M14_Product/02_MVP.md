# M14 — MVP (Produto Mínimo Viável)

> **Documento:** `02_MVP.md`  
> **Alinhamento:** [Part 1 — 09_MVP.md](../../CogniLearnOS_Part1_Foundation/09_MVP.md)

---

## 1. Definição de MVP

O MVP do CogniLearn OS é uma **aplicação mobile** que demonstra o ciclo completo de aprendizado adaptativo com IA local, memória cognitiva e analytics — usando o **English Knowledge Pack** como conteúdo inaugural.

### Declaração de MVP

> *"Um tutor de inglês pessoal que funciona offline, lembra-se dos meus erros, adapta lições ao meu nível e mostra progresso real — tudo no meu telemóvel, sem enviar dados para a internet."*

**Roadmap:** MVP = Fases 1–5 ([01_Roadmap.md](./01_Roadmap.md)) · Release alvo ~6 meses

---

## 2. Objectivos do MVP

| # | Objectivo | Métrica | AC-M14 |
|---|-----------|---------|--------|
| O1 | Validar IA local como tutor | NPS ≥ 30 (50 beta) | AC-M14-02-01 |
| O2 | Ciclo sessão → memória → adaptação | 70% completam 5+ sessões | AC-M14-02-02 |
| O3 | Offline-first | 100% core em airplane mode | AC-M14-02-03 |
| O4 | Mastery Score credível | Correlaciona auto-avaliação | AC-M14-02-04 |
| O5 | Knowledge Pack como unidade | English pack funcional | AC-M14-02-05 |

---

## 3. Stack Técnica MVP

```mermaid
graph TB
    subgraph Frontend
        UI[React Native / Expo]
        DS[Design System M09]
    end
    subgraph BackendLocal
        API[Local API Layer]
        Agents[M08 Multi-Agent]
    end
    subgraph AI
        LLM[Qwen3 4B GGUF Q4_K_M]
        EMB[bge-small-en-v1.5]
    end
    subgraph Engines
        LE[M05 Learning]
        ME[M04 Memory]
        RAG[M06 RAG]
        AE[Analytics]
    end
    subgraph Data
        SQL[(SQLite MVP plain)]
        EKP[English Pack M10]
    end
    UI --> API --> Agents
    Agents --> LE & ME & RAG
    Agents --> LLM
    LE --> SQL
    ME --> SQL
    EKP --> RAG
```

| Camada | Tecnologia | Notas MVP |
|--------|------------|-----------|
| LLM | Qwen3 4B Instruct | ~2.5 GB Q4_K_M |
| Runtime | llama.cpp | CPU; GPU opcional |
| Embeddings | bge-small-en-v1.5 | 384 dims, ~130 MB |
| DB | SQLite 3.40+ WAL | **Sem SQLCipher no MVP** |
| ORM | Drizzle | Migrations M02 |
| Pack | English A1–B1 | ~120 MB bundle |
| Plataforma | Android + iOS | API 29+ / iOS 15+ |

**Nota segurança:** Encriptação at-rest inicia v1.1 (M13). MVP: backup plain + export JSON + zero telemetria.

---

## 4. Escopo IN — RF-001 a RF-010

| RF | Funcionalidade | Escopo MVP | Módulo | P |
|----|----------------|------------|--------|---|
| RF-001 | Perfil | 1 perfil, metas básicas | M01, M09 | P0 |
| RF-002 | Auth | PIN + biometria | M02, M09 | P0 |
| RF-003 | LLM local | Qwen3 4B, queue | M07, M08 | P0 |
| RF-004 | RAG offline | Top-K + context | M06 | P0 |
| RF-005 | Lesson plan | 1 plano/sessão | M05, M08 | P0 |
| RF-006 | Exercises | MCQ, fill-blank, short | M05, M08 | P0 |
| RF-007 | Mastery | 0–100, grafo, decay | M05 | P0 |
| RF-008 | Digital Twin | 7 memórias + reflection | M03, M04 | P0 |
| RF-009 | Analytics | Dashboard 6+ KPIs | M09 | P0 |
| RF-010 | Pack import | .ckp + English bundled | M10 | P0 |

---

## 5. Agentes Multi-Agent (MVP)

| Agente | MVP | Módulo |
|--------|-----|--------|
| Teacher | ✅ | M08 |
| Planner | ✅ | M08 |
| Examiner | ✅ | M08 |
| Reflection | ✅ | M08 |
| Memory | ✅ | M08 |
| Motivation | ✅ | M08 |
| Analytics | ✅ | M08 |

---

## 6. English Knowledge Pack (MVP)

| Atributo | Valor |
|----------|-------|
| Níveis | A1, A2, B1 (B2 parcial) |
| Conceitos grafo | ~300 |
| Lições | ~40 |
| Exercícios base | ~150 |
| Tamanho | ~120 MB |
| Tópicos | Greetings, grammar, vocabulary, conversation |

Spec detalhada: [M10 Knowledge Packs](../M10_Knowledge_Packs/00_README.md)

---

## 7. Escopo OUT

| Feature | Razão | Fase futura |
|---------|-------|-------------|
| Multi-perfil | UX complexity | Fase 6 |
| Sync cloud | Offline-first default | Fase 6 (RF-011) |
| Desktop / Web | Mobile-first | Fase 6 |
| Marketplace | Ecossistema imaturo | Fase 7 |
| SDK criadores | Schema instável | Fase 7 |
| Packs não-English | Foco inaugural | Pós-MVP |
| Gamificação avançada | Mastery core | P2 |
| TTS/STT | Tamanho + complexidade | P2 |
| OAuth / SSO | Auth local suficiente | P3 |
| Export PDF | JSON export MVP | v1.1 (M13) |
| SQLCipher | Performance MVP | v1.1–v1.2 (M13) |
| LLM alternativos | Um modelo MVP | P2 |

---

## 8. Definition of Done — 4 Gates

### Gate 1 — Funcionalidade

- [ ] RF-001 a RF-010 implementados
- [ ] Todos AC associados passam CI
- [ ] 7 agentes operacionais
- [ ] English pack funcional
- [ ] Ciclo: onboarding → sessão → reflection → dashboard

### Gate 2 — Qualidade

- [ ] Crash-free ≥ 99%
- [ ] Zero inferência externa (AC-SEC-001)
- [ ] E2E airplane mode
- [ ] NFR AI/PERF dentro limites
- [ ] Cobertura ≥ 70% módulos core (M11)

### Gate 3 — Experiência

- [ ] Onboarding ≤ 5 ecrãs, < 10 min até 1ª lição
- [ ] Dashboard < 2s render
- [ ] Loading states > 500ms
- [ ] Beta ≥ 20 users, NPS ≥ 20

### Gate 4 — Operacional

- [ ] Build reproduzível CI/CD (M12)
- [ ] Migrations up/down testadas
- [ ] Docs Part 1–10 + Fase 2 MVP modules
- [ ] APK/IPA < 500 MB

---

## 9. Timeline MVP (Fases 1–5)

```mermaid
gantt
    title MVP Timeline
    dateFormat YYYY-MM
    section Foundation
        RF-001 Perfil           :2026-06, 2w
        RF-002 Auth             :2026-06, 2w
        RF-009 Analytics base   :2026-07, 3w
    section AI Runtime
        RF-003 LLM              :2026-07, 4w
        Multi-Agent             :2026-08, 3w
    section Memory
        RF-008 Twin              :2026-08, 4w
        Memory Engine           :2026-09, 3w
    section RAG
        RF-004 RAG              :2026-09, 4w
        RF-010 Pack             :2026-10, 2w
    section Learning
        RF-005 Plan             :2026-10, 3w
        RF-006 Exercises        :2026-10, 3w
        RF-007 Mastery          :2026-11, 3w
    section Polish
        E2E Beta                :2026-11, 4w
        Release MVP             :2026-12, 2w
```

---

## 10. Arquitectura MVP (Contexto)

```mermaid
C4Context
    title CogniLearn OS MVP
    Person(user, "Estudante", "Aprende inglês offline")
    System(clos, "CogniLearn OS", "Tutor IA local")
    System_Ext(file, "Ficheiro .ckp", "Pack externo")
    Rel(user, clos, "Estuda, pratica, progresso")
    Rel(user, file, "Importa pack")
    Rel(file, clos, "Import local")
```

---

## 11. Segurança no MVP

| Capacidade | MVP | Documento |
|------------|-----|-----------|
| Encriptação DB | ❌ Plaintext | M13-01 |
| Backup | ✅ ZIP plain | M13-02 |
| Export JSON | ✅ Parcial | M13-03 |
| Zero telemetria | ✅ | M13-04 |
| Auth local | ✅ | RF-002 |

---

## 12. Riscos MVP

| Risco | Prob. | Impacto | Mitigação |
|-------|-------|---------|-----------|
| Latência LLM | Média | Alto | Benchmark; Q4_K_M |
| Qualidade pedagógica | Média | Alto | Multi-agent; curadoria pack |
| Bundle > 500 MB | Alta | Médio | Download opcional modelo |
| Integração multi-agent | Média | Alto | Testes M08 |
| Adoption pós-beta | Média | Alto | Personas Ana/Carla |

---

## 13. Métricas Pós-Lançamento (30 dias)

| Métrica | Target | Acção se abaixo |
|---------|--------|-----------------|
| Instalações | 500+ | Marketing targeted |
| D1 retention | ≥ 50% | Onboarding |
| D7 retention | ≥ 40% | 1ª sessão |
| Sessões/sem | ≥ 3 | Notificações opt-in |
| NPS | ≥ 30 | Entrevistas detratores |
| Crash rate | < 1% | Hotfix |
| Mastery growth | ≥ 3 pts/sem | Algoritmo M05 |

---

## 14. Dependências Externas

| Dependência | Risco | Alternativa |
|-------------|-------|-------------|
| llama.cpp | Baixo | Fork interno |
| Qwen3 weights | Baixo | Modelo 3–4B alt |
| bge-small | Baixo | MiniLM |
| Drizzle | Baixo | — |
| App Store | Médio | APK sideload beta |

**Nenhuma API paga ou cloud obrigatório.**

---

## 15. Critérios de Aceite

| ID | Critério |
|----|----------|
| AC-M14-02-01 | Gate 1–4 checklist rastreável a RF |
| AC-M14-02-02 | Escopo OUT não implementado no MVP branch |
| AC-M14-02-03 | E2E offline cobre RF-003–RF-010 |
| AC-M14-02-04 | English pack métricas ≥ spec M10 |
| AC-M14-02-05 | Security: backup + export + no egress |

---

## 16. Referências

- [Part 1 — 09_MVP.md](../../CogniLearnOS_Part1_Foundation/09_MVP.md)
- [M14 — 01_Roadmap.md](./01_Roadmap.md)
- [Part 10 — Acceptance Criteria](../../CogniLearnOS_Part10_Quality_Testing/09_Acceptance_Criteria.md)
- [M13 Segurança](../M13_Seguranca/00_README.md)

---

## 17. User Stories MVP (priorizadas)

| ID | Como... | Quero... | Para... | RF |
|----|---------|----------|---------|-----|
| US-01 | estudante | criar perfil em 3 passos | começar rápido | RF-001 |
| US-02 | estudante | proteger app com PIN | privacidade | RF-002 |
| US-03 | estudante | estudar offline no metro | aprender sem net | RF-003 |
| US-04 | estudante | receber explicações do tutor | compreender gramática | RF-003,004 |
| US-05 | estudante | fazer exercícios adaptados | praticar pontos fracos | RF-005,006 |
| US-06 | estudante | ver progresso por conceito | saber onde melhorar | RF-007,009 |
| US-07 | estudante | retomar sessão interrompida | não perder progresso | RF-005 |
| US-08 | estudante | importar pack inglês | ter curriculum | RF-010 |
| US-09 | estudante | exportar meus dados | portabilidade | M13 |
| US-10 | estudante | backup local | não perder histórico | M13 |

---

## 18. Definition of Done — MVP Feature

- [ ] Código mergeado em `main`
- [ ] Unit tests com AC tag
- [ ] Integration test se toca DB/engines
- [ ] Wireframe M09 implementado
- [ ] Dark mode funcional
- [ ] Offline testado (airplane mode)
- [ ] accessibilityLabel em interactivos
- [ ] Sem regressão benchmarks críticos
- [ ] Documentação M15 AC actualizada

---

## 19. MVP Demo Script (15 min)

1. **Onboarding** (2 min): perfil "Ana", PIN, skip model download demo
2. **Dashboard** (1 min): mastery overview, próxima lição
3. **Sessão** (8 min): explicação tutor → 3 exercícios → feedback
4. **Resumo** (2 min): reflection, twin update
5. **Analytics** (1 min): gráfico 7 dias
6. **Settings** (1 min): export JSON + backup

**Modo demo:** `EXPO_PUBLIC_DEMO_MODE=true` usa MockLlmPort.

---

## 20. Pós-MVP — Backlog Priorizado

| Prioridade | Feature | Fase |
|------------|---------|------|
| P1 | SQLCipher opt-in | v1.1 |
| P1 | TTS pronúncia | v1.2 |
| P2 | Desktop app | F6 |
| P2 | Sync opt-in | F6 |
| P3 | AWS pack | F7 |
| P3 | Marketplace | F7 |

---

## 21. Assunções MVP

1. Utilizador tem ≥ 4 GB RAM livre para modelo
2. Utilizador aceita download inicial ~2.4 GB (WiFi)
3. Um learner por instalação
4. Conteúdo English A1–A2 suficiente para 40h estudo
5. Dispositivo iOS 15+ ou Android API 26+

---

## 22. Não-Metas Explícitas

- Não substituir professor humano em contexto formal
- Não certificar proficiência CEFR oficialmente
- Não garantir fluência em X meses
- Não competir em gamificação social com Duolingo

---

## 23. Matriz de Riscos MVP

| Risco | Prob. | Impacto | Mitigação | Owner |
|-------|-------|---------|-----------|-------|
| LLM muito lento | Alta | Alto | MockLlm + quantização | AI |
| Pack incompleto | Média | Alto | M10 120 conceitos | Content |
| Crash onboarding | Média | Crítico | E2E Maestro P0 | QA |
| Store rejection | Baixa | Crítico | Review notes M12 | PM |
| Scope creep | Alta | Médio | Gate checklist | PM |

---

## 24. Equipa Mínima MVP

| Papel | FTE | Responsabilidade |
|-------|-----|------------------|
| Tech Lead | 1 | Arquitectura, reviews |
| Full-stack RN | 1 | Mobile + SDK |
| Backend/AI | 1 | Engines + llama.cpp |
| Content author | 0.5 | English pack |
| QA | 0.5 | E2E + benchmarks |

**Total:** ~4 FTE por 6 meses.

---

## 25. Checklist Final MVP (Gate 4)

- [ ] RF-001 a RF-010 verdes (AC suite)
- [ ] English pack 1.0.0 instalado
- [ ] Modelo Qwen3 downloadável
- [ ] 5 E2E flows Maestro P0 pass
- [ ] Benchmarks dentro thresholds M11
- [ ] Privacy labels submetidos
- [ ] Backup + export testados offline
- [ ] CHANGELOG v0.1.0-mvp publicado
- [ ] Demo script 15 min ensaiado
- [ ] Rollback plan documentado M12


