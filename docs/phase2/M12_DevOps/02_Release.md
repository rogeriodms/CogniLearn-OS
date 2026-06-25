# M12 — Release Pipeline

> **Documento:** 02_Release.md  
> **Módulo:** M12 DevOps  
> **Alinhamento:** M11 gates, Part 1 MVP roadmap

---

## 1. Objetivo e Escopo

Definir o **processo de release** do CogniLearn OS: tagging semver, pipeline GitHub Actions, EAS Build, submissão stores, checklist de qualidade M11 e rollback.

---

## 2. Tipos de release

| Tipo | Tag exemplo | Canal | Stores |
|------|-------------|-------|--------|
| **MVP** | `v0.1.0-mvp` | production | Internal → Open |
| **Patch** | `v0.1.1` | production | Rollout gradual |
| **Minor** | `v0.2.0` | production + OTA | Feature release |
| **RC** | `v0.2.0-rc.1` | staging | TestFlight / internal |
| **Hotfix** | `v0.1.2` | production | Expedited review |

---

## 3. Fluxo de release

```mermaid
flowchart TD
    A[Feature freeze] --> B[RC branch]
    B --> C[pnpm acceptance:report]
    C --> D[pnpm perf:gate]
    D --> E[E2E full + Detox]
    E --> F{QA sign-off}
    F -->|Sim| G[Tag v*]
    F -->|Não| B
    G --> H[release.yml CI]
    H --> I[EAS Build]
    I --> J[Store submit]
    J --> K[Discord notify]
    K --> L[GitHub Release notes]
```

---

## 4. Pré-requisitos (checklist)

### Qualidade M11

- [ ] `pnpm turbo lint typecheck test` — verde
- [ ] `pnpm test:integration` — INT-* P0 verde
- [ ] `pnpm coverage:check` — thresholds main
- [ ] `pnpm --filter mobile e2e:test` — flows P0
- [ ] `pnpm benchmark -- --fail-on-regression` — nightly verde
- [ ] `pnpm acceptance:report` — RF-001–010 100%
- [ ] `pnpm perf:gate` — NFR release (M11-05)
- [ ] Security audit — zero P0

### Product / legal

- [ ] Release notes redigidas
- [ ] Screenshots stores actualizados (se UI change)
- [ ] Privacy policy version bump (se dados novos)

---

## 5. Versionamento antes do tag

Ver [04_Versioning.md](./04_Versioning.md):

```bash
# Bump versão raiz (semver)
pnpm version 0.1.0-mvp --no-git-tag-version

# Sync app.json
node scripts/sync-app-version.js

# Sync eas.json runtimeVersion
node scripts/sync-runtime-version.js

git add package.json apps/mobile/app.json apps/mobile/eas.json
git commit -m "chore: bump version to 0.1.0-mvp"
```

---

## 6. Criar tag e disparar pipeline

```bash
git tag -a v0.1.0-mvp -m "CogniLearn OS MVP — English learning offline"
git push origin v0.1.0-mvp
```

Tag pattern `v*` dispara `.github/workflows/release.yml`.

---

## 7. release.yml

