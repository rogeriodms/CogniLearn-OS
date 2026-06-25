# M14 — Roadmap de Produto

> **Documento:** `01_Roadmap.md`  
> **Alinhamento:** [Part 1 — 10_Roadmap.md](../../CogniLearnOS_Part1_Foundation/10_Roadmap.md)

---

## 1. Objetivo

Plano de evolução do CogniLearn OS em **7 fases de produto**, desde a fundação até ao ecossistema Marketplace — com entregáveis, critérios de conclusão, riscos e rastreabilidade RF/NFR por fase.

---

## 2. Visão do Roadmap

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

## 3. Resumo das Fases

| Fase | Nome | Duração est. | Entregável principal | RF/NFR |
|------|------|-------------|---------------------|--------|
| **1** | Foundation | 4–6 sem | Perfil, auth, analytics base, CI | RF-001, RF-002, RF-009 |
| **2** | AI Runtime | 6–8 sem | LLM local, multi-agent | RF-003, NFR-AI-* |
| **3** | Memory | 6–8 sem | Digital Twin, Memory Engine | RF-008, NFR-MEM-* |
| **4** | RAG | 6–8 sem | RAG offline, pack import | RF-004, RF-010 |
| **5** | Learning Engine | 6–8 sem | Aprendizado adaptativo completo | RF-005–RF-007 |
| **6** | Premium UI | 8–10 sem | UI polida, desktop, sync | NFR-UX-*, RF-011 |
| **7** | Marketplace | 10–12 sem | SDK, marketplace, ecossistema | RF-015–RF-017 |

**MVP = Fases 1–5** (~6 meses)  
**Release 1.0 = Fases 1–6** (~8 meses)  
**Ecossistema = Fase 7** (~10 meses)

---

## 4. Fase 1 — Foundation

### Objectivo

Base de dados, autenticação, perfil e analytics — **sem IA**.

| Entregável | Módulo Fase 2 | RF/NFR |
|------------|---------------|--------|
| Schema SQLite | M02 | NFR-DATA-* |
| Perfil estudante | M01, M09 | RF-001 |
| Auth PIN + biometria | M02, M09 | RF-002 |
| Analytics base | analytics core | RF-009 parcial |
| CI/CD | M12 | NFR-OPS-* |

### Critérios de Conclusão

- [ ] Perfil criável e persistido (AC-RF001-*)
- [ ] Auth funcional multi-plataforma
- [ ] Events analytics em SQLite
- [ ] CI verde; migrations testadas

---

## 5. Fase 2 — AI Runtime

### Objectivo

LLM local (Qwen3 4B) + orquestrador multi-agente.

| Entregável | Módulo Fase 2 |
|------------|---------------|
| llama.cpp integrado | M07 |
| Inference pipeline | M07 |
| 7 agentes | M08 |
| Embeddings bge-small | M07 |

### Critérios de Conclusão

- [ ] Inferência 100% offline (AC-SEC-001)
- [ ] Latência P95 < 10s / 256 tokens
- [ ] Zero OOM em 4 GB RAM
- [ ] Benchmarks documentados (M11)

---

## 6. Fase 3 — Memory

### Objectivo

Digital Twin + 7 tipos de memória + Reflection Engine.

| Entregável | Módulo Fase 2 |
|------------|---------------|
| Digital Twin | M03 |
| Memory Engine | M04 |
| Export/eliminação twin | M13 |

### Critérios de Conclusão

- [ ] Twin actualizado pós-sessão (AC-RF008-02)
- [ ] 7 tipos memória persistidos
- [ ] Erros sessão N em N+1 (AC-RF008-03)

---

## 7. Fase 4 — RAG

### Objectivo

Pipeline RAG offline + import .ckp + English Pack v1.

| Entregável | Módulo Fase 2 |
|------------|---------------|
| Chunking + retrieval | M06 |
| Vector index | M06 |
| Pack import | M10 |
| English Pack A1–B1 | M10 |

### Critérios de Conclusão

- [ ] English pack pré-instalado funcional
- [ ] Import .ckp externo offline
- [ ] Top-5 retrieval precision ≥ 80%
- [ ] Indexação < 2 min pack MVP

---

## 8. Fase 5 — Learning Engine → MVP Release

### Objectivo

Motor adaptativo completo: plano, exercícios, mastery, dashboard.

