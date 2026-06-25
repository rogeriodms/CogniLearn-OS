# M12 — DevOps & CI/CD

> **Módulo:** DevOps transversal · `turbo.json`, `.github/workflows/`, EAS  
> **Fase 2 · Engenharia implementável**  
> **Dependências:** M11 (Testing), M13 (Segurança)  
> **Consumidores:** M14 (Product), M15 (Cursor Guide)

---

## 1. Objetivo e Escopo

O módulo **M12** define a **infraestrutura de build, CI/CD, release e actualizações** do monorepo CogniLearn OS — Turborepo + pnpm, GitHub Actions, EAS (Expo Application Services), gates de qualidade alinhados com M11 e estratégia semver unificada.

### Dentro do escopo

| Capacidade | Documento |
|------------|-----------|
| Pipeline Turborepo, cache, tasks | [01_Build.md](./01_Build.md) |
| Release mobile, stores, tags | [02_Release.md](./02_Release.md) |
| OTA (Expo Updates), modelos GGUF, Knowledge Packs | [03_Updates.md](./03_Updates.md) |
| Semver app, pacotes, packs, modelos | [04_Versioning.md](./04_Versioning.md) |

### Fora do escopo

- Detalhe de testes → M11
- Threat model e secrets → M13
- Roadmap product → M14

---

## 2. Contexto

A Fase 1 (`Part 2 — 02_Monorepo.md`) introduziu Turborepo conceptualmente. M12 desce ao nível **operacional**: workflows YAML, EAS profiles, branch protection, notificações Discord e integração com quality gates M11.

---

## 3. Arquitectura DevOps

```mermaid
flowchart TB
    subgraph Dev["Developer"]
        PR[Pull Request]
        TAG[Git Tag v*]
    end

    subgraph CI["GitHub Actions"]
        LINT[lint + typecheck]
        TEST[turbo test]
        INT[integration]
        COV[coverage gate]
        SEC[security smoke]
        E2E[E2E Maestro]
        BUILD[turbo build]
        EAS[EAS Build]
    end

    subgraph Artifacts
        APK[APK/IPA]
        OTA[Expo Update]
        SBOM[SBOM JSON]
    end

    subgraph Stores
        PLAY[Google Play]
        APPSTORE[App Store]
    end

    PR --> LINT --> TEST --> INT --> COV --> SEC
    SEC --> BUILD
    BUILD --> E2E
    TAG --> BUILD --> EAS --> APK
    EAS --> PLAY
    EAS --> APPSTORE
    TAG --> OTA
```

---

## 4. Stack DevOps

| Camada | Ferramenta | Versão alvo |
|--------|------------|-------------|
| Monorepo | Turborepo | 2.x |
| Package manager | pnpm | 9.x |
| CI | GitHub Actions | — |
| Mobile build | EAS Build | Expo SDK 52+ |
| OTA | Expo Updates | EAS Update |
| Lint/format | ESLint, Prettier | — |
| Dependency rules | dependency-cruiser | — |
| Secrets | GitHub Secrets + EAS | — |
| Notify | Discord webhook | `.cursor/DISCORD-NOTIFY.md` |

---

## 5. Estrutura de ficheiros

```
CogniLearn-OS/
├── .github/
│   ├── workflows/
│   │   ├── ci.yml              # PR + push main
│   │   ├── nightly.yml         # benchmarks, security full
│   │   └── release.yml         # tag v* → EAS + stores
│   └── dependabot.yml
├── apps/mobile/
│   ├── eas.json
│   └── app.json
├── turbo.json
├── pnpm-workspace.yaml
├── package.json                # versão semver raiz
└── tooling/
    ├── eslint-config/
    └── tsconfig/
```

---

## 6. Pipelines overview

| Pipeline | Trigger | Duração alvo | Gates |
|----------|---------|--------------|-------|
| **ci.yml** | PR, push main | < 12 min | G1–G6 M11 |
| **nightly.yml** | cron 02:00 UTC | < 60 min | G8 benchmarks, audit |
| **release.yml** | tag `v*` | < 90 min | G7 E2E + G8 + acceptance |

---

## 7. Quality gates (M11 cross-ref)

| Gate | Job CI | Bloqueia |
|------|--------|----------|
| G1 Lint/format | `lint` | Merge |
| G2 Typecheck | `typecheck` | Merge |
| G3 Unit | `unit-test` matrix | Merge |
| G4 Integration | `integration-test` | Merge |
| G5 Coverage | `coverage` | Merge |
| G6 Security smoke | `security-smoke` | Merge |
| G7 E2E | `e2e-maestro` (main) | Main / Release |
| G8 Benchmarks | `benchmark-full` (nightly) | Release |
| G9 Migrations | `migration-test` | PR drizzle |

---

## 8. Comandos operacionais

