# M12 — Actualizações OTA e Modelos

> **Documento:** 03_Updates.md  
> **Módulo:** M12 DevOps  
> **Escopo:** Expo Updates (OTA), modelos GGUF, Knowledge Packs

---

## 1. Objetivo e Escopo

Definir a estratégia de **actualizações over-the-air** (JS bundle via Expo Updates), **download de modelos IA** (GGUF, embeddings) e **Knowledge Packs** — mantendo compatibilidade semver e experiência offline-first.

---

## 2. Tipos de actualização

| Tipo | Mecanismo | Frequência | Offline após download |
|------|-----------|------------|------------------------|
| **JS/TS bugfix** | Expo OTA | Semanal | ✅ |
| **UI/UX minor** | Expo OTA | Bi-semanal | ✅ |
| **Native module** | Store release | Mensal | ✅ |
| **Modelo LLM** | CDN download | Trimestral | ✅ |
| **Embedding model** | Bundled ou OTA | Raro | ✅ |
| **Knowledge Pack** | Import local / CDN | Contínuo | ✅ |

```mermaid
flowchart LR
    subgraph OTA["Expo Updates"]
        JS[JS Bundle]
        ASSETS[Assets < 10MB]
    end

    subgraph CDN["Model CDN"]
        GGUF[LLM GGUF]
        PACK[Knowledge Pack]
    end

    APP[apps/mobile] --> OTA
    APP --> CDN
    OTA --> APP
    CDN --> APP
```

---

## 3. Expo Updates (OTA)

### Configuração

```json
// apps/mobile/app.json
{
  "expo": {
    "updates": {
      "enabled": true,
      "checkAutomatically": "ON_LOAD",
      "fallbackToCacheTimeout": 30000,
      "url": "https://u.expo.dev/PROJECT_ID"
    },
    "runtimeVersion": {
      "policy": "appVersion"
    }
  }
}
```

### Channels

