# M15 — Cursor Development Guide

> **Módulo:** M15 · **Fase:** 2 — Engenharia Completa  
> **Versão:** 1.0.0 · **Última actualização:** Junho 2025  
> **Estado:** 🟢 Guia operacional para implementação com Cursor Agent

---

## 1. Objetivo e Escopo

Este módulo é o **ponto de entrada operacional** para implementar o CogniLearn OS com o Cursor Agent. Enquanto a Fase 1 (`docs/CogniLearnOS_Part*`) define *o quê* e *porquê*, e os módulos M01–M14 definem *como* em detalhe de engenharia, o **M15 traduz tudo em acções concretas** para o agente de IA:

- Como configurar o Cursor neste monorepo
- Que contexto incluir em cada sessão
- Prompts copy-paste por sprint (F1–F7)
- Índice mestre de critérios de aceite (AC-Mxx ↔ AC-RFxxx)
- Ordem de implementação com tarefas atómicas
- Checklist de review de PR

**Público-alvo:** engenheiros humanos e **Cursor Agent** — ambos devem conseguir iniciar uma sprint sem ambiguidade.

### 1.1 Documentos deste Módulo

| # | Documento | Conteúdo | Linhas alvo |
|---|-----------|----------|-------------|
| 00 | **README** (este ficheiro) | Configuração Cursor, workflow, convenções | 400+ |
| 01 | [01_Sprint_Prompts.md](./01_Sprint_Prompts.md) | Prompts F1–F7 prontos para colar no agente | 400+ |
| 02 | [02_Acceptance_Criteria.md](./02_Acceptance_Criteria.md) | Índice mestre AC-Mxx ↔ AC-RFxxx | 400+ |
| 03 | [03_Implementation_Order.md](./03_Implementation_Order.md) | Breakdown detalhado por fase | 400+ |
| 04 | [04_Review_Checklist.md](./04_Review_Checklist.md) | Checklist de review de PR | 400+ |

### 1.2 Relação com Outros Módulos

```mermaid
flowchart LR
    M15[M15 Cursor Guide]
    M01[M01 Domain Model]
    M02[M02 SQLite]
    M07[M07 AI Runtime]
    M11[M11 Testing]
    IO[10_Implementation_Order]

    M15 --> M01
    M15 --> M02
    M15 --> M07
    M15 --> M11
    M15 --> IO
    M01 & M02 & M07 --> SPRINT[Sprint Prompts F1-F7]
    M11 --> AC[02_Acceptance_Criteria]
    IO --> IMPL[03_Implementation_Order]
```

---

## 2. Pré-requisitos do Ambiente

### 2.1 Software Obrigatório

| Ferramenta | Versão mínima | Verificação |
|------------|---------------|-------------|
| Node.js | 20 LTS | `node -v` |
| pnpm | 9.x | `pnpm -v` |
| Cursor | Latest stable | IDE aberta |
| Git | 2.40+ | `git --version` |
| Turbo | via pnpm | `pnpm turbo --version` |

### 2.2 Software Condicional (por Sprint)

| Sprint | Ferramenta extra | Quando |
|--------|------------------|--------|
| F0 | — | CI remoto |
| F1 | expo-cli / EAS | `apps/mobile` |
| F2 | Xcode 15+ / Android Studio | Native llama.cpp |
| F3 | — | Pack fixtures |
| F4 | — | Event bus tests |
| F5 | — | Integration suite |
| F6 | Maestro | E2E flows |
| F7 | EAS Build | Production .ipa/.aab |

### 2.3 Clone e Instalação Inicial

```bash
git clone git@gitlab.com:maggiotech/cognilearn-os.git
cd cognilearn-os
pnpm install
pnpm turbo build
pnpm lint
pnpm typecheck
pnpm test
```

Se qualquer comando falhar **antes** de iniciar implementação, resolver F0 primeiro — ver [03_Implementation_Order.md](./03_Implementation_Order.md) secção F0.

---

## 3. Configuração do Cursor

### 3.1 Abrir o Workspace Correcto

Abrir a **raiz do monorepo** (`cognilearn-os/`), não subpastas isoladas. O Cursor precisa de ver:

- `pnpm-workspace.yaml`
- `turbo.json`
- `packages/*` ou `core/*` (conforme estrutura adoptada)
- `apps/mobile`
- `docs/`
- `.cursor/`

