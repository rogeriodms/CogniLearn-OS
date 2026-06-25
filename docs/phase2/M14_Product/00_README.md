# M14 — Product

> **Módulo:** Estratégia de produto (transversal)  
> **Fase 2 · Engenharia implementável**  
> **Dependências:** Part 1 Foundation, M10 Knowledge Packs, M13 Segurança  
> **Consumidores:** M15 Cursor Guide, stakeholders, roadmap planning

---

## 1. Objetivo e Escopo

Consolidar a **estratégia de produto** do CogniLearn OS na Fase 2: roadmap de 7 fases, definição MVP implementável, ecossistema Marketplace (Fase 7) e modelo de monetização evolutivo — alinhado com [Part 1 — 10_Roadmap.md](../../CogniLearnOS_Part1_Foundation/10_Roadmap.md) e [09_MVP.md](../../CogniLearnOS_Part1_Foundation/09_MVP.md).

### Princípio de Produto

> **Framework primeiro, app de inglês como prova de conceito.** O MVP valida o ciclo pedagógico offline; o Marketplace valida o modelo de plataforma.

---

## 2. Documentos do Módulo

| # | Documento | Conteúdo | Público |
|---|-----------|----------|---------|
| 00 | README (este) | Índice, visão, métricas | Todos |
| 01 | [Roadmap](./01_Roadmap.md) | 7 fases, dependências, RF por fase | PM + Eng |
| 02 | [MVP](./02_MVP.md) | Escopo IN/OUT, gates, timeline | PM + QA |
| 03 | [Marketplace](./03_Marketplace.md) | SDK, .ckp, signing, Fase 7 | PM + Content |
| 04 | [Monetization](./04_Monetization.md) | Modelos, pricing, revenue share | PM + Business |

---

## 3. Visão de Produto (Resumo)

```mermaid
timeline
    title Evolução CogniLearn OS
    section v1.0 MVP
        Fases 1-5 : Tutor inglês offline
                  : English Pack A1-B1
    section v1.x
        Fase 6 : Premium UI + Desktop
               : Sync opt-in
    section v2.0
        Fase 7 : Marketplace
               : Multi-domínio (AWS, Node, AI)
```

| Marco | Fases | Duração est. | Entregável |
|-------|-------|-------------|------------|
| **MVP** | 1–5 | ~6 meses | App mobile tutor inglês |
| **Release 1.0** | 1–6 | ~8 meses | UI polida + desktop |
| **Ecossistema** | 7 | ~10 meses | Marketplace + SDK |

---

## 4. Relação Fase 1 ↔ Fase 2

| Fase 1 | Fase 2 M14 | Evolução |
|--------|------------|----------|
| `10_Roadmap.md` | `01_Roadmap.md` | Critérios AC-M14, métricas por sprint |
| `09_MVP.md` | `02_MVP.md` | Gates numerados, rastreio RF→módulo |
| `02_Product_Vision.md` | `03_Marketplace.md` | Spec implementável Fase 7 |
| — (implícito gratuito) | `04_Monetization.md` | Modelos detalhados pós-MVP |

---

## 5. Personas e MVP

| Persona | Necessidade MVP | Feature chave |
|---------|-----------------|---------------|
| **Ana** (estudante) | Aprender inglês offline | Sessão adaptativa + dashboard |
| **Carla** (profissional) | Progresso mensurável | Mastery Score + analytics local |
| **Rui** (early adopter) | Privacidade | Zero telemetria (M13) |

Detalhe: [Part 1 — 07_Personas.md](../../CogniLearnOS_Part1_Foundation/07_Personas.md)

---

## 6. Mapa RF → Módulos Fase 2