| Entregável | Módulo Fase 2 |
|------------|---------------|
| Lesson Planner | M05, M08 |
| Exercise Generator | M05, M08 |
| Mastery Score | M05 |
| Session flow | M05, M09 |
| Dashboard RF-009 | M09 |

### Critérios de Conclusão (MVP)

- [ ] Ciclo completo offline
- [ ] Mastery visualizado; plano adapta após 3 sessões
- [ ] Todos AC RF-001 a RF-010 passam
- [ ] Beta NPS ≥ 20

---

## 9. Fase 6 — Premium UI

### Objectivo

UX polida, desktop/web, sync opt-in.

| Entregável | Prioridade | RF |
|------------|------------|-----|
| Design System v2 | P1 | — |
| Dashboard avançado | P1 | RF-009 |
| WCAG AA | P1 | NFR-A11Y-* |
| Desktop (Tauri/Electron) | P1 | RF-013 |
| Sync cloud opt-in | P2 | RF-011 |
| Encriptação default backup | P2 | M13 v1.2 |

### Sync Opcional

```mermaid
flowchart LR
    Device[Dispositivo Local] -->|opt-in| Encrypt[Encriptar E2E]
    Encrypt -->|HTTPS| Cloud[Cloud Storage]
    Cloud -->|restore| Decrypt[Desencriptar]
    Decrypt --> Device
```

**Princípios:** opt-in explícito · local = source of truth · sync nunca bloqueia core

---

## 10. Fase 7 — Marketplace

Ver [03_Marketplace.md](./03_Marketplace.md).

| Entregável | Prioridade |
|------------|------------|
| Pack SDK | P1 |
| Validator CLI | P0 |
| Marketplace UI | P1 |
| Pack signing | P1 |
| Revenue share | P2 |

---

## 11. Mapa de Dependências

```mermaid
graph TD
    F1[Fase 1: Foundation] --> F2[Fase 2: AI Runtime]
    F1 --> F3[Fase 3: Memory]
    F2 --> F4[Fase 4: RAG]
    F2 --> F5[Fase 5: Learning]
    F3 --> F5
    F4 --> F5
    F5 --> MVP[MVP Release]
    MVP --> F6[Fase 6: Premium UI]
    F6 --> F7[Fase 7: Marketplace]
    F4 --> F7
```

---

## 12. Evolução RF por Fase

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

## 13. Requisitos Futuros (Pós-MVP)

| RF | Descrição | Fase |
|----|-----------|------|
| RF-011 | Sync cloud opt-in | 6 |
| RF-012 | Multi-perfil | 6 |
| RF-013 | Desktop/Web | 6 |
| RF-014 | TTS/STT local | 6+ |
| RF-015 | Knowledge Pack SDK | 7 |
| RF-016 | Marketplace browse/install | 7 |
| RF-017 | Pack signing/verification | 7 |
| RF-018 | Modelos LLM alternativos | 6+ |
| RF-019 | Gamificação avançada | 6+ |
| RF-020 | Export PDF relatórios | 6 |

---

## 14. Segurança no Roadmap

| Fase | Capacidade M13 |
|------|----------------|
| MVP (F1–5) | Backup plain, export JSON, zero telemetria |
| v1.1 (pós-MVP) | Field encryption, backup password |
| Fase 6 | SQLCipher opt-in, sync E2E |
| Fase 7 | Pack signing, creator opt-in analytics |

---

## 15. Métricas por Fase

| Fase | Métrica chave | Target |
|------|---------------|--------|
| 1 | CI verde, perfil funcional | 100% |
| 2 | Inferência P95 < 10s | ✅ |
| 3 | Twin pós-sessão | 100% |
| 4 | RAG top-5 precision | ≥ 80% |
| 5 | MVP beta NPS | ≥ 20 |
| 6 | Release 1.0 NPS | ≥ 30 |
| 7 | Packs terceiros | ≥ 3 |

---

## 16. Princípios do Roadmap

1. **Cada fase entrega valor independente**
2. **MVP = Fases 1–5** — release após Learning Engine
3. **Não antecipar fases** — Marketplace após UI estável
4. **Feedback loop** — beta ao fim de cada fase
5. **Docs sincronizadas** — Part 1 + Fase 2 M*

---

## 17. Critérios de Aceite