### 3.2 Regras do Projeto (Rules)

O Cursor lê regras de:

1. **User rules** — preferências globais (idioma PT, git safety)
2. **Project rules** — `.cursor/rules/*.mdc` se existirem
3. **Workspace rules** — monorepo Cognify-X (se aplicável)

**Regra de ouro para o agente:** nunca violar [07_Dependency_Rules.md](../../CogniLearnOS_Part2_Architecture/07_Dependency_Rules.md). O dependency-cruiser bloqueia merge.

### 3.3 Hooks (Opcional — Notificação Discord)

O projecto inclui hook `stop` para notificar o Discord quando o agente termina. Ver [.cursor/DISCORD-NOTIFY.md](../../../.cursor/DISCORD-NOTIFY.md).

```bash
cp .cursor/discord-webhook.env.example .cursor/discord-webhook.env
# Editar CURSOR_DISCORD_WEBHOOK=
chmod +x .cursor/hooks/discord_notify.py
```

### 3.4 Modelo e Modo Recomendados

| Tarefa | Modo Cursor | Modelo sugerido |
|--------|-------------|-----------------|
| Implementação sprint | **Agent** | Claude / GPT-4 class |
| Exploração arquitectura | **Ask** ou **Plan** | Qualquer |
| Review diff grande | **Agent** (read-only mental) | — |
| Debug nativo F2 | **Agent** + terminal | — |

**Evitar:** pedir ao agente para implementar F5 antes de F3 estar verde — o caminho crítico é F1 → F2 → F3 → F5.

---

## 4. Workflow de Desenvolvimento com Cursor

### 4.1 Ciclo por Sprint

```mermaid
flowchart TD
    A[Ler sprint em 01_Sprint_Prompts] --> B[Abrir docs Mxx relevantes]
    B --> C[Colar prompt no Agent]
    C --> D[Agent implementa + testes]
    D --> E[Executar comandos de verificação]
    E --> F{Passou?}
    F -->|Não| G[Corrigir com prompt de fix]
    G --> E
    F -->|Sim| H[Review com 04_Review_Checklist]
    H --> I[PR + marcar ACs]
```

### 4.2 Tamanho de Sessão Recomendado

| Granularidade | Duração agente | Exemplo |
|---------------|----------------|---------|
| **Micro** | 1 entregável | `1.3 Drizzle schema base` |
| **Sprint parcial** | 2–4 entregáveis | F1 entregáveis 1.1–1.4 |
| **Sprint completa** | Fase inteira | Só se Fase anterior 100% verde |

**Preferir micro ou sprint parcial** — diffs > 800 linhas degradam qualidade do agente.

### 4.3 Contexto a Incluir no Prompt

Sempre referenciar (via `@` no Cursor):

| Contexto | Quando |
|----------|--------|
| `@docs/phase2/M15_Cursor_Development_Guide/01_Sprint_Prompts.md` | Início de sprint |
| `@docs/phase2/M01_Domain_Model/` | Qualquer domínio |
| `@docs/CogniLearnOS_Part2_Architecture/07_Dependency_Rules.md` | Novos imports |
| `@docs/CogniLearnOS_Part2_Architecture/10_Implementation_Order.md` | Ordem global |
| Módulo Mxx específico | Ex.: `@docs/phase2/M07_AI_Runtime/` para F2 |
| Ficheiros de código existentes | Ports, schemas, testes |

**Nunca** pedir implementação sem indicar ficheiros-alvo — ver templates em [01_Sprint_Prompts.md](./01_Sprint_Prompts.md).

### 4.4 Template de Mensagem Inicial (Humano → Agent)

```markdown
Implementa o entregável {X.Y} da Fase {N} conforme:
- @docs/phase2/M15_Cursor_Development_Guide/01_Sprint_Prompts.md (secção F{N})
- @docs/phase2/M{XX}_*/ (módulo relevante)

Restrições:
- Seguir 07_Dependency_Rules.md
- Testes com tag @acceptance AC-RFxxx-xx quando aplicável
- Responder em português
- Não criar commits unless pedido

Verificar com os comandos listados no prompt de sprint.
```

---

## 5. Estrutura do Monorepo (Referência Rápida)