| RF | Descrição | Módulo principal | Fase roadmap |
|----|-----------|------------------|--------------|
| RF-001 | Perfil | M01, M09 | 1 |
| RF-002 | Auth local | M02, M09 | 1 |
| RF-003 | LLM local | M07, M08 | 2 |
| RF-004 | RAG offline | M06 | 4 |
| RF-005 | Lesson plan | M05, M08 | 5 |
| RF-006 | Exercises | M05, M08 | 5 |
| RF-007 | Mastery | M05 | 5 |
| RF-008 | Digital Twin | M03, M04 | 3 |
| RF-009 | Analytics | M09, analytics core | 1→5 |
| RF-010 | Pack import | M10 | 4 |
| RF-011+ | Sync, marketplace | M13, M14 | 6–7 |

---

## 7. Métricas de Sucesso

| Marco | Métrica | Target |
|-------|---------|--------|
| MVP beta | NPS | ≥ 20 |
| MVP launch | NPS | ≥ 30 |
| MVP | D7 retention | ≥ 40% |
| Release 1.0 | NPS | ≥ 30 |
| Fase 7 | Packs terceiros | ≥ 3 validados |
| Marketplace | GMV ano 1 | TBD (ver Monetization) |

---

## 8. Exclusões Explícitas do MVP

Consolidado de Part 1 — ver [02_MVP.md](./02_MVP.md):

- Marketplace e SDK criadores
- Sync cloud default
- Desktop/Web
- Multi-perfil
- OAuth/SSO
- TTS/STT
- Modelos LLM alternativos

---

## 9. Dependências de Negócio

| Dependência | Impacto | Mitigação |
|-------------|---------|-----------|
| App Store review | Distribuição | Guidelines privacy (M13) |
| Licença Qwen3 | Legal | Open weights, atribuição |
| Stripe (pós-MVP) | Pagamentos | Fora do MVP; Fase 7+ |
| Creators ecosystem | Marketplace | SDK + validator antes de launch |

---

## 10. Critérios de Aceite do Módulo

| ID | Critério | Verificação |
|----|----------|-------------|
| AC-M14-00-01 | Roadmap 7 fases alinhado com Part 1 | Doc diff review |
| AC-M14-00-02 | MVP IN/OUT sem contradições com M05–M10 | Cross-ref audit |
| AC-M14-00-03 | Cada RF-001–RF-010 mapeado a módulo + fase | Traceability matrix |
| AC-M14-00-04 | Monetização não assume features MVP | PM sign-off |
| AC-M14-00-05 | Marketplace depende Fase 6 concluída | Dependency graph |

---

## 11. Ordem de Leitura

```mermaid
graph LR
    R[01 Roadmap] --> M[02 MVP]
    M --> MK[03 Marketplace]
    MK --> MO[04 Monetization]
    M13[M13 Segurança] --> M
    M10[M10 Knowledge Packs] --> MK
```

---

## 12. Referências

- [Part 1 — 10_Roadmap.md](../../CogniLearnOS_Part1_Foundation/10_Roadmap.md)
- [Part 1 — 09_MVP.md](../../CogniLearnOS_Part1_Foundation/09_MVP.md)
- [Part 1 — 02_Product_Vision.md](../../CogniLearnOS_Part1_Foundation/02_Product_Vision.md)
- [M10 Knowledge Packs](../M10_Knowledge_Packs/00_README.md)
- [M13 Segurança](../M13_Seguranca/00_README.md)

---

## 13. Competitive Landscape

| Produto | Offline IA | Knowledge Packs | Privacidade | Preço |
|---------|------------|-----------------|-------------|-------|
| Duolingo | Parcial | Fixo | Cloud | Freemium |
| ChatGPT | Não | Não | Cloud | Subscription |
| Anki | Sim | Addons | Local | Free/paid decks |
| **CogniLearn OS** | **Sim** | **Modular** | **Local-first** | **Free MVP** |

**Diferenciador:** único com tutor LLM local + packs modulares + digital twin pedagógico.

---

## 14. Jobs-to-be-Done (MVP)