```yaml
name: Release

on:
  push:
    tags:
      - 'v*'

env:
  TURBO_TOKEN: ${{ secrets.TURBO_TOKEN }}
  EXPO_TOKEN: ${{ secrets.EXPO_TOKEN }}

jobs:
  quality-gate:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: pnpm/action-setup@v4
      - run: pnpm install --frozen-lockfile
      - run: pnpm turbo build
      - run: pnpm test:integration
      - run: pnpm acceptance:report
      - run: pnpm perf:gate
      - uses: actions/upload-artifact@v4
        with:
          name: acceptance-report
          path: artifacts/acceptance-report.json

  e2e-release:
    needs: quality-gate
    runs-on: macos-latest
    steps:
      - uses: actions/checkout@v4
      - uses: pnpm/action-setup@v4
      - run: pnpm install --frozen-lockfile
      - run: pnpm turbo build --filter=@cognilearn/mobile
      - run: pnpm --filter @cognilearn/mobile e2e:test
      - run: pnpm --filter @cognilearn/mobile e2e:detox

  eas-build:
    needs: e2e-release
    runs-on: ubuntu-latest
    strategy:
      matrix:
        platform: [android, ios]
    steps:
      - uses: actions/checkout@v4
      - uses: pnpm/action-setup@v4
      - uses: expo/expo-github-action@v8
        with:
          eas-version: latest
          token: ${{ secrets.EXPO_TOKEN }}
      - run: pnpm install --frozen-lockfile
      - run: cd apps/mobile && eas build --profile production --platform ${{ matrix.platform }} --non-interactive

  store-submit:
    needs: eas-build
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: expo/expo-github-action@v8
        with:
          token: ${{ secrets.EXPO_TOKEN }}
      - run: cd apps/mobile && eas submit --profile production --platform all --non-interactive

  github-release:
    needs: store-submit
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: softprops/action-gh-release@v2
        with:
          generate_release_notes: true
          files: artifacts/acceptance-report.json

  notify:
    needs: github-release
    runs-on: ubuntu-latest
    steps:
      - run: |
          curl -H "Content-Type: application/json" \
            -d '{"content":"🚀 CogniLearn ${{ github.ref_name }} released"}' \
            ${{ secrets.DISCORD_WEBHOOK_URL }}
```

---

## 8. eas.json profiles

```json
{
  "cli": {
    "version": ">= 12.0.0",
    "appVersionSource": "remote"
  },
  "build": {
    "development": {
      "developmentClient": true,
      "distribution": "internal",
      "channel": "development"
    },
    "preview": {
      "distribution": "internal",
      "channel": "preview",
      "android": { "buildType": "apk" }
    },
    "staging": {
      "channel": "staging",
      "env": { "EXPO_PUBLIC_ENV": "staging" }
    },
    "production": {
      "channel": "production",
      "autoIncrement": true,
      "env": { "EXPO_PUBLIC_ENV": "production" }
    }
  },
  "submit": {
    "production": {
      "android": {
        "track": "internal",
        "releaseStatus": "draft"
      },
      "ios": {
        "appleId": "$APPLE_ID",
        "ascAppId": "$ASC_APP_ID"
      }
    }
  }
}
```

---

## 9. app.json versioning

```json
{
  "expo": {
    "name": "CogniLearn",
    "slug": "cognilearn-os",
    "version": "0.1.0",
    "runtimeVersion": {
      "policy": "appVersion"
    },
    "ios": {
      "bundleIdentifier": "com.cognilearn.os",
      "buildNumber": "1"
    },
    "android": {
      "package": "com.cognilearn.os",
      "versionCode": 1
    },
    "updates": {
      "url": "https://u.expo.dev/${EAS_PROJECT_ID}"
    }
  }
}
```

| Campo | Semver relation |
|-------|-----------------|
| `version` | User-facing semver MAJOR.MINOR.PATCH |
| `runtimeVersion` | Compatibilidade OTA — ver 03_Updates |
| `ios.buildNumber` | Incremento monotónico |
| `android.versionCode` | Incremento monotónico |

---

## 10. Store rollout strategy

### Google Play

| Fase | % utilizadores | Duração |
|------|----------------|---------|
| Internal | 100 testers | 1–2 dias |
| Closed beta | 500 | 3–5 dias |
| Production 10% | 10% | 2 dias |
| Production 50% | 50% | 2 dias |
| Production 100% | 100% | — |

### App Store

| Fase | Canal |
|------|-------|
| TestFlight internal | Dev team |
| TestFlight external | Beta 100 users |
| App Store | Phased release 7 days |

---

## 11. Release notes template

```markdown
## CogniLearn v0.1.0-mvp

### Novidades
- Aprendizagem de inglês 100% offline
- Sessões adaptativas com IA local
- Dashboard de progresso e streak

### Melhorias
- ...

### Correções
- ...

### Requisitos
- Android 10+ / iOS 15+
- 4 GB RAM, 2 GB storage livre
- Modelo IA: download 2.5 GB (primeira execução)

### AC verificados
- RF-001 a RF-010: ✅ (ver acceptance-report.json)
```

---

## 12. Rollback