```
cognilearn-os/
├── apps/
│   └── mobile/                 # Composition root, Expo Router, UI
├── core/                       # Núcleo (zero UI)
│   ├── shared/                 # Tipos, Result, errors, events
│   ├── llm-runtime/            # LlmPort, EmbeddingPort, llama.cpp
│   ├── content-engine/         # Knowledge Pack import
│   ├── rag-engine/             # Chunking, retrieval, context builder
│   ├── memory-engine/          # Mastery, episódios
│   ├── analytics-engine/       # Event sourcing leve
│   ├── digital-twin/           # Read model cognitivo
│   ├── planner-engine/         # StudyPlan
│   ├── teacher-engine/         # Explain + RAG + LLM
│   ├── examiner-engine/        # Evaluate + rubrics
│   ├── reflection-engine/      # Journal prompts
│   └── learning-engine/        # Session orchestration
├── knowledge-packs/
│   └── english/                # Pack MVP
├── tooling/
│   ├── eslint-config/
│   └── dependency-cruiser/
├── docs/
│   ├── CogniLearnOS_Part*/
│   └── phase2/
├── turbo.json
├── pnpm-workspace.yaml
└── .gitlab-ci.yml
```

**Nota:** Durante F0, pacotes podem estar vazios com `index.ts` — o agente deve **scaffold** antes de lógica.

---

## 6. Convenções que o Agent DEVE Seguir

### 6.1 Camadas DDD (Intra-Pacote)

| Camada | Conteúdo | Importa |
|--------|----------|---------|
| `domain/` | Entities, VOs, events | `shared` apenas |
| `application/` | Use cases, ports | `domain` |
| `infrastructure/` | Drizzle, adapters | `domain`, `application`, libs |
| `index.ts` | Exports públicos | application + DTOs |

### 6.2 Nomenclatura

| Artefacto | Padrão | Exemplo |
|-----------|--------|---------|
| Use case | verbo + substantivo | `RecordAttempt`, `StartSession` |
| Port | substantivo + `Port` | `MasteryRepositoryPort` |
| Adapter | tech + `Adapter` | `DrizzleMasteryRepository` |
| Evento | passado | `MasteryUpdated`, `SessionCompleted` |
| Teste AC | `@acceptance AC-RF007-01` | Ver M11 |

### 6.3 Idioma

- **Código:** inglês (identificadores, commits técnicos)
- **Documentação nova em `docs/`:** português (salvo APIs públicas EN)
- **Respostas do agente ao utilizador:** português
- **Comentários:** mínimos; explicar *porquê* negócio, não *o quê* óbvio

### 6.4 Offline-First (Invariante Global)

```typescript
// ❌ PROIBIDO em runtime de produção (excepto download modelo/pack explícito)
fetch('https://api.openai.com/...')
axios.get('https://...')

// ✅ CORRECTO — tudo local
await llmPort.complete({ prompt, maxTokens })
await ragPort.retrieve({ query, topK: 5 })
```

Testes de segurança `SEC-001` falham se houver HTTP não mockado.

### 6.5 Commits e PRs

- **Não** pedir commits ao agente unless explicitamente desejado
- Um PR por entregável ou grupo coeso (ex.: F1.1–F1.3)
- Título PR: `feat(f1): drizzle schema base + migration v001`
- Descrição: referenciar ACs e marcos (M1, M2, …)

---

## 7. Comandos de Verificação (Globais)

Executar na **raiz** após cada sessão de agente:

```bash
# Gate mínimo (todo PR)
pnpm lint
pnpm lint:boundaries
pnpm typecheck
pnpm test

# Gate por pacote afectado
pnpm --filter @cognilearn/shared test
pnpm --filter @cognilearn/memory-engine test

# Integração (após F1+)
pnpm test:integration

# Cobertura (threshold CI)
pnpm test:unit -- --coverage
pnpm coverage:check

# Build monorepo
pnpm turbo build

# Critérios de aceite específicos
pnpm test -- --grep "AC-RF"
pnpm test -- --grep "AC-M01"
```

### 7.1 Comandos Mobile (F6+)

```bash
cd apps/mobile
pnpm expo start
pnpm expo run:ios
pnpm expo run:android

# E2E
maestro test e2e/maestro/flows/onboarding.yaml
```

### 7.2 Comandos Nativos (F2)

```bash
cd apps/mobile
eas build --profile development --platform ios
eas build --profile development --platform android
```

---

## 8. Mapa Sprint → Documentação