```bash
# Desenvolvimento
pnpm install
pnpm turbo dev --filter=@cognilearn/mobile

# CI local (pre-push)
pnpm turbo lint typecheck test
pnpm test:integration
pnpm coverage:check

# Build completo
pnpm turbo build

# Release (após tag)
git tag v0.1.0-mvp
git push origin v0.1.0-mvp
# → dispara release.yml

# EAS manual
cd apps/mobile && eas build --profile production --platform all
```

---

## 9. Branch protection

| Regra | Setting |
|-------|---------|
| Require PR | ✅ |
| Required checks | lint, typecheck, unit-test, integration-test, coverage |
| Up to date before merge | ✅ |
| Force push main | ❌ |
| Reviewers | 1 |
| Signed commits | Recomendado |

---

## 10. Ambientes

| Ambiente | Branch / trigger | Deploy |
|----------|------------------|--------|
| **Development** | feature/* | Local expo |
| **Preview** | PR | EAS preview channel |
| **Staging** | main | EAS staging + internal track |
| **Production** | tag v* | Stores + production channel |

---

## 11. Secrets e variáveis

| Secret | Uso | Onde |
|--------|-----|------|
| `EXPO_TOKEN` | EAS CLI | GitHub Actions |
| `EAS_PROJECT_ID` | Build config | eas.json |
| `DISCORD_WEBHOOK_URL` | CI notify | Optional |
| `CODECOV_TOKEN` | Coverage upload | CI |
| Apple/Google credentials | Store submit | EAS credentials |

**Nunca** commitar `.env` — seguir `env.example` por app.

---

## 12. Notificações

| Evento | Canal | Template |
|--------|-------|----------|
| Main broken | Discord | `@channel CI failed main` |
| Release published | Discord | `v{version} released` |
| Benchmark regression | GitHub Issue | auto-label `perf` |
| Security critical | Discord + block | `@security` |

Ver `.cursor/DISCORD-NOTIFY.md`.

---

## 13. Métricas operacionais

| Métrica | Target |
|---------|--------|
| PR pipeline | < 12 min |
| Main pipeline | < 25 min |
| Nightly | < 60 min |
| Release end-to-end | < 90 min |
| Turbo cache hit rate | > 70% |
| Mean time to recovery (main) | < 4h |

---

## 14. Critérios de aceite M12

| ID | Critério |
|----|----------|
| AC-M12-00-01 | turbo.json com pipeline build/test/lint |
| AC-M12-00-02 | ci.yml com matrix 12 pacotes |
| AC-M12-00-03 | release.yml triggered por tag v* |
| AC-M12-00-04 | eas.json profiles dev/preview/production |
| AC-M12-00-05 | Branch protection documentada |
| AC-M12-00-06 | Semver strategy em 04_Versioning.md |

---

## 15. Leitura recomendada

1. [01_Build.md](./01_Build.md) — Turborepo
2. [02_Release.md](./02_Release.md) — Stores
3. [03_Updates.md](./03_Updates.md) — OTA e modelos
4. [04_Versioning.md](./04_Versioning.md) — Semver
5. M11 Testing — gates
6. Part 2 `02_Monorepo.md`

---

## 16. Matriz de Responsabilidades (RACI)

| Actividade | Dev | DevOps | QA | PM | Security |
|------------|-----|--------|-----|-----|----------|
| Configurar turbo.json | R/A | C | I | I | I |
| Manter .gitlab-ci.yml | C | R/A | C | I | C |
| EAS build profiles | R | A | C | I | I |
| Release tag v* | C | R/A | C | A | C |
| OTA updates | R | A | C | I | C |
| Benchmark nightly | C | R/A | C | I | I |
| Store submission | I | R/A | C | A | C |
| Rollback produção | C | R/A | C | A | C |

**Legenda:** R = Responsible, A = Accountable, C = Consulted, I = Informed

---

## 17. Ambientes e Branching

| Ambiente | Branch | Build | Distribuição |
|----------|--------|-------|--------------|
| Local | feature/* | `pnpm dev` | Simulador |
| CI | MR + main | turbo pipeline | Artefactos GitLab |
| Preview | main | EAS preview | Internal testers |
| Staging | release/* | EAS production (internal track) | TestFlight / Play Internal |
| Production | tag v* | EAS production | App Store / Play Store |

### Fluxo Git recomendado

```mermaid
gitGraph
    commit id: "init"
    branch develop
    checkout develop
    commit id: "feature-1"
    branch feature/rag-hybrid
    checkout feature/rag-hybrid
    commit id: "impl"
    checkout develop
    merge feature/rag-hybrid
    checkout main
    merge develop tag: "v0.1.0-mvp"
```

**Regra:** apenas tags `v*` disparam release pipeline completo (stores + OTA channel production).

---

## 18. Artefactos por Pipeline

| Job | Input | Output | Retenção |
|-----|-------|--------|----------|
| `lint` | código fonte | relatório ESLint | 7 dias |
| `typecheck` | TS sources | tsc output | 7 dias |
| `test:unit` | pacotes core | coverage XML | 30 dias |
| `test:integration` | DB fixtures | JUnit XML | 30 dias |
| `build:mobile` | apps/mobile | .aab / .ipa | 90 dias |
| `benchmark` | modelos mock | JSON metrics | 90 dias |
| `e2e` | Maestro flows | screenshots + logs | 14 dias |
| `release` | tag v* | store binaries + OTA manifest | permanente |

---

## 19. Troubleshooting CI Comum

| Sintoma | Causa provável | Resolução |
|---------|----------------|-----------|
| `turbo build` cache miss 100% | `TURBO_TOKEN` inválido | Regenerar token remoto |
| Metro não resolve `@cognilearn/*` | symlinks pnpm | `metro.config.js` watchFolders |
| EAS build iOS falha llama.cpp | Xcode version drift | Pin image em eas.json |
| Android OOM em benchmark | heap insuficiente | `NODE_OPTIONS=--max-old-space-size=8192` |
| Maestro timeout onboarding | emulador lento | Aumentar timeout; usar device farm |
| Coverage abaixo gate | pacote novo sem testes | Adicionar smoke tests mínimos |

---

## 20. Integração com M11 (Quality Gates)

| Gate M11 | Job CI | Bloqueia merge | Bloqueia release |
|----------|--------|----------------|------------------|
| G1 Lint | `lint` | ✅ | ✅ |
| G2 Typecheck | `typecheck` | ✅ | ✅ |
| G3 Unit coverage | `test:unit` | ✅ (≥70%) | ✅ (≥75%) |
| G4 Integration | `test:integration` | ✅ main | ✅ |
| G5 Security smoke | `test:security` | ✅ | ✅ |
| G6 E2E P0 | `e2e:p0` | — | ✅ |
| G7 Benchmark regression | `benchmark` | — | ✅ |
| G8 depcruise | `lint:boundaries` | ✅ | ✅ |
| G9 APK size | `perf:gate` | — | ✅ |

---

## 21. Runbook — Incidente em Produção

### Severidade P0 (app crash > 5% sessões)

1. Identificar versão afectada via crash logs locais exportados por beta testers
2. Pausar rollout na store (Play staged rollout / App Store phased)
3. Publicar OTA rollback se JS-only (`expo publish --release-channel rollback`)
4. Se nativo: expedite hotfix branch → tag patch → EAS submit
5. Post-mortem em 48h com AC de regressão

### Severidade P1 (feature crítica quebrada)

1. Feature flag disable via OTA config (Remote Config local em MMKV)
2. Comunicar em Discord #releases
3. Fix em develop → cherry-pick para release branch

---

## 22. Checklist Pré-Release (resumo)

Ver detalhe em [02_Release.md](./02_Release.md):

- [ ] Todos os gates G1–G9 verdes na tag
- [ ] CHANGELOG.md actualizado
- [ ] `minAppVersion` packs compatível
- [ ] Modelo GGUF version pinned em `model.config.json`
- [ ] Screenshots store actualizados (se UI mudou)
- [ ] Privacy nutrition labels actualizados (M13)
- [ ] Rollback plan documentado no MR de release
- [ ] Discord notify configurado

---

## 23. Glossário DevOps

| Termo | Definição no CogniLearn |
|-------|-------------------------|
| **OTA** | Over-the-air update Expo para bundle JS (não nativo) |
| **Dev Client** | Build EAS com módulos nativos para desenvolvimento |
| **Knowledge Pack CDN** | Endpoint estático para `.ckp` (Fase 7; MVP bundled) |
| **GGUF** | Formato de pesos do modelo LLM local |
| **Turbo cache** | Cache remoto de outputs build/test entre CI runners |
| **Gate** | Condição bloqueante no pipeline (ver M11) |

---

## 24. Quick Start DevOps

```bash
# Setup local
pnpm install
pnpm turbo build

# Verificar antes de MR
pnpm lint && pnpm typecheck && pnpm test

# Build mobile dev client
cd apps/mobile && eas build --profile development --local

# Simular release tag (dry-run)
git tag v0.1.0-test && git push origin v0.1.0-test
```

---

## 25. Links Úteis

| Recurso | URL |
|---------|-----|
| Turborepo docs | https://turbo.build/repo/docs |
| EAS Build | https://docs.expo.dev/build/introduction/ |
| Expo Updates | https://docs.expo.dev/eas-update/introduction/ |
| GitLab CI | `.gitlab-ci.yml` na raiz |
| Discord notify | `.cursor/DISCORD-NOTIFY.md` |


---

*Atualizado: Junho 2026*