| ID | Critério |
|----|----------|
| AC-M14-01-01 | 7 fases documentadas com critérios conclusão |
| AC-M14-01-02 | Dependency graph sem ciclos |
| AC-M14-01-03 | RF-001–RF-010 100% atribuídos a fases MVP |
| AC-M14-01-04 | Novos RF-011+ mapeados a Fase 6–7 |

---

## 18. Referências

- [Part 1 — 10_Roadmap.md](../../CogniLearnOS_Part1_Foundation/10_Roadmap.md)
- [M14 — 02_MVP.md](./02_MVP.md)
- [Part 2 — Implementation Order](../../CogniLearnOS_Part2_Architecture/10_Implementation_Order.md)

---

## 19. Detalhe Fase por Fase — Entregáveis Expandidos

### Fase 1 — Foundation (semanas 1–6)

| Semana | Entregável | Demo |
|--------|------------|------|
| 1–2 | Monorepo + CI | `pnpm turbo build` |
| 3–4 | SQLite + perfil | CRUD learner |
| 5 | Auth PIN | Lock screen |
| 6 | Analytics events | Dashboard v0 |

### Fase 2 — AI Runtime (semanas 7–14)

| Semana | Entregável | Demo |
|--------|------------|------|
| 7–9 | llama.cpp bindings | "Hello" offline |
| 10–11 | Model download UI | GGUF local |
| 12–14 | EmbeddingPort | Vector 384-dim |

### Fase 3 — Memory (semanas 7–14 paralelo)

| Semana | Entregável | Demo |
|--------|------------|------|
| 7–9 | Episodic memory | Record attempt |
| 10–12 | Digital Twin v1 | Snapshot pós-sessão |
| 13–14 | Error memory | Retry conceito errado |

### Fase 4 — RAG (semanas 15–22)

| Semana | Entregável | Demo |
|--------|------------|------|
| 15–17 | Chunking + index | English docs |
| 18–20 | Hybrid retrieval | Top-5 chunks |
| 21–22 | Pack import | .ckp install |

### Fase 5 — Learning (semanas 23–30)

| Semana | Entregável | Demo |
|--------|------------|------|
| 23–25 | Lesson planner | Plano adaptativo |
| 26–28 | Exercise generator | 3 tipos exercício |
| 29–30 | Mastery + gamification | Dashboard mastery |

### Fase 6 — Premium UI (semanas 31–40)

| Semana | Entregável | Demo |
|--------|------------|------|
| 31–34 | UI polish M09 | Design tokens |
| 35–37 | Desktop POC | Electron shell |
| 38–40 | Sync opt-in design | Spec only |

### Fase 7 — Marketplace (semanas 41–52)

| Semana | Entregável | Demo |
|--------|------------|------|
| 41–44 | Pack SDK | Validator CLI |
| 45–48 | Marketplace UI | Browse + buy |
| 49–52 | Creator onboarding | 3 packs live |

---

## 20. Go/No-Go entre Fases

| Transição | Critério Go | No-Go acção |
|-----------|-------------|-------------|
| F1 → F2 | M1 milestone | Fix data layer |
| F2 → F5 | M2 inferência | Optimise llama.cpp |
| F4 → F5 | English pack indexed | Content sprint |
| F5 → MVP | Gate 1–4 | Extend beta |
| MVP → F6 | NPS ≥ 20 | UX research |
| F6 → F7 | Release 1.0 stable | Delay marketplace |

---

## 21. Alocação de Equipa Sugerida

| Fase | Backend | Mobile | AI | Content | QA |
|------|---------|--------|-----|---------|-----|
| 1–2 | 2 | 1 | 1 | 0 | 0.5 |
| 3–4 | 2 | 0.5 | 1 | 1 | 0.5 |
| 5 | 2 | 1 | 1 | 1 | 1 |
| 6 | 1 | 2 | 0.5 | 0 | 1 |
| 7 | 1 | 1 | 0.5 | 2 | 1 |

*Valores em FTE; equipa mínima 3–4 pessoas multi-disciplinares.*

---

## 22. Histórico de Revisões Roadmap

| Data | Versão | Alteração |
|------|--------|-----------|
| 2025-01 | 1.0 | Roadmap inicial Part 1 |
| 2025-06 | 2.0 | Fase 2 M14 alinhamento engenharia |
| 2026-06 | 2.1 | Detalhe semanal + go/no-go |