| Sprint | Marco | Módulos Fase 2 prioritários | Part Fase 1 |
|--------|-------|----------------------------|-------------|
| **F1** | M1 SQLite | M01, M02 | Part 8 |
| **F2** | M2 Inferência | M07 | Part 3 |
| **F3** | M3 RAG | M06, M10 | Part 6 |
| **F4** | M4 Memória | M03, M04 | Part 4, Part 9 |
| **F5** | M5 Sessão E2E | M05, M08 | Part 5 |
| **F6** | M6 App MVP | M09 | Part 7 |
| **F7** | M7 Release | M11, M12, M13 | Part 10 |

### 8.1 Dependências entre Sprints

```
F0 (fundação) → F1 → F2 → F3 → F5 → F6 → F7
              ↘ F4 ↗
```

**F4** pode correr **em paralelo** com F2/F3 após F1 completo.

---

## 9. Troubleshooting Comum

### 9.1 Agent violou dependency-cruiser

**Sintoma:** `pnpm lint:boundaries` falha com import proibido.

**Fix prompt:**
```markdown
Corrigir violação dependency-cruiser: {pacote A} importa {pacote B}.
Usar port em application/ e adapter em infrastructure/.
Referência: @docs/CogniLearnOS_Part2_Architecture/07_Dependency_Rules.md
```

### 9.2 Agent adicionou `any` em domain/

**Sintoma:** ESLint error ou review flag.

**Fix:** Tipos em `@cognilearn/shared` ou VOs em `domain/`.

### 9.3 Testes CI passam localmente mas falham no CI

- Verificar `pnpm install --frozen-lockfile`
- Verificar mocks: CI usa `MockLlmPort`, não GPU
- Timezone: testes de data devem usar UTC fixo

### 9.4 Expo + monorepo symlinks