| Channel | Branch | Utilizadores |
|---------|--------|--------------|
| `development` | feature/* | Devs |
| `preview` | PR | QA |
| `staging` | main | Beta |
| `production` | tag v* | Produção |

### Publicar OTA

```bash
cd apps/mobile

# Staging (main merge)
eas update --channel staging --message "fix: dashboard streak"

# Production (após store release)
eas update --channel production --message "fix: session crash"
```

### CI OTA (patch automático)

```yaml
# .github/workflows/ota-patch.yml
on:
  push:
    branches: [main]
    paths:
      - 'apps/mobile/**'
      - 'packages/**'

jobs:
  ota-staging:
    if: "!contains(github.event.head_commit.message, '[skip-ota]')"
    steps:
      - run: cd apps/mobile && eas update --channel staging --non-interactive
```

---

## 4. Política OTA vs Store

| Mudança | OTA permitido | Store obrigatório |
|---------|---------------|-------------------|
| Copy UI | ✅ | — |
| Lógica JS engines | ✅ | — |
| Novo native module | ❌ | ✅ |
| Expo SDK upgrade | ❌ | ✅ |
| Permissões Android/iOS | ❌ | ✅ |
| SQLite schema breaking | ❌ | ✅ + migration |
| llama.cpp binary update | ❌ | ✅ |

### runtimeVersion compatibility

Com `policy: appVersion`:
- OTA só entrega a updates com **mesmo** `expo.version`
- Bump `0.1.0` → `0.2.0` requer nova store build

---

## 5. Modelos IA — download OTA

Modelos **não** incluídos no APK (NFR-PERF-004) — download na primeira execução ou actualização.

### Manifest de modelos

```typescript
// packages/llm-runtime/src/domain/model-manifest.ts
export interface ModelManifest {
  id: string;
  version: string;           // semver modelo
  format: 'gguf';
  quant: 'Q4_K_M' | 'Q4_K_S';
  sizeBytes: number;
  sha256: string;
  minAppVersion: string;     // semver app compatível
  downloadUrl: string;
  fallbackUrl?: string;
}

export const DEFAULT_LLM_MANIFEST: ModelManifest = {
  id: 'qwen3-4b-instruct',
  version: '1.0.0',
  format: 'gguf',
  quant: 'Q4_K_M',
  sizeBytes: 2_500_000_000,
  sha256: 'abc123...',
  minAppVersion: '0.1.0',
  downloadUrl: 'https://cdn.cognilearn.app/models/qwen3-4b-q4_k_m-v1.0.0.gguf',
};
```

### Fluxo download

```mermaid
sequenceDiagram
    participant App
    participant CDN
    participant FS as Local FS

    App->>App: Check model installed + sha256
    alt Missing or outdated
        App->>App: Show download UI (WiFi preferred)
        App->>CDN: GET model (range requests)
        CDN-->>App: chunks
        App->>FS: Write temp file
        App->>App: Verify sha256
        App->>FS: Move to models/
        App->>App: Register in SQLite model_registry
    end
    App->>App: Load llama.cpp
```

### Implementação referência

```typescript
// apps/mobile/src/platform/models/ModelDownloadService.ts
export class ModelDownloadService {
  async ensureModel(manifest: ModelManifest): Promise<LocalModelPath> {
    const existing = await this.registry.get(manifest.id);
    if (existing?.sha256 === manifest.sha256) {
      return existing.path;
    }

    await this.downloadWithProgress(manifest, {
      onProgress: (pct) => this.events.emit('ModelDownloadProgress', { pct }),
      wifiOnly: true,
    });

    const hash = await sha256File(manifest.localPath);
    if (hash !== manifest.sha256) {
      throw new ModelIntegrityError(manifest.id);
    }

    await this.registry.upsert({ ...manifest, path: manifest.localPath });
    return manifest.localPath;
  }
}
```

### Actualização de modelo

| Evento | Acção |
|--------|-------|
| Nova quantização | Novo manifest.version; download opcional |
| Security patch modelo | Force update se `critical: true` |
| Incompatível app | `minAppVersion` block + store update CTA |

```bash
# Publicar novo modelo
aws s3 cp qwen3-4b-q4_k_m-v1.1.0.gguf s3://cdn/models/
# Actualizar manifest remoto (JSON estático)
curl https://cdn.cognilearn.app/models/manifest.json
```

---

## 6. Embedding model

| Estratégia MVP | Detalhe |
|----------------|---------|
| Bundled | bge-small-en-v1.5 ~30MB no APK |
| OTA update | Possível se < 50MB total delta |
| Path | `assets/models/embeddings/` |

Bump embedding model = **store release** (native ONNX/TFLite bindings).

---

## 7. Knowledge Packs OTA

Knowledge Packs são **artefactos independentes** (M10) — semver próprio.

### manifest.json

```json
{
  "id": "english-mvp",
  "version": "1.2.0",
  "minAppVersion": "0.1.0",
  "checksum": "sha256:...",
  "conceptCount": 300,
  "downloadUrl": "https://cdn.cognilearn.app/packs/english-mvp-1.2.0.clpack"
}
```

### Ciclo de actualização

```mermaid
flowchart TD
    A[Remote catalog fetch] --> B{WiFi + user consent?}
    B -->|Sim| C[Download .clpack]
    C --> D[Validate checksum + semver]
    D --> E[Import via content-engine]
    E --> F[Re-index RAG embeddings]
    F --> G[Notify UI: pack updated]
    B -->|Não| H[Defer — badge available]
```

### Semver diff rules

| Diff | Comportamento |
|------|---------------|
| PATCH | Auto-import se setting enabled |
| MINOR | Prompt user — novos conceitos |
| MAJOR | Explicit consent — breaking graph |

---

## 8. Offline-first guarantees

| Actualização | Requer rede | Funciona offline após |
|--------------|-------------|----------------------|
| OTA JS | Sim (once) | ✅ até próximo OTA |
| Modelo LLM | Sim (once) | ✅ permanente local |
| Knowledge Pack | Sim (once) | ✅ permanente local |
| Store app | Sim | ✅ |

**Regra:** Nunca bloquear sessão por falta de update — degradar gracefully.

---

## 9. Update check UX

```typescript
// apps/mobile/src/ui/updates/UpdateChecker.tsx
export function useUpdateChecker() {
  useEffect(() => {
    async function check() {
      const ota = await Updates.checkForUpdateAsync();
      if (ota.isAvailable) {
        await Updates.fetchUpdateAsync();
        // Prompt reload on next session boundary
      }

      const modelUpdate = await modelService.checkRemoteManifest();
      if (modelUpdate) showModelUpdateBanner(modelUpdate);

      const packs = await packCatalog.checkUpdates();
      if (packs.length) showPackUpdateBadge(packs);
    }
    if (NetInfo.isConnected) check();
  }, []);
}
```

| Prioridade banner | Tipo |
|-------------------|------|
| P0 | Security patch modelo |
| P1 | OTA crash fix |
| P2 | Knowledge pack minor |
| P3 | Modelo optimizado |

---

## 10. CDN e hosting

| Asset | Host | Cache |
|-------|------|-------|
| models/*.gguf | S3 + CloudFront | immutable |
| packs/*.clpack | S3 + CloudFront | versioned |
| models/manifest.json | S3 | max-age 300 |
| packs/catalog.json | S3 | max-age 600 |

### Integrity

- SHA256 verify always
- HTTPS only
- Certificate pinning (P2 backlog)

---

## 11. Comandos operacionais

```bash
# OTA staging
cd apps/mobile && eas update --channel staging

# OTA production
eas update --channel production

# Rollback OTA
eas update:rollback --channel production

# List updates
eas update:list --channel production

# Upload modelo (ops)
aws s3 cp model.gguf s3://cognilearn-cdn/models/ --acl public-read

# Validar pack localmente
pnpm --filter @cognilearn/content-engine run validate-pack ./packs/english-mvp
```

---

## 12. CI gates updates

| Check | Quando |
|-------|--------|
| OTA bundle size < 50MB | ota-patch.yml |
| manifest.json schema valid | PR packs |
| minAppVersion ≤ current | PR packs |
| sha256 matches file | Upload script |

---

## 13. Critérios de aceite

| ID | Critério |
|----|----------|
| AC-M12-03-01 | Expo Updates configurado production channel |
| AC-M12-03-02 | ModelManifest TS + sha256 verify |
| AC-M12-03-03 | Modelo fora do APK |
| AC-M12-03-04 | Knowledge pack semver diff rules |
| AC-M12-03-05 | OTA rollback documentado |
| AC-M12-03-06 | WiFi-only default model download |

---

## 14. Estratégia de Cache de Assets

| Asset | Cache local | Invalidação |
|-------|-------------|-------------|
| OTA bundle JS | Expo Updates cache | runtimeVersion bump |
| GGUF modelo | `FileSystem.documentDirectory/models/` | manifest.version change |
| Knowledge Pack | SQLite + files | pack semver major |
| Embeddings | Pack directory | embeddingsHash change |
| Ícones UI | Metro bundle | App version |

### Política de limpeza

```typescript
interface CachePolicy {
  maxModelStorageMb: number;      // default 4096 (1 modelo)
  maxPackStorageMb: number;       // default 2048
  evictLruWhenFull: boolean;      // true
  keepActivePackAlways: boolean;  // true
}
```

---

## 15. Fluxo de Actualização do Modelo LLM

```mermaid
sequenceDiagram
    participant App as apps/mobile
    participant MM as ModelManager
    participant CDN as CDN estático
    participant FS as Filesystem

    App->>MM: checkForUpdates()
    MM->>CDN: GET model-manifest.json
    CDN-->>MM: { version, url, sha256 }
    alt nova versão + WiFi
        MM->>CDN: download GGUF
        MM->>FS: write temp file
        MM->>MM: verify sha256
        MM->>FS: atomic rename
        MM->>App: emit ModelUpdated
    else sem rede ou celular
        MM-->>App: skip silently
    end
```

---

## 16. Knowledge Pack Update UX

| Cenário | UI | Acção backend |
|---------|-----|---------------|
| PATCH disponível | Toast discreto | Auto-download background |
| MINOR disponível | Banner Dashboard | User tap → download |
| MAJOR disponível | Modal confirmação | Pode resetar mastery parcial |
| Download falhou | Retry + offline queue | Resume partial download |
| Espaço insuficiente | Alert + link Settings | Sugerir remover pack inactivo |

---

## 17. Compatibilidade OTA vs Native

| Mudança | Canal | Requer store release |
|---------|-------|---------------------|
| Fix JS/React | OTA | Não |
| Novo ecrã | OTA | Não |
| Alteração llama.cpp | Native | Sim |
| Nova permissão Android | Native | Sim |
| Expo SDK major bump | Native | Sim |
| SQLite schema breaking | OTA + migration | Não (com migração) |

---

## 18. Frequência de Updates Recomendada

| Tipo | Frequência | Canal |
|------|------------|-------|
| Hotfix crítico | Imediato | production OTA |
| Bugfix batch | Semanal | production OTA |
| Feature minor | Quinzenal | staging → production |
| Pack content | Mensal | CDN + in-app |
| Modelo LLM | Trimestral | CDN (opt-in download) |
| Native release | Mensal/bimestral | App Store / Play |

---

*Atualizado: Junho 2026*
