# M12 — Estratégia de Versionamento

> **Documento:** 04_Versioning.md  
> **Módulo:** M12 DevOps  
> **Padrão:** Semantic Versioning 2.0.0

---

## 1. Objetivo e Escopo

Definir a **estratégia semver unificada** do CogniLearn OS: app mobile, monorepo raiz, pacotes internos, Knowledge Packs, modelos IA e contratos de eventos — com regras de compatibilidade e bump automation.

---

## 2. Princípios

| Princípio | Descrição |
|-----------|-----------|
| **Semver 2.0** | MAJOR.MINOR.PATCH[-prerelease] |
| **Versão única app** | User-facing no `app.json` e package.json raiz |
| **Pacotes internos 0.0.0** | `workspace:*` — não publicados npm |
| **Artefactos independentes** | Packs e modelos semver próprio |
| **Runtime compatibility** | `minAppVersion` em manifests externos |
| **Git tags** | `v{semver}` dispara release |

---

## 3. Mapa de versões

| Artefacto | Localização | Exemplo MVP | Publicado |
|-----------|-------------|-------------|-----------|
| Monorepo raiz | `package.json` | `0.1.0-mvp` | Git tag |
| App user-facing | `apps/mobile/app.json` `version` | `0.1.0` | Stores |
| iOS build | `ios.buildNumber` | `1` | App Store Connect |
| Android code | `android.versionCode` | `1` | Play Console |
| OTA runtime | `runtimeVersion` | `0.1.0` | EAS |
| Pacotes `@cognilearn/*` | `package.json` | `0.0.0` | Internal |
| Knowledge Pack | `manifest.json` `version` | `1.0.0` | CDN |
| Modelo LLM | `ModelManifest.version` | `1.0.0` | CDN |
| Domain events | `eventVersion` field | `1` | Schema |
| DB schema | `drizzle meta` | migration id | SQLite |

---

## 4. App mobile semver

### Formato

```
MAJOR.MINOR.PATCH[-prerelease][+build]
```

| Componente | Quando incrementar |
|------------|-------------------|
| **MAJOR** | Breaking UX, schema DB breaking, API SDK breaking |
| **MINOR** | Features compatíveis, novos packs default |
| **PATCH** | Bugfixes, OTA-safe |
| **prerelease** | `-mvp`, `-rc.1`, `-beta.2` |

### Exemplos MVP

| Versão | Significado |
|--------|-------------|
| `0.1.0-mvp` | Primeiro MVP fechado |
| `0.1.1` | Hotfix pós-MVP |
| `0.2.0-rc.1` | Release candidate features |
| `0.2.0` | Minor feature release |
| `1.0.0` | GA público |

### Sincronização ficheiros

```typescript
// scripts/sync-app-version.js
import rootPkg from '../package.json' with { type: 'json' };
import appJson from '../apps/mobile/app.json' with { type: 'json' };
import { writeFileSync } from 'node:fs';

const semver = rootPkg.version.replace(/-.*$/, ''); // strip prerelease for stores

appJson.expo.version = semver;
writeFileSync('./apps/mobile/app.json', JSON.stringify(appJson, null, 2));
console.log(`Synced app version to ${semver}`);
```

```bash
pnpm version 0.1.1 --no-git-tag-version
node scripts/sync-app-version.js
node scripts/sync-runtime-version.js
```

---

## 5. Pacotes internos monorepo

```json
{
  "name": "@cognilearn/memory-engine",
  "version": "0.0.0",
  "private": true,
  "dependencies": {
    "@cognilearn/shared": "workspace:*"
  }
}
```

| Regra | Detalhe |
|-------|---------|
| Versão fixa `0.0.0` | Nunca bump individual |
| Compatibilidade | Garantida pelo monorepo single release |
| Publicação npm | Não — `private: true` |
| Future SDK extract | Bump conjunto quando `@cognilearn/sdk` publicado |

### Quando extrair SDK público (futuro)

```
@cognilearn/sdk-react-native@1.0.0
  └── depends @cognilearn/learning-engine@1.0.0 (publicado)
```

Até lá: **single version** no root `package.json`.

---

## 6. Git tagging

```bash
# Annotated tag (preferido)
git tag -a v0.1.0-mvp -m "CogniLearn OS MVP release"

# Push
git push origin v0.1.0-mvp

# List
git tag -l 'v*'
```

| Regra | Detalhe |
|-------|---------|
| Prefixo | sempre `v` |
| Trigger CI | `release.yml` on `v*` |
| Tag ≠ commit main | Permitido para hotfix branch |