| Job | Solução CogniLearn | Métrica |
|-----|-------------------|---------|
| "Aprender inglês no metro sem net" | Sessão offline completa | Session offline rate 100% |
| "Não quero que os meus dados saiam do telemóvel" | Zero telemetria | SEC-001 pass |
| "Saber onde tenho dificuldades" | Mastery dashboard | DAU dashboard views |
| "Retomar onde parei" | Session resume | Resume success rate > 95% |

---

## 15. Release Train (Product)

| Cadência | Conteúdo | Owner |
|----------|----------|-------|
| Sprint 2 semanas | Features engenharia | Eng |
| Release mensal | App store + OTA | DevOps |
| Pack minor | Conteúdo English | Content |
| Comunicação | Release notes PT/EN | PM |

---

## 16. Beta Programme (pré-MVP)

| Fase | Utilizadores | Objectivo |
|------|--------------|-----------|
| Alpha interno | 5–10 | Smoke test flows |
| Closed beta | 50 | NPS + crash data opt-in |
| Open beta | 500 | Retention D7 |
| GA | Público | Launch |

Critério beta → GA: NPS ≥ 20, crash-free ≥ 98%, AC suite verde.

---

## 17. Documentação para Stakeholders

| Audiência | Documento | Formato |
|-----------|-----------|---------|
| Investidores | M14 01_Roadmap + 04_Monetization | PDF 10 slides |
| Beta testers | Quick start + FAQ privacidade | Notion/MD |
| App Store | Privacy + screenshots | M09 wireframes |
| Criadores (F7) | Marketplace SDK guide | M14 03 |

---

## 18. Riscos de Produto

| Risco | Probabilidade | Impacto | Mitigação |
|-------|---------------|---------|-----------|
| LLM lento em Android low-end | Alta | Alto | Modo limitado; Q4 quant |
| Conteúdo English insuficiente | Média | Alto | M10 120 conceitos MVP |
| App Store rejeita IA local | Baixa | Crítico | Review notes claros |
| Competição Duolingo | Alta | Médio | Privacidade + offline |
| Marketplace sem criadores | Média | Médio | First-party packs |

---

## 19. Glossário de Produto

| Termo | Definição |
|-------|-----------|
| **Knowledge Pack** | Unidade de curriculum offline (.ckp) |
| **Digital Twin** | Modelo computacional do aprendiz |
| **Mastery** | Score 0–100 por conceito |
| **Sessão** | Unidade de estudo 10–30 min |
| **Modo limitado** | App sem modelo LLM (exercícios pré-definidos) |

---

## 20. Contactos e Ownership

| Área | Owner | Canal |
|------|-------|-------|
| Roadmap | PM | #product |
| MVP scope | PM + Tech Lead | #engineering |
| Marketplace | PM (F7) | #marketplace |
| Privacidade | Security + PM | privacy@cognilearn.app |

---

## 21. OKRs Produto — Ano 1

| Objective | Key Result | Target |
|-----------|------------|--------|
| Validar MVP offline | D7 retention | ≥ 40% |
| Provar privacidade | Zero egress incidents | 0 |
| Conteúdo suficiente | Sessões completas/user | ≥ 10 |
| Qualidade tutor | NPS sessão | ≥ 4/5 |
| Preparar ecossistema | Packs spec validados | 5 domínios M10 |

---

## 22. Comunicação de Lançamento MVP

| Canal | Mensagem chave | Timing |
|-------|----------------|--------|
| Product Hunt | "Learn English with local AI" | Launch day |
| Reddit r/languagelearning | Demo vídeo offline | Launch week |
| Blog técnico | Architecture deep-dive | Launch + 1 week |
| Newsletter | Beta → GA invite | T-7 days |

---

## 23. Feedback Loop Pós-Lançamento

```mermaid
flowchart LR
    A[In-app feedback opt-in] --> B[SQLite local]
    B --> C[Export manual user]
    C --> D[PM review semanal]
    D --> E[Backlog prioritization]
    E --> F[Sprint planning M15]
```

**Nota:** Feedback permanece local até utilizador exportar voluntariamente.


