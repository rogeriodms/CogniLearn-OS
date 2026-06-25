# Checklist de Review de PR — CogniLearn OS

> **Módulo:** M15 · **Documento:** 04  
> **Versão:** 1.0.0 · **Última actualização:** Junho 2025  
> **Audiência:** Reviewers humanos, Cursor Agent (auto-verificação pré-PR)

---

## 1. Como Usar Este Checklist

1. **Autor (ou Agent)** percorre secções 1–12 antes de abrir PR
2. **Reviewer** valida secções assinaladas + amostragem código
3. Marcar `[x]` apenas com evidência (link teste, screenshot, log CI)
4. PR **não mergeia** com itens **BLOQUEANTES** por resolver

### Classificação de Severidade

| Tag | Significado | Merge |
|-----|-------------|-------|
| 🔴 **BLOQ** | Bloqueia merge | ❌ |
| 🟠 **MAJOR** | Corrigir antes merge ou issue follow-up acordado | ⚠️ |
| 🟡 **MINOR** | Nice-to-have | ✅ com nota |
| ℹ️ **INFO** | Observação | ✅ |

---

## 2. Metadados do PR

| Campo | Valor | OK |
|-------|-------|-----|
| Título segue conventional commits | `feat(f3): vector search top-k` | [ ] |
| Descrição referencia sprint F{n} entregável {x.y} | | [ ] |
| ACs listados (`AC-RF`, `AC-M`) | | [ ] |
| Issue/Milestone ligado (M0–M7) | | [ ] |
| Scope limitado — sem refactor unrelated | | [ ] |
| Screenshots se UI (F6+) | | [ ] |

---

## 3. CI e Quality Gates 🔴 BLOQ

| # | Check | Comando | Passou |
|---|-------|---------|--------|
| 3.1 | Lint | `pnpm lint` | [ ] |
| 3.2 | Formatação | `pnpm format:check` | [ ] |
| 3.3 | Typecheck strict | `pnpm typecheck` | [ ] |
| 3.4 | Unit tests | `pnpm test` | [ ] |
| 3.5 | Integration (se aplicável) | `pnpm test:integration` | [ ] |
| 3.6 | Dependency boundaries | `pnpm lint:boundaries` | [ ] |
| 3.7 | Coverage threshold | `pnpm coverage:check` | [ ] |
| 3.8 | Build monorepo | `pnpm turbo build` | [ ] |
| 3.9 | Pipeline GitLab verde | Link pipeline | [ ] |

**Nota Agent:** Executar comandos literalmente — não assumir verde.

---

## 4. Arquitectura e Dependências 🔴 BLOQ

Referência: [07_Dependency_Rules.md](../../CogniLearnOS_Part2_Architecture/07_Dependency_Rules.md)

### 4.1 Camadas Intra-Pacote

| # | Regra | Verificado |
|---|-------|------------|
| 4.1.1 | `domain/` não importa `infrastructure/` | [ ] |
| 4.1.2 | `domain/` não importa Drizzle/React/Expo | [ ] |
| 4.1.3 | `application/` não importa `infrastructure/` | [ ] |
| 4.1.4 | `index.ts` não exporta entities directamente | [ ] |
| 4.1.5 | Cross-engine via **ports** apenas (learning-engine) | [ ] |

### 4.2 Inter-Pacote

| # | Import proibido ausente | Verificado |
|---|-------------------------|------------|
| 4.2.1 | memory-engine ↛ learning-engine | [ ] |
| 4.2.2 | llm-runtime ↛ teacher-engine | [ ] |
| 4.2.3 | rag-engine ↛ memory-engine | [ ] |
| 4.2.4 | Nenhum pacote ↛ apps/mobile | [ ] |
| 4.2.5 | shared ↛ qualquer engine | [ ] |
| 4.2.6 | planner ↛ teacher (lateral) | [ ] |

### 4.3 Composition Root

| # | Item | Verificado |
|---|------|------------|
| 4.3.1 | Wiring DI apenas em `apps/mobile/src/di/` | [ ] |
| 4.3.2 | Adapters implementam ports declarados no consumer | [ ] |
| 4.3.3 | MockLlmPort activo em profile test/ci | [ ] |

---

## 5. Domínio e DDD 🟠 MAJOR