### Conventional commits → semver bump

| Prefix commit | Bump |
|---------------|------|
| `feat:` | MINOR |
| `fix:` | PATCH |
| `feat!:` ou `BREAKING CHANGE:` | MAJOR |
| `chore:`, `docs:` | nenhum |

```json
// .github/release.yml ou commitlint
// commitlint.config.js extends conventional
```

---

## 7. Knowledge Packs semver

```json
{
  "id": "english-mvp",
  "version": "1.2.0",
  "minAppVersion": "0.1.0",
  "maxAppVersion": null
}
```

| Bump | Conteúdo |
|------|----------|
| PATCH `1.0.0 → 1.0.1` | Typos, metadata, embeddings re-index same graph |
| MINOR `1.0.0 → 1.1.0` | Novos conceitos, backward compatible |
| MAJOR `1.0.0 → 2.0.0` | Remover conceitos, restructure graph |

### Compatibilidade app

```typescript
import semver from 'semver';

export function isPackCompatible(pack: PackManifest, appVersion: string): boolean {
  if (!semver.gte(appVersion, pack.minAppVersion)) return false;
  if (pack.maxAppVersion && !semver.lte(appVersion, pack.maxAppVersion)) return false;
  return true;
}
```

---

## 8. Modelos IA semver

```typescript
export interface ModelManifest {
  id: 'qwen3-4b-instruct';
  version: '1.1.0';          // semver modelo
  minAppVersion: '0.1.0';    // app mínima
  quant: 'Q4_K_M';
  sha256: string;
}
```

| Bump | Exemplo |
|------|---------|
| PATCH | Mesma quant, fixed corruption |
| MINOR | Nova quant option (Q4_K_S) |
| MAJOR | Modelo base diferente (Qwen3 → Qwen4) |

**Regra:** MAJOR modelo requer MAJOR ou MINOR app (native bindings).

---

## 9. Domain events version

```typescript
// packages/shared/src/domain/events/envelope.ts
export interface DomainEventEnvelope<T = unknown> {
  eventId: string;
  eventType: string;
  eventVersion: number;      // schema version
  occurredAt: string;
  payload: T;
}
```

| eventVersion | Política |
|--------------|----------|
| Increment | Payload breaking change |
| Handlers | Suportam N e N-1 durante migration |
| Analytics | Persiste eventVersion para replay |

---

## 10. SQLite schema versioning

```typescript
// drizzle/meta/_journal.json — migration sequence
// APP schema version exposta:
export const SCHEMA_VERSION = 12; // increment per migration
```

| Mudança | App bump |
|---------|----------|
| Additive column | PATCH app |
| New table | MINOR app |
| Drop column / breaking | MAJOR app + migration path |

---

## 11. OTA runtimeVersion strategy

```json
{
  "runtimeVersion": {
    "policy": "appVersion"
  }
}
```

| policy | Comportamento |
|--------|---------------|
| `appVersion` | OTA locked to expo.version (MVP choice) |
| `nativeVersion` | ios.buildNumber + android.versionCode |
| `sdkVersion` | Expo SDK — raramente usado |

**MVP:** `appVersion` — simples, previsível.

Bump `0.1.0 → 0.1.1` PATCH:
- OTA entrega JS fix
- Mesmo runtimeVersion se policy appVersion igual? **Sim** — PATCH muda version, new OTA channel.

---

## 4. Matriz compatibilidade MVP

| App | Pack english | Model qwen3 | OTA |
|-----|--------------|-------------|-----|
| 0.1.0-mvp | 1.0.x | 1.0.x | ✅ |
| 0.1.1 | 1.0.x – 1.1.x | 1.0.x – 1.1.x | ✅ |
| 0.2.0 | 1.x.x | 1.x.x | ✅ new runtime |

---

## 12. Automation scripts

```bash
# Bump patch release
pnpm version patch --no-git-tag-version
node scripts/sync-app-version.js
git commit -am "chore: release $(node -p "require('./package.json').version")"

# Pre-release
pnpm version 0.2.0-rc.1 --no-git-tag-version

# Validate all manifests
pnpm validate:versions
```

```typescript
// scripts/validate-versions.ts
import semver from 'semver';
import root from '../package.json';
import app from '../apps/mobile/app.json';

const rootClean = root.version.replace(/-.*$/, '');
if (app.expo.version !== rootClean) {
  throw new Error(`Version mismatch: root ${rootClean} vs app ${app.expo.version}`);
}
```

---

## 13. Changelog

