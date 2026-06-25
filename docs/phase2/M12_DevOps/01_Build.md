# M12 — Build com Turborepo

> **Documento:** 01_Build.md  
> **Módulo:** M12 DevOps  
> **Alinhamento:** Part 2 `02_Monorepo.md`

---

## 1. Objetivo e Escopo

Documentar a **configuração de build** do monorepo CogniLearn OS com **Turborepo + pnpm**: pipeline de tasks, cache, project references TypeScript, filtros e integração CI.

---

## 2. Visão geral

```
pnpm install
    ↓
turbo build (^build dependency graph)
    ↓
packages/*/dist/  +  apps/mobile/.expo/
    ↓
turbo test | lint | typecheck
```

| Benefício Turborepo | CogniLearn OS |
|---------------------|---------------|
| Cache local/remoto | Rebuild só pacotes alterados |
| Grafo `dependsOn` | learning-engine rebuild se memory muda |
| Paralelismo | 12 pacotes test em matrix CI |
| Determinismo | Mesma ordem dev = CI |

---

## 3. Workspaces pnpm

```yaml
# pnpm-workspace.yaml
packages:
  - "apps/*"
  - "packages/*"
  - "tooling/*"
  - "tools/*"
```

### Naming convention

| Tipo | Pattern | Exemplo |
|------|---------|---------|
| App | `@cognilearn/mobile` | apps/mobile |
| Engine | `@cognilearn/<engine>` | @cognilearn/memory-engine |
| Tooling | `@cognilearn/eslint-config` | tooling/eslint-config |
| Tools | `@cognilearn/benchmarks` | tools/benchmarks |

---

## 4. turbo.json completo

```json
{
  "$schema": "https://turbo.build/schema.json",
  "globalDependencies": [
    "tsconfig.base.json",
    "pnpm-lock.yaml",
    ".env.example"
  ],
  "globalEnv": [
    "NODE_ENV",
    "CI"
  ],
  "pipeline": {
    "build": {
      "dependsOn": ["^build"],
      "outputs": ["dist/**", ".expo/**"],
      "env": ["EXPO_PUBLIC_*"]
    },
    "dev": {
      "dependsOn": ["^build"],
      "cache": false,
      "persistent": true
    },
    "lint": {
      "outputs": [],
      "dependsOn": ["^build"]
    },
    "lint:boundaries": {
      "outputs": [],
      "cache": true
    },
    "typecheck": {
      "dependsOn": ["^build"],
      "outputs": []
    },
    "test": {
      "dependsOn": ["^build"],
      "outputs": ["coverage/**"],
      "cache": true
    },
    "test:integration": {
      "dependsOn": ["build"],
      "outputs": [],
      "cache": false
    },
    "test:e2e": {
      "dependsOn": ["build"],
      "outputs": ["e2e/results/**"],
      "cache": false
    },
    "benchmark": {
      "dependsOn": ["build"],
      "cache": false,
      "env": ["LLM_MODEL_PATH", "BENCH_DEVICE_PROFILE"]
    },
    "coverage:check": {
      "dependsOn": ["test"],
      "cache": false
    },
    "format:check": {
      "outputs": []
    }
  }
}
```

---

## 5. package.json raiz

```json
{
  "name": "cognilearn-os",
  "version": "0.1.0-mvp",
  "private": true,
  "packageManager": "pnpm@9.12.0",
  "scripts": {
    "build": "turbo run build",
    "dev": "turbo run dev --filter=@cognilearn/mobile",
    "lint": "turbo run lint",
    "lint:boundaries": "depcruise packages apps --config tooling/dependency-cruiser/.dependency-cruiser.cjs",
    "typecheck": "turbo run typecheck",
    "test": "turbo run test",
    "test:unit": "vitest run --workspace",
    "test:integration": "vitest run --config tools/integration/vitest.config.ts",
    "coverage:check": "tsx tools/quality/coverage-check.ts",
    "format:check": "prettier --check \"**/*.{ts,tsx,json,md}\"",
    "format": "prettier --write \"**/*.{ts,tsx,json,md}\"",
    "benchmark": "turbo run benchmark --filter=@cognilearn/benchmarks",
    "acceptance:report": "tsx tools/quality/acceptance-report.ts"
  },
  "devDependencies": {
    "turbo": "^2.3.0",
    "typescript": "^5.6.0",
    "vitest": "^2.1.0",
    "prettier": "^3.3.0",
    "tsx": "^4.19.0"
  }
}
```

---

## 6. TypeScript project references

```json
// tsconfig.base.json (excerpt)
{
  "compilerOptions": {
    "strict": true,
    "noUncheckedIndexedAccess": true,
    "exactOptionalPropertyTypes": true,
    "composite": true,
    "declaration": true,
    "declarationMap": true,
    "moduleResolution": "bundler",
    "target": "ES2022",
    "module": "ESNext"
  }
}
```

```json
// packages/memory-engine/tsconfig.json
{
  "extends": "../../tsconfig.base.json",
  "compilerOptions": {
    "outDir": "dist",
    "rootDir": "src"
  },
  "references": [
    { "path": "../shared" }
  ],
  "include": ["src/**/*"]
}
```

### Ordem de build

```
shared → llm-runtime, content-engine
       → memory-engine, digital-twin
       → rag-engine, analytics-engine
       → planner, teacher, examiner, reflection
       → learning-engine
       → apps/mobile
```