| # | Item | Verificado |
|---|------|------------|
| 5.1 | Aggregates respeitam invariantes documentadas (M01) | [ ] |
| 5.2 | Value objects imutáveis — sem setters públicos | [ ] |
| 5.3 | Branded IDs — sem `string` raw em APIs públicas | [ ] |
| 5.4 | Domain events com `eventId`, `occurredAt`, `version` | [ ] |
| 5.5 | Use cases retornam `Result<T,E>` — não throw para flow control | [ ] |
| 5.6 | Linguagem ubíqua consistente (M01 glossário) | [ ] |
| 5.7 | Sem lógica de negócio na UI (F6+) | [ ] |
| 5.8 | State machine — transições ilegais rejeitadas com erro tipado | [ ] |

---

## 6. Offline-First e Segurança 🔴 BLOQ

Referência: [09_Offline_First.md](../../CogniLearnOS_Part2_Architecture/09_Offline_First.md), M13

| # | Item | Verificado |
|---|------|------------|
| 6.1 | Zero `fetch`/HTTP em runtime excepto download user-initiated | [ ] |
| 6.2 | Sem API keys ou secrets no código | [ ] |
| 6.3 | `.env` não commitado | [ ] |
| 6.4 | PIN/password nunca plaintext persistido | [ ] |
| 6.5 | Input utilizador sanitizado antes de prompt LLM | [ ] |
| 6.6 | Dados sensíveis não em logs (`console.log`) | [ ] |
| 6.7 | MMKV/SQLite sem PII desnecessária | [ ] |
| 6.8 | Testes SEC-* passam se PR toca auth/network | [ ] |

---

## 7. Testes 🟠 MAJOR

Referência: M11, [01_Test_Strategy.md](../../CogniLearnOS_Part10_Quality_Testing/01_Test_Strategy.md)

### 7.1 Cobertura

| # | Item | Verificado |
|---|------|------------|
| 7.1.1 | Novos use cases têm unit tests | [ ] |
| 7.1.2 | Repos/adapters têm integration tests | [ ] |
| 7.1.3 | ACs afectados têm tag `@acceptance AC-RFxxx-xx` | [ ] |
| 7.1.4 | Domain coverage ≥ 90% nos pacotes alterados | [ ] |
| 7.1.5 | Testes determinísticos — sem flake conhecido | [ ] |

### 7.2 Qualidade dos Testes

| # | Item | Verificado |
|---|------|------------|
| 7.2.1 | Arrange-Act-Assert claro | [ ] |
| 7.2.2 | Fixtures reutilizáveis — sem copy-paste 50+ linhas | [ ] |
| 7.2.3 | Mocks apenas nas fronteiras (ports) | [ ] |
| 7.2.4 | Sem testes que assertam implementação trivial | [ ] |
| 7.2.5 | Integration tests limpam DB/fixtures (teardown) | [ ] |

### 7.3 E2E (F6+)

| # | Item | Verificado |
|---|------|------------|
| 7.3.1 | Maestro flow actualizado se UX mudou | [ ] |
| 7.3.2 | Flows críticos passam localmente | [ ] |

---

## 8. TypeScript e Código 🟡 MINOR

| # | Item | Verificado |
|---|------|------------|
| 8.1 | Sem `any` em `domain/` 🔴 se presente | [ ] |
| 8.2 | Sem `@ts-ignore` sem comentário justificado | [ ] |
| 8.3 | Sem `eslint-disable` blanket | [ ] |
| 8.4 | Sem `console.log` em production code | [ ] |
| 8.5 | Sem `TODO` crítico no path de produção | [ ] |
| 8.6 | Funções públicas tipadas — inferência OK em privadas | [ ] |
| 8.7 | Error handling — erros mapeados para DomainError | [ ] |
| 8.8 | Imports ordenados — sem unused | [ ] |

---

## 9. Performance 🟡 MINOR (🟠 se F2/F3/F7)

| # | Item | Verificado |
|---|------|------------|
| 9.1 | Sem N+1 queries Drizzle em loops | [ ] |
| 9.2 | Embeddings batch em import — não 1-by-1 | [ ] |
| 9.3 | LLM queue — sem race concurrent complete | [ ] |
| 9.4 | Listas UI virtualizadas se > 50 items (F6) | [ ] |
| 9.5 | Benchmark sem regressão se toca LLM/RAG | [ ] |
| 9.6 | Model unload em memory warning (F2) | [ ] |
| 9.7 | Context builder respeita token limit 4096 | [ ] |

---

## 10. Mobile / UI (F6+) 🟠 MAJOR

Referência: M09