Seguir [Expo monorepo guide](https://docs.expo.dev/guides/monorepos/). Pin SDK version em `apps/mobile/package.json`.

### 9.5 Agent scope creep

Se o diff inclui ficheiros fora do sprint prompt, **reverter** e re-prompt com:

```markdown
Scope STRICTO: apenas ficheiros listados em F{N} entregável {X.Y}.
Não refactorar código unrelated.
```

---

## 10. Integração com CI/CD

Pipeline GitLab (`.gitlab-ci.yml`) executa em PR:

1. `pnpm lint` + `format:check`
2. `pnpm typecheck`
3. `pnpm test` (unit matrix)
4. `pnpm test:integration`
5. `pnpm coverage:check`
6. `pnpm lint:boundaries`

Merge para `main` dispara E2E Maestro (F6+).

Release F7 exige suite completa — ver [02_Acceptance_Criteria.md](./02_Acceptance_Criteria.md).

---

## 11. Papéis e Responsabilidades

| Papel | Usa M15 como… |
|-------|---------------|
| **Tech Lead** | Valida ordem em 03, aprova excepções a deps |
| **Backend Engineer** | Prompts F1, F4, F5 |
| **AI Engineer** | Prompts F2, F3 |
| **Mobile Dev** | Prompts F6, F7 |
| **QA** | 02 AC index, verificação pós-sprint |
| **Cursor Agent** | 01 prompts + regras deste README |

---

## 12. Métricas de Progresso

Actualizar manualmente (ou via script futuro) a cada marco:

| Marco | Critério | Doc verificação |
|-------|----------|-----------------|
| M0 | CI verde | F0 em 03 |
| M1 | SQLite + event bus | F1 prompt verify |
| M2 | Qwen3 offline | F2 prompt verify |
| M3 | RAG + English pack | F3 prompt verify |
| M4 | Mastery + twin | F4 prompt verify |
| M5 | Sessão API E2E | F5 prompt verify |
| M6 | UI MVP | F6 prompt verify |
| M7 | Release | F7 + AC suite |

---

## 13. Anti-Patterns (NÃO Fazer)

| Anti-pattern | Porquê | Alternativa |
|--------------|--------|-------------|
| Implementar UI antes de F5 | Sem API estável | F5 primeiro |
| LLM calls directos na UI | Viola camadas | `teacher-engine` port |
| Shared state global entre engines | Acoplamento | Event bus |
| Skip tests "temporário" | ACs nunca fecham | MockLlmPort |
| Hardcode paths GGUF | Quebra devices | `model.config.json` |
| Cloud sync no MVP | Out of scope | ADR futuro F9 |

---

## 14. Glossário Cursor-Específico

| Termo | Significado neste projecto |
|-------|---------------------------|
| **Agent** | Modo autónomo Cursor com tools |
| **Composition root** | `apps/mobile/di/` — wiring de adapters |
| **Entregável** | Item numerado X.Y na ordem de implementação |
| **Prompt de sprint** | Bloco copy-paste em 01_Sprint_Prompts |
| **AC-Mxx** | Critério módulo Fase 2 |
| **AC-RFxxx** | Critério requisito funcional MVP |
| **MockLlmPort** | Adapter fake para CI sem GPU |

---

## 15. Exemplo de Sessão Completa (F1.3)

### Passo 1 — Preparação humana

```bash
git checkout -b feat/f1-drizzle-schema
pnpm install
pnpm turbo build
```

### Passo 2 — Prompt ao Agent

Abrir [01_Sprint_Prompts.md](./01_Sprint_Prompts.md), secção **F1 — Entregável 1.3**, copiar bloco integral.

### Passo 3 — Verificação

```bash
pnpm --filter @cognilearn/shared test
pnpm --filter @cognilearn/memory-engine test
pnpm lint:boundaries
pnpm typecheck
```

### Passo 4 — Review

Checklist [04_Review_Checklist.md](./04_Review_Checklist.md) secções 1–5.

### Passo 5 — PR

Marcar ACs afectados em [02_Acceptance_Criteria.md](./02_Acceptance_Criteria.md).

---

## 16. Roadmap deste Módulo

| Versão | Conteúdo |
|--------|----------|
| 1.0.0 | Prompts F1–F7, AC index, checklist |
| 1.1.0 | Scripts `pnpm sprint:verify F{n}` |
| 1.2.0 | Templates `.cursor/prompts/` por entregável |
| 2.0.0 | Pós-MVP F8+ prompts |

---

## 17. Referências Cruzadas

| Documento | Caminho |
|-----------|---------|
| Ordem implementação Fase 1 | [10_Implementation_Order.md](../../CogniLearnOS_Part2_Architecture/10_Implementation_Order.md) |
| Dependency rules | [07_Dependency_Rules.md](../../CogniLearnOS_Part2_Architecture/07_Dependency_Rules.md) |
| ADRs | [08_ADRs.md](../../CogniLearnOS_Part2_Architecture/08_ADRs.md) |
| AC RF-001–010 | [09_Acceptance_Criteria.md](../../CogniLearnOS_Part10_Quality_Testing/09_Acceptance_Criteria.md) |
| CI gates | [08_CI_Quality_Gates.md](../../CogniLearnOS_Part10_Quality_Testing/08_CI_Quality_Gates.md) |
| Fase 2 índice | [phase2/README.md](../README.md) |

---

## 18. Critérios de Aceite deste Documento

| ID | Critério | Verificação |
|----|----------|-------------|
| AC-M15-00-01 | README ≥ 400 linhas | `wc -l` |
| AC-M15-00-02 | Workflow Cursor documentado | Review |
| AC-M15-00-03 | Comandos verificação listados | Review |
| AC-M15-00-04 | Mapa sprint → módulos completo | Review |
| AC-M15-00-05 | Anti-patterns documentados | Review |
| AC-M15-00-06 | Links para 01–04 válidos | Link check |
| AC-M15-00-07 | Troubleshooting ≥ 5 cenários | Review |
| AC-M15-00-08 | Exemplo sessão F1 incluído | Review |

---

## 19. FAQ

**P: Posso usar Cursor Composer em vez de Agent?**  
R: Composer serve para edits multi-ficheiro pequenos. Sprints completas → Agent com prompt de 01.

**P: O agente deve criar commits?**  
R: Só se o utilizador pedir explicitamente (user rule git safety).

**P: Qual sprint começar se M0 já está feito?**  
R: F1 entregável 1.1 — verificar com `pnpm turbo build`.

**P: Como paralelizar F4 com F2?**  
R: Duas branches: `feat/f2-llm` e `feat/f4-memory`, merge F1 primeiro, rebase antes de F5.

**P: Onde reportar prompt ambíguo?**  
R: Issue GitLab label `m15-docs` + PR correcção em 01_Sprint_Prompts.

---

*Fim do README M15 — continuar em [01_Sprint_Prompts.md](./01_Sprint_Prompts.md)*