Manter `CHANGELOG.md` raiz — formato [Keep a Changelog](https://keepachangelog.com):

```markdown
# Changelog

## [0.1.0-mvp] - 2026-06-25
### Added
- English learning offline MVP
- Local LLM Qwen3 4B
- Dashboard analytics

### Security
- SQLCipher encryption at rest
```

Gerar parcialmente via conventional commits:

```bash
pnpm dlx conventional-changelog-cli -p angular -i CHANGELOG.md -s
```

---

## 14. Decisões semver — tabela

| Pergunta | Decisão |
|----------|---------|
| Pacotes internos semver? | Não — 0.0.0 workspace |
| Pack vs app version? | Independentes + minAppVersion |
| Modelo no APK version? | Manifest semver, file hash |
| OTA cross major? | Não |
| Tag com prerelease? | Sim: `v0.2.0-rc.1` |

---

## 15. Critérios de aceite

| ID | Critério |
|----|----------|
| AC-M12-04-01 | Root + app.json sync script |
| AC-M12-04-02 | Git tags v* semver |
| AC-M12-04-03 | Pack manifest semver 2.0 |
| AC-M12-04-04 | ModelManifest minAppVersion |
| AC-M12-04-05 | validate-versions em CI |
| AC-M12-04-06 | CHANGELOG.md mantido |

---

## 16. Exemplos de Versionamento por Cenário

### Cenário A — Bugfix UI apenas

```
App: 0.1.0 → 0.1.1 (PATCH)
Pack English: 1.0.0 (sem mudança)
Modelo: 1.0.0 (sem mudança)
OTA: permitido (runtimeVersion 0.1.x)
```

### Cenário B — Novos conceitos no pack

```
App: 0.1.1 (sem mudança)
Pack English: 1.0.0 → 1.1.0 (MINOR)
Modelo: 1.0.0
minAppVersion pack: 0.1.0 (inalterado)
```

### Cenário C — Breaking schema SQLite

```
App: 0.1.1 → 0.2.0 (MINOR com migration)
Pack: qualquer (migração app-level)
OTA: permitido se migration backward-safe
```

### Cenário D — Novo modelo quantizado

```
App: 0.2.0 (pode precisar runtime nativo)
Modelo: 1.0.0 → 2.0.0 (MAJOR — novo ficheiro GGUF)
minAppVersion modelo: 0.2.0
```

---

## 17. Script validate-versions (CI)

```bash
#!/bin/bash
# tools/devops/validate-versions.sh
set -e

ROOT=$(node -p "require('./package.json').version")
APP=$(node -p "require('./apps/mobile/app.json').expo.version")
ANDROID=$(node -p "require('./apps/mobile/app.json').expo.android.versionCode")
IOS=$(node -p "require('./apps/mobile/app.json').expo.ios.buildNumber")

[[ "$ROOT" == "$APP" ]] || { echo "Root $ROOT != app $APP"; exit 1; }

# Pack minAppVersion <= app
for manifest in knowledge-packs/*/manifest.json; do
  MIN=$(jq -r .minAppVersion "$manifest")
  # semver compare (simplified)
  echo "Checking $manifest minAppVersion=$MIN"
done

echo "Version sync OK"
```

---

## 18. Tabela de runtimeVersion (Expo Updates)

| App version | runtimeVersion | OTA compatível |
|-------------|----------------|----------------|
| 0.1.0 | 0.1.0 | 0.1.x |
| 0.1.1 | 0.1.0 | 0.1.x (mesmo runtime) |
| 0.2.0 | 0.2.0 | 0.2.x apenas |

**Regra:** bump `runtimeVersion` apenas quando native code muda de forma incompatível com OTA anterior.

---

## 19. Versionamento de API Interna (core)

Pacotes `@cognilearn/*` usam `0.0.0` no workspace — breaking changes são coordenados por:

1. Migration SQLite version bump
2. Integration tests verdes
3. SDK facade deprecation period (1 sprint)

Não há semver público para pacotes internos até extração para npm (Fase 7 SDK).

---

## 20. Histórico de Versões (exemplo)

| Data | Tag | App | Pack EN | Notas |
|------|-----|-----|---------|-------|
| 2025-09 | v0.1.0-mvp | 0.1.0 | 1.0.0 | MVP launch |
| 2025-10 | v0.1.1 | 0.1.1 | 1.0.1 | Hotfix sessão |
| 2025-11 | v0.2.0 | 0.2.0 | 1.1.0 | Field encryption |

---

*Atualizado: Junho 2026*