| # | Item | Verificado |
|---|------|------------|
| 10.1 | Componentes usam design tokens — sem hex hardcoded | [ ] |
| 10.2 | Acessibilidade: `accessibilityLabel` em inputs | [ ] |
| 10.3 | Touch targets ≥ 44pt | [ ] |
| 10.4 | Loading/error/empty states tratados | [ ] |
| 10.5 | Keyboard dismiss em forms | [ ] |
| 10.6 | Safe area respeitada (notch) | [ ] |
| 10.7 | Funciona iOS + Android — testado mínimo 1 cada | [ ] |
| 10.8 | Sem blocking network spinner offline | [ ] |
| 10.9 | Expo Router — rotas type-safe | [ ] |
| 10.10 | Animações não bloqueiam interacção crítica | [ ] |

---

## 11. Dados e Migrações (F1+) 🔴 BLOQ se schema

| # | Item | Verificado |
|---|------|------------|
| 11.1 | Migração numerada sequencialmente | [ ] |
| 11.2 | Migração idempotente ou guarded | [ ] |
| 11.3 | Rollback documentado se breaking | [ ] |
| 11.4 | Índices em FKs e queries frequentes | [ ] |
| 11.5 | Mappers domain ↔ persistence testados | [ ] |
| 11.6 | Sem migration editada após merge — nova versão | [ ] |
| 11.7 | Seeds/fixtures separados de migrações | [ ] |

---

## 12. Documentação ℹ️ INFO (🟠 se altera contrato público)

| # | Item | Verificado |
|---|------|------------|
| 12.1 | README do pacote actualizado se API pública mudou | [ ] |
| 12.2 | ADR criado se decisão arquitectural nova | [ ] |
| 12.3 | AC index actualizado se novos ACs | [ ] |
| 12.4 | Comentários JSDoc em ports públicos | [ ] |
| 12.5 | CHANGELOG entry se release branch | [ ] |

---

## 13. Checklist por Fase (Quick Reference)

### F0 — Monorepo

- [ ] 🔴 depcruise config presente
- [ ] 🔴 turbo build cache
- [ ] 🟠 12 packages scaffold
- [ ] 🟠 CI pipeline

### F1 — Data

- [ ] 🔴 domain/infrastructure separation
- [ ] 🔴 migration v001
- [ ] 🔴 event bus test
- [ ] 🟠 MasteryRecord round-trip

### F2 — LLM

- [ ] 🔴 MockLlmPort CI
- [ ] 🔴 zero HTTP inference
- [ ] 🟠 queue serialization
- [ ] 🟠 model.config.json

### F3 — RAG

- [ ] 🔴 checksum validation
- [ ] 🔴 import rollback
- [ ] 🟠 top-k retrieval test
- [ ] 🟠 English pack fixture

### F4 — Memory

- [ ] 🔴 MasteryUpdated event
- [ ] 🟠 twin handler <100ms
- [ ] 🟠 idempotent handlers
- [ ] 🟠 analytics ingest

### F5 — Pedagogia

- [ ] 🔴 session state machine
- [ ] 🔴 cross-engine ports only
- [ ] 🟠 10 activity integration test
- [ ] 🟠 citation in explain

### F6 — UI

- [ ] 🔴 no Drizzle in UI
- [ ] 🟠 Maestro onboarding + session
- [ ] 🟠 3 exercise types visible
- [ ] 🟡 design tokens

### F7 — Hardening

- [ ] 🔴 acceptance suite 49/49
- [ ] 🔴 security SEC-001–003
- [ ] 🟠 production EAS build
- [ ] 🟠 docs sync

---

## 14. Review de Código — Amostragem

Reviewer deve inspeccionar **mínimo**:

| Área | Ficheiros | O quê procurar |
|------|-----------|----------------|
| Ports | `**/application/ports/*` | Interface mínima, stable |
| Use cases | `**/application/*.ts` | Orquestração, Result |
| Domain | `**/domain/*` | Invariantes, no IO |
| Adapters | `**/infrastructure/*` | Mapping correcto |
| DI | `apps/mobile/src/di/*` | Wiring completo |
| Tests | `**/tests/**` | AC tags, edge cases |

### Red Flags Instantâneo Reject

```typescript
// 🔴 domain import infrastructure
import { db } from '../infrastructure/database';

// 🔴 any in domain
const mastery: any = record.score;

// 🔴 HTTP in engine
await fetch('https://api.openai.com/v1/chat/completions');

// 🔴 entity export
export { MasteryRecord } from './domain/MasteryRecord';

// 🔴 business logic in component
const newScore = mastery + (correct ? 10 : -5); // belongs in domain
```