| Cenário | Acção |
|---------|-------|
| Crash rate > 1% | Halt rollout Play/App Store |
| P0 bug | Hotfix tag `v0.1.1` |
| OTA bad update | `eas update:rollback` |
| Modelo corrompido | Desactivar URL modelo; patch OTA |

```bash
# Rollback OTA para embedded bundle
cd apps/mobile
eas update:rollback --channel production
```

---

## 13. Artefactos de release

| Artefacto | Local | Retenção |
|-----------|-------|----------|
| acceptance-report.json | artifacts/ | Permanente GitHub Release |
| benchmark-results.json | artifacts/ | 1 ano |
| APK/AAB/IPA | EAS dashboard | 90 dias |
| SBOM | artifacts/sbom.json | Permanente |

```bash
pnpm sbom:generate > artifacts/sbom.json
```

---

## 14. RC workflow (opcional)

```bash
git checkout -b release/0.2.0
# cherry-pick fixes only
git tag v0.2.0-rc.1
git push origin v0.2.0-rc.1
# CI usa eas profile staging
```

---

## 15. Critérios de aceite

| ID | Critério |
|----|----------|
| AC-M12-02-01 | release.yml triggered por v* |
| AC-M12-02-02 | acceptance:report artefacto obrigatório |
| AC-M12-02-03 | EAS production profile configurado |
| AC-M12-02-04 | Rollback OTA documentado |
| AC-M12-02-05 | Rollout gradual Play documentado |

---

## 16. App Store Connect — Checklist de Submissão

| Item | Responsável | Notas |
|------|-------------|-------|
| App Privacy questionnaire | PM + Security | Zero data collection (M13) |
| Screenshots 6.7" + 6.1" | Design | SCR-007, SCR-014 |
| App Preview video (opcional) | Marketing | 15–30s sessão offline |
| Age rating | PM | 4+ (educação, sem UGC público) |
| Export compliance | Legal | Encriptação standard (HTTPS only) |
| Review notes | Eng | Conta demo + PIN 1234 documentado |
| Phased release | DevOps | 7 dias, pausar se crash rate > 2% |

### Texto de Review Notes (template)

```
CogniLearn OS is an offline-first English learning app.
- No account server; PIN auth is local only.
- LLM runs on-device (Qwen3 4B); no cloud inference.
- Test account: create profile "Reviewer", PIN 1234.
- Model download can be skipped (limited mode) for review.
```

---

## 17. Google Play — Staged Rollout

| Dia | % utilizadores | Acção se crash > threshold |
|-----|----------------|----------------------------|
| 1 | 5% | Pausar se ANR > 1% |
| 3 | 20% | Monitor Firebase Crashlytics (opt-in beta) |
| 7 | 50% | — |
| 14 | 100% | Release completa |

**Nota MVP:** Crashlytics só em builds beta com consentimento explícito (M13).

---

## 18. Matriz de Compatibilidade Release

| Componente | Versão release | Compatível com |
|------------|----------------|----------------|
| App | v0.1.0-mvp | iOS 15+, Android API 26+ |
| English Pack | 1.0.x | app ≥ 0.1.0 |
| Qwen3 model | 1.0.0 | app ≥ 0.1.0 |
| OTA channel | production | runtimeVersion match |

---

## 19. Post-Release Monitoring (primeiras 72h)

| Métrica | Fonte | Threshold alerta |
|---------|-------|------------------|
| Crash-free sessions | Beta testers export | < 98% |
| Session completion rate | Analytics local (opt-in) | < 60% |
| Model load failures | Logs locais | > 5% |
| Pack import failures | content-engine metrics | > 2% |
| Store rating | App Store Connect | < 4.0 |

---

## 20. Template de Release Notes (utilizador)

```markdown
## Novidades em v0.2.0

### Melhorias
- Sessões de estudo mais rápidas
- Dashboard com novo gráfico de mastery

### Correcções
- Corrigido problema ao retomar sessão interrompida
- Melhor desempenho em dispositivos Android antigos

### Nota
Esta actualização funciona 100% offline. Não é necessária ligação à internet.
```

---

*Atualizado: Junho 2026*