---

## 7. Build por pacote engine

```json
// packages/memory-engine/package.json
{
  "name": "@cognilearn/memory-engine",
  "version": "0.0.0",
  "private": true,
  "main": "./dist/index.js",
  "types": "./dist/index.d.ts",
  "exports": {
    ".": {
      "types": "./dist/index.d.ts",
      "default": "./dist/index.js"
    }
  },
  "scripts": {
    "build": "tsc -p tsconfig.json",
    "dev": "tsc -p tsconfig.json --watch",
    "test": "vitest run",
    "test:integration": "vitest run --config vitest.integration.config.ts",
    "lint": "eslint src/",
    "typecheck": "tsc --noEmit"
  },
  "dependencies": {
    "@cognilearn/shared": "workspace:*"
  }
}
```

---

## 8. Build mobile (Expo)

```json
// apps/mobile/package.json (excerpt)
{
  "name": "@cognilearn/mobile",
  "scripts": {
    "build": "expo export --platform android --platform ios",
    "dev": "expo start",
    "android": "expo run:android",
    "ios": "expo run:ios",
    "typecheck": "tsc --noEmit"
  },
  "dependencies": {
    "@cognilearn/learning-engine": "workspace:*",
    "@cognilearn/analytics-engine": "workspace:*",
    "@cognilearn/memory-engine": "workspace:*"
  }
}
```

### Metro monorepo config

```javascript
// apps/mobile/metro.config.js
const { getDefaultConfig } = require('expo/metro-config');
const path = require('path');

const projectRoot = __dirname;
const monorepoRoot = path.resolve(projectRoot, '../..');

const config = getDefaultConfig(projectRoot);
config.watchFolders = [monorepoRoot];
config.resolver.nodeModulesPaths = [
  path.resolve(projectRoot, 'node_modules'),
  path.resolve(monorepoRoot, 'node_modules'),
];

module.exports = config;
```

---

## 9. Comandos Turborepo

```bash
# Build tudo
pnpm turbo build

# Build mobile + dependências (^build)
pnpm turbo build --filter=@cognilearn/mobile

# Apenas pacotes alterados desde main
pnpm turbo build --filter=...[origin/main]

# Paralelo com concurrency
pnpm turbo test --concurrency=4

# Forçar sem cache
pnpm turbo build --force

# Dry run — ver grafo
pnpm turbo build --dry-run

# Remote cache (opcional Vercel)
export TURBO_TOKEN=...
export TURBO_TEAM=...
pnpm turbo build
```

---

## 10. Cache strategy

| Task | Cache | Motivo |
|------|-------|--------|
| build | ✅ | outputs dist/ |
| test | ✅ | outputs coverage |
| lint | ✅ | inputs src/ |
| test:integration | ❌ | stateful DB |
| test:e2e | ❌ | emulator |
| benchmark | ❌ | modelo externo |

### Remote cache (opcional)

```yaml
# .github/workflows/ci.yml
env:
  TURBO_TOKEN: ${{ secrets.TURBO_TOKEN }}
  TURBO_TEAM: ${{ vars.TURBO_TEAM }}
```

---

## 11. dependency-cruiser

```javascript
// tooling/dependency-cruiser/.dependency-cruiser.cjs (excerpt)
module.exports = {
  forbidden: [
    {
      name: 'domain-no-infrastructure',
      severity: 'error',
      from: { path: '^packages/[^/]+/src/domain' },
      to: { path: '^packages/[^/]+/src/infrastructure' },
    },
    {
      name: 'no-cross-engine-infra',
      severity: 'error',
      from: { path: '^packages/([^/]+)/' },
      to: {
        path: '^packages/(?!\\1)[^/]+/src/infrastructure',
        pathNot: ['^packages/shared'],
      },
    },
  ],
};
```

```bash
pnpm lint:boundaries
# CI gate — bloqueia merge se violação
```

---

## 12. CI build job

```yaml
# .github/workflows/ci.yml
build:
  runs-on: ubuntu-latest
  needs: [lint, typecheck, unit-test, integration-test]
  steps:
    - uses: actions/checkout@v4
    - uses: pnpm/action-setup@v4
      with:
        version: 9
    - uses: actions/setup-node@v4
      with:
        node-version: 20
        cache: pnpm
    - run: pnpm install --frozen-lockfile
    - run: pnpm turbo build
    - uses: actions/upload-artifact@v4
      with:
        name: build-output
        path: |
          packages/*/dist
          apps/mobile/dist
```

---

## 13. Troubleshooting build

| Erro | Causa | Fix |
|------|-------|-----|
| TS6305 output not built | references order | `pnpm turbo build --filter=...` |
| Metro can't resolve @cognilearn/* | watchFolders | metro.config.js |
| Stale dist | cache | `--force` |
| OOM tsc | parallel | `--concurrency=2` |
| Expo prebuild fail | native module | `npx expo prebuild --clean` |

---

## 14. Critérios de aceite

| ID | Critério |
|----|----------|
| AC-M12-01-01 | turbo.json pipeline completo |
| AC-M12-01-02 | 12 engines buildam via turbo |
| AC-M12-01-03 | dependency-cruiser em CI |
| AC-M12-01-04 | Metro resolve workspace packages |
| AC-M12-01-05 | Remote cache documentado |

*Atualizado: Junho 2026*