---

## 15. Processo de Review GitLab

### 15.1 Autor — Antes de Request Review

```bash
# Script local pré-PR
pnpm lint && pnpm lint:boundaries && pnpm typecheck && pnpm test
pnpm test:integration  # se aplicável
git diff main --stat   # confirmar scope
```

- [ ] Preencher template PR com ACs
- [ ] Assign reviewer (≥1 engenheiro)
- [ ] Label sprint: `f1`, `f2`, … `f7`
- [ ] Label área: `platform`, `ai`, `domain`, `mobile`

### 15.2 Reviewer — Durante Review

| Passo | Acção |
|-------|-------|
| 1 | Verificar CI verde |
| 2 | Ler descrição + ACs |
| 3 | Scan diff por red flags (sec. 14) |
| 4 | Correr checklist sec. 3–12 aplicável |
| 5 | Comentários: **blocking** vs **nit** |
| 6 | Approve ou Request changes |

### 15.3 Após Merge

- [ ] Milestone actualizado se entregável completo
- [ ] ACs marcados 🟢 em [02_Acceptance_Criteria.md](./02_Acceptance_Criteria.md)
- [ ] Follow-up issues para MINOR deferidos

---

## 16. Template Comentário Review

### Blocking

```markdown
🔴 **BLOQ** — {secção} {item}

{descrição do problema}

**Esperado:** {comportamento/convenção}
**Referência:** docs/... ou 07_Dependency_Rules.md
```

### Nit

```markdown
🟡 **Nit** — {sugestão opcional}

{descrição breve}
```

---

## 17. Auto-Review Prompt (Cursor Agent)

Copiar após implementação, **antes** de declarar concluído:

```markdown
Executa auto-review do PR virtual contra:
@docs/phase2/M15_Cursor_Development_Guide/04_Review_Checklist.md

Para cada secção 3–12:
1. Executa comandos de verificação
2. Lista itens 🔴 BLOQ que falham
3. Corrige BLOQ antes de reportar done
4. Reporta MAJOR/MINOR como follow-up

Não declarar concluído com BLOQ por resolver.
```

---

## 18. Métricas de Qualidade (Referência)

| Métrica | Threshold | Gate |
|---------|-----------|------|
| Domain coverage | ≥ 90% | CI |
| Integration pass rate | 100% | CI |
| depcruise violations | 0 | CI |
| AC-RF pass (release) | 49/49 | F7 |
| Maestro flake rate | < 2% | F7 |
| LLM p95 latency | < 3s release | F7 |

---

## 19. Excepções e Waivers

Excepção a regra 🔴 requer:

1. Issue GitLab com label `waiver`
2. Aprovação Tech Lead
3. Prazo de correcção antes M7
4. Registo em ADR ou nota PR

**Nunca** waiver para: secrets commitados, depcruise violations, HTTP em offline path.

---

## 20. Sign-off Final

### Autor

| Declaração | OK |
|------------|-----|
| Executei checklist sec. 3–12 | [ ] |
| CI local verde | [ ] |
| ACs listados no PR | [ ] |
| Sem secrets no diff | [ ] |

**Nome/data:** _______________

### Reviewer

| Declaração | OK |
|------------|-----|
| CI pipeline verde | [ ] |
| Arquitectura conforme 07 | [ ] |
| Testes adequados | [ ] |
| Aprovo merge | [ ] |

**Nome/data:** _______________

---

## 21. Critérios de Aceite deste Documento

| ID | Critério | Estado |
|----|----------|--------|
| AC-M15-04-01 | Checklist sec. 3–12 completo | 🟢 |
| AC-M15-04-02 | Severidades BLOQ/MAJOR/MINOR | 🟢 |
| AC-M15-04-03 | Quick reference por fase F0–F7 | 🟢 |
| AC-M15-04-04 | Red flags código exemplificados | 🟢 |
| AC-M15-04-05 | Auto-review prompt Agent | 🟢 |
| AC-M15-04-06 | Processo GitLab documentado | 🟢 |
| AC-M15-04-07 | Sign-off template | 🟢 |
| AC-M15-04-08 | ≥ 400 linhas | 🟢 |

---

*Voltar a [00_README.md](./00_README.md) · Ver [02_Acceptance_Criteria.md](./02_Acceptance_Criteria.md)*
