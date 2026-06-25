# Pack Node.js — Fundamentos

> **packId:** `nodejs-fundamentals`  
> **Versão alvo:** 0.8.0  
> **Conceitos:** ~70  
> **Nível:** Iniciante → Intermédio  
> **Runtime alvo:** Node.js 20 LTS  
> **Produto:** Framework / futuro app programação

---

## 1. Objetivo e Escopo

Especificar o **Knowledge Pack Node.js Fundamentals** para ensino offline de JavaScript server-side com Node.js 20 LTS. Cobre módulos core, async, HTTP, ficheiros, npm e padrões essenciais — com perfil RAG `code_heavy` para priorizar snippets executáveis.

### Entregáveis

- Schema `manifest.json` completo
- Grafo ~70 conceitos em 7 domínios
- Chunks com código comentado
- Progressão L1 (syntax) → L5 (production patterns)

---

## 2. manifest.json — nodejs-fundamentals 0.8.0

```json
{
  "schemaVersion": 1,
  "packId": "nodejs-fundamentals",
  "version": "0.8.0",
  "title": "Node.js Fundamentals",
  "description": "Fundamentos de Node.js 20 LTS — runtime, módulos, async, HTTP, filesystem e npm",
  "language": "en",
  "targetAudience": "pt-BR",
  "embeddingModel": "bge-small-en-v1.5",
  "embeddingDimensions": 384,
  "contentHash": "sha256:node08content...",
  "embeddingsHash": "sha256:node08embed...",
  "curriculumHash": "sha256:node08curr...",
  "conceptCount": 70,
  "documentCount": 28,
  "chunkCount": 280,
  "estimatedHours": 35,
  "minAppVersion": "1.2.0",
  "createdAt": "2026-01-10T00:00:00Z",
  "updatedAt": "2026-02-01T00:00:00Z",
  "author": "CogniLearn Content Team",
  "license": "CC-BY-SA-4.0",
  "tags": ["nodejs", "javascript", "backend", "programming"],
  "rankingProfile": "code_heavy",
  "chunkingDefaults": {
    "strategy": "semantic",
    "maxChunkTokens": 480,
    "overlapTokens": 48
  },
  "metadata": {
    "nodeVersion": "20.x LTS",
    "moduleSystem": ["commonjs", "esm"],
    "primarySkill": "programming",
    "prerequisitePacks": []
  }
}
```

---

## 3. Domínios Curriculares

| Domínio | Conceitos | Nível | difficultyBase médio |
|---------|-----------|-------|---------------------|
| runtime-basics | 10 | L1 | 0.20 |
| modules-packages | 12 | L1–L2 | 0.28 |
| async-programming | 14 | L2–L3 | 0.42 |
| http-networking | 12 | L2–L3 | 0.45 |
| filesystem-streams | 10 | L2–L3 | 0.40 |
| npm-tooling | 8 | L1–L2 | 0.25 |
| patterns-best-practices | 14 | L3–L5 | 0.55 |
| **Total** | **70** | | **0.36** |

---

## 4. Grafo Curricular

```mermaid
graph TD
    subgraph Runtime["runtime-basics"]
        RT[node-runtime-overview]
        REPL[node-repl-console]
        PROC[process-env-argv]
        EV[event-loop-basics]
        PH[process-nextTick-vs-setImmediate]
    end

    subgraph Modules["modules-packages"]
        CJS[commonjs-require-exports]
        ESM[es-modules-import-export]
        PATH[module-resolution-path]
        CORE[core-modules-overview]
        PKG[package-json-basics]
    end

    subgraph Async["async-programming"]
        CB[callbacks-pattern]
        ERR[error-first-callbacks]
        PROM[promises-fundamentals]
        ASYNC[async-await]
        PAR[parallel-vs-series]
        EVTEM[event-emitter-pattern]
    end

    subgraph HTTP["http-networking"]
        HSRV[http-create-server]
        REQ[request-response-objects]
        RTG[routing-basics]
        MID[middleware-concept]
        FETCH[fetch-api-node]
        HTTPS[https-tls-basics]
    end

    subgraph FS["filesystem-streams"]
        READ[fs-read-write-sync-async]
        STR[streams-readable-writable]
        PIPE[pipe-transform-streams]
        PATHM[path-module]
        BUF[buffers-encoding]
    end

    subgraph NPM["npm-tooling"]
        NPMI[npm-install-scripts]
        LOCK[package-lock-semver]
        NPX[npx-execution]
        SCR[npm-scripts-lifecycle]
    end

    subgraph Patterns["patterns-best-practices"]
        ENV[dotenv-configuration]
        LOG[logging-pino-winston]
        TEST[testing-node-test-runner]
        LINT[eslint-prettier-setup]
        GRAC[graceful-shutdown]
        SEC[security-headers-validation]
        PERF[performance-profiling]
        REST[rest-api-design-basics]
    end

    RT --> REPL
    RT --> PROC
    RT --> EV
    EV --> PH
    RT --> CJS
    CJS --> ESM
    CJS --> CORE
    PKG --> NPMI
    NPMI --> LOCK
    EV --> CB
    CB --> ERR
    ERR --> PROM
    PROM --> ASYNC
    ASYNC --> PAR
    CORE --> EVTEM
    CORE --> HSRV
    HSRV --> REQ
    REQ --> RTG
    RTG --> MID
    HSRV --> FETCH
    CORE --> READ
    READ --> STR
    STR --> PIPE
    CORE --> PATHM
    READ --> BUF
    ASYNC --> HSRV
    PKG --> SCR
    SCR --> NPX
    MID --> REST
    REST --> ENV
    ENV --> LOG
    LOG --> TEST
    TEST --> GRAC
    GRAC --> SEC
    SEC --> PERF
```

---

## 5. Catálogo de Conceitos (70)

### 5.1 runtime-basics (10)

| id | title | level | difficultyBase | estimatedMinutes |
|----|-------|-------|----------------|------------------|
| node-runtime-overview | Node.js Runtime Overview | L1 | 0.15 | 25 |
| node-vs-browser | Node vs Browser JavaScript | L1 | 0.18 | 20 |
| node-repl-console | REPL and Console | L1 | 0.15 | 15 |
| process-env-argv | process.env and argv | L1 | 0.20 | 20 |
| event-loop-basics | Event Loop Fundamentals | L2 | 0.35 | 30 |
| call-stack-queue | Call Stack and Callback Queue | L2 | 0.38 | 25 |
| process-nextTick-vs-setImmediate | nextTick vs setImmediate | L3 | 0.48 | 25 |
| libuv-overview | libuv and Thread Pool | L3 | 0.45 | 20 |
| node-versions-lts | Node Versions and LTS | L1 | 0.18 | 15 |
| running-node-scripts | Running .js Scripts | L1 | 0.15 | 15 |

### 5.2 modules-packages (12)

| id | title | level | difficultyBase |
|----|-------|-------|----------------|
| commonjs-require-exports | CommonJS require/exports | L1 | 0.22 |
| module-exports-vs-exports | module.exports vs exports | L1 | 0.25 |
| es-modules-import-export | ES Modules import/export | L2 | 0.30 |
| esm-vs-commonjs-interop | ESM/CJS Interoperability | L3 | 0.42 |
| module-resolution-path | Module Resolution Algorithm | L2 | 0.35 |
| core-modules-overview | Core Modules Overview | L1 | 0.22 |
| npm-scope-packages | Scoped Packages (@org/pkg) | L2 | 0.28 |
| package-json-basics | package.json Structure | L1 | 0.20 |
| package-json-fields | main, type, exports fields | L2 | 0.32 |
| node-modules-structure | node_modules Layout | L2 | 0.28 |
| creating-local-package | Creating a Local Package | L2 | 0.30 |
| monorepo-intro | Monorepo Concepts (intro) | L3 | 0.40 |

### 5.3 async-programming (14)

| id | title | level | difficultyBase |
|----|-------|-------|----------------|
| callbacks-pattern | Callback Pattern | L2 | 0.30 |
| error-first-callbacks | Error-First Callbacks | L2 | 0.32 |
| callback-hell-refactor | Callback Hell and Refactoring | L2 | 0.35 |
| promises-fundamentals | Promises Fundamentals | L2 | 0.35 |
| promise-chaining | Promise Chaining | L2 | 0.38 |
| promise-all-race | Promise.all / allSettled / race | L3 | 0.42 |
| async-await | async/await Syntax | L2 | 0.38 |
| async-error-handling | try/catch with async/await | L2 | 0.40 |
| parallel-vs-series | Parallel vs Serial Execution | L3 | 0.45 |
| event-emitter-pattern | EventEmitter Pattern | L2 | 0.38 |
| event-emitter-error-events | Error Events | L3 | 0.42 |
| timers-setTimeout-setInterval | Timers API | L2 | 0.28 |
| microtasks-macrotasks | Microtasks vs Macrotasks | L3 | 0.48 |
| async-antipatterns | Common Async Antipatterns | L3 | 0.50 |

### 5.4 http-networking (12)

| id | title | level | difficultyBase |
|----|-------|-------|----------------|
| http-create-server | http.createServer | L2 | 0.35 |
| request-response-objects | req/res Objects | L2 | 0.38 |
| http-methods-status-codes | HTTP Methods and Status Codes | L2 | 0.32 |
| routing-basics | Manual Routing | L2 | 0.40 |
| middleware-concept | Middleware Pattern | L3 | 0.45 |
| url-query-params | URL and Query Parsing | L2 | 0.35 |
| fetch-api-node | fetch in Node 20+ | L2 | 0.38 |
| http-client-requests | http.request / axios intro | L3 | 0.42 |
| https-tls-basics | HTTPS and TLS Basics | L3 | 0.45 |
| cors-basics | CORS in Node APIs | L3 | 0.42 |
| json-request-body | Parsing JSON Body | L2 | 0.38 |
| rest-api-design-basics | REST API Design Basics | L3 | 0.48 |

### 5.5 filesystem-streams (10)

| id | title | level | difficultyBase |
|----|-------|-------|----------------|
| fs-read-write-sync-async | fs read/write sync vs async | L2 | 0.35 |
| fs-promises-api | fs/promises API | L2 | 0.38 |
| path-module | path Module | L1 | 0.25 |
| buffers-encoding | Buffers and Encoding | L2 | 0.38 |
| streams-readable-writable | Readable/Writable Streams | L3 | 0.45 |
| pipe-transform-streams | pipe and Transform | L3 | 0.48 |
| stream-backpressure | Backpressure Handling | L4 | 0.55 |
| file-watching | fs.watch Basics | L3 | 0.42 |
| working-directories | __dirname and import.meta.url | L2 | 0.32 |
| temp-files-cleanup | Temp Files and Cleanup | L3 | 0.40 |

### 5.6 npm-tooling (8)

| id | title | level | difficultyBase |
|----|-------|-------|----------------|
| npm-install-scripts | npm install | L1 | 0.18 |
| package-lock-semver | package-lock and Semver | L2 | 0.28 |
| npm-scripts-lifecycle | npm scripts | L1 | 0.22 |
| npx-execution | npx Execution | L1 | 0.20 |
| dev-vs-prod-deps | devDependencies vs dependencies | L2 | 0.25 |
| npm-audit-security | npm audit | L2 | 0.30 |
| publishing-intro | Publishing Packages (intro) | L3 | 0.38 |
| node-version-managers | nvm/fnm Version Managers | L1 | 0.20 |

### 5.7 patterns-best-practices (14)

| id | title | level | difficultyBase |
|----|-------|-------|----------------|
| dotenv-configuration | Environment Configuration | L2 | 0.32 |
| logging-pino-winston | Logging with pino/winston | L3 | 0.40 |
| testing-node-test-runner | Node Test Runner | L3 | 0.42 |
| eslint-prettier-setup | ESLint + Prettier | L2 | 0.30 |
| graceful-shutdown | Graceful Shutdown | L4 | 0.52 |
| security-headers-validation | Security Headers and Input Validation | L3 | 0.48 |
| performance-profiling | Performance Profiling | L4 | 0.55 |
| error-handling-middleware | Centralized Error Handling | L3 | 0.45 |
| project-structure | Project Folder Structure | L2 | 0.30 |
| dependency-injection-intro | DI Pattern (intro) | L4 | 0.50 |
| cluster-module-intro | cluster Module (intro) | L4 | 0.52 |
| worker-threads-intro | worker_threads (intro) | L4 | 0.55 |
| debugging-node | Debugging with --inspect | L2 | 0.35 |
| production-checklist | Production Readiness Checklist | L5 | 0.58 |

---

## 6. Progressão de Dificuldade L1 → L5

### 6.1 Tabela por nível

| Nível | Label | Conceitos | difficultyBase | Horas | Competências |
|-------|-------|-----------|----------------|-------|--------------|
| L1 | Beginner | 18 | 0.15–0.25 | 6h | REPL, scripts, CJS, npm |
| L2 | Elementary | 22 | 0.25–0.38 | 10h | Promises, HTTP básico, fs |
| L3 | Intermediate | 20 | 0.38–0.48 | 12h | Streams, middleware, patterns |
| L4 | Advanced | 7 | 0.48–0.55 | 5h | Graceful shutdown, workers |
| L5 | Production | 3 | 0.55–0.58 | 2h | Checklist produção |

### 6.2 Sequência pedagógica recomendada

| Semana | Foco | Conceitos chave | mastery alvo |
|--------|------|-----------------|--------------|
| 1 | Runtime + Modules | node-runtime, CJS, package.json | 75% |
| 2 | Async foundations | callbacks → promises → async/await | 70% |
| 3 | HTTP server | createServer, routing, JSON body | 70% |
| 4 | Filesystem + Streams | fs/promises, streams, pipe | 65% |
| 5 | Patterns | middleware, REST, dotenv, logging | 70% |
| 6 | Production intro | testing, graceful shutdown, checklist | 60% |

### 6.3 Matriz dificuldade × tipo exercício

| Exercício | L1–L2 multiplier | L3+ multiplier |
|-----------|-----------------|----------------|
| Code completion | 0.9 | 1.0 |
| Debug output prediction | 1.0 | 1.2 |
| Refactor callback→async | — | 1.15 |
| Build mini API | — | 1.3 |
| Stream pipeline design | — | 1.35 |

---

## 7. Chunks de Exemplo

### 7.1 Chunk código — async/await

**chunkId:** `doc-async-await#0002`

```json
{
  "chunkId": "doc-async-await#0002",
  "documentId": "doc-async-await",
  "sequence": 2,
  "text": "## async/await — Reading Files\n\n```javascript\nconst fs = require('fs/promises');\n\nasync function readConfig(path) {\n  try {\n    const content = await fs.readFile(path, 'utf-8');\n    return JSON.parse(content);\n  } catch (err) {\n    if (err.code === 'ENOENT') {\n      console.error('Config file not found:', path);\n      return null;\n    }\n    throw err; // re-throw unexpected errors\n  }\n}\n\n// Usage\nreadConfig('./config.json').then(console.log);\n```\n\n**Key points:**\n- `async` functions always return a Promise\n- Use `try/catch` instead of `.catch()` chains\n- Check `err.code` for filesystem errors\n\n> **PT:** `await` pausa apenas dentro de funções `async` — não bloqueia a thread principal.",
  "metadata": {
    "conceptIds": ["async-await", "async-error-handling", "fs-promises-api"],
    "domain": "async-programming",
    "level": "L2",
    "difficulty": 0.40,
    "contentType": "example",
    "hasCodeBlock": true,
    "language": "en"
  },
  "tokenEstimate": 310
}
```

### 7.2 Chunk explicativo — event loop

**chunkId:** `doc-event-loop#0001`

```json
{
  "chunkId": "doc-event-loop#0001",
  "documentId": "doc-event-loop",
  "sequence": 1,
  "text": "## Event Loop — Phases\n\nNode.js event loop phases (simplified):\n\n1. **timers** — setTimeout, setInterval callbacks\n2. **pending callbacks** — I/O callbacks deferred\n3. **idle, prepare** — internal\n4. **poll** — retrieve new I/O events\n5. **check** — setImmediate callbacks\n6. **close callbacks** — e.g. socket.on('close')\n\n```javascript\nconsole.log('1');\nsetTimeout(() => console.log('2'), 0);\nPromise.resolve().then(() => console.log('3'));\nprocess.nextTick(() => console.log('4'));\nconsole.log('5');\n// Output: 1, 5, 4, 3, 2\n```\n\n**Order:** sync → nextTick → microtasks (Promises) → macrotasks (timers)",
  "metadata": {
    "conceptIds": ["event-loop-basics", "microtasks-macrotasks", "process-nextTick-vs-setImmediate"],
    "domain": "runtime-basics",
    "level": "L3",
    "difficulty": 0.48,
    "contentType": "explanation",
    "hasCodeBlock": true
  },
  "tokenEstimate": 295
}
```

### 7.3 Chunk exercício — HTTP routing

**chunkId:** `doc-http-server#0004`

```json
{
  "chunkId": "doc-http-server#0004",
  "documentId": "doc-http-server",
  "sequence": 4,
  "text": "## Exercise: Build a Router\n\nImplement a minimal router for `GET /users/:id`:\n\n```javascript\nconst http = require('http');\nconst url = require('url');\n\nconst server = http.createServer((req, res) => {\n  const parsed = url.parse(req.url, true);\n  // TODO: match GET /users/:id\n  // Return JSON { id, name } or 404\n});\n\nserver.listen(3000);\n```\n\n**Requirements:**\n- Parse `:id` from path\n- Content-Type: application/json\n- 404 for unknown routes\n\n**Solution hint:** Use regex `/^\\/users\\/(\\d+)$/` or split pathname.",
  "metadata": {
    "conceptIds": ["routing-basics", "request-response-objects", "json-request-body"],
    "domain": "http-networking",
    "level": "L2",
    "difficulty": 0.42,
    "contentType": "exercise",
    "hasCodeBlock": true
  },
  "tokenEstimate": 280
}
```

### 7.4 Chunk referência — package.json

**chunkId:** `doc-package-json#0001`

```json
{
  "chunkId": "doc-package-json#0001",
  "documentId": "doc-package-json",
  "sequence": 1,
  "text": "## package.json Essential Fields\n\n| Field | Purpose | Example |\n|-------|---------|--------|\n| name | Package identifier | \"my-api\" |\n| version | Semver version | \"1.0.0\" |\n| type | Module system default | \"module\" or \"commonjs\" |\n| main | Entry point (CJS) | \"index.js\" |\n| exports | Conditional exports | \"./dist/index.js\" |\n| scripts | npm commands | { \"start\": \"node index.js\" } |\n| dependencies | Runtime deps | { \"express\": \"^4.18.0\" } |\n| devDependencies | Dev-only deps | { \"eslint\": \"^8.0.0\" } |\n| engines | Node version constraint | { \"node\": \">=20.0.0\" } |",
  "metadata": {
    "conceptIds": ["package-json-basics", "package-json-fields"],
    "domain": "modules-packages",
    "level": "L1",
    "difficulty": 0.22,
    "contentType": "reference"
  },
  "tokenEstimate": 220
}
```

---

## 8. curriculum.json — Fragmento

```json
{
  "schemaVersion": 1,
  "packId": "nodejs-fundamentals",
  "concepts": [
    {
      "id": "node-runtime-overview",
      "title": "Node.js Runtime Overview",
      "domain": "runtime-basics",
      "level": "L1",
      "importance": 1.0,
      "estimatedMinutes": 25,
      "difficultyBase": 0.15,
      "tags": ["foundation"],
      "documentRefs": ["doc-node-runtime"],
      "unlockPolicy": { "type": "root" }
    },
    {
      "id": "async-await",
      "title": "async/await Syntax",
      "domain": "async-programming",
      "level": "L2",
      "importance": 0.95,
      "estimatedMinutes": 30,
      "difficultyBase": 0.38,
      "tags": ["async", "essential"],
      "documentRefs": ["doc-async-await"],
      "unlockPolicy": { "type": "all_prerequisites", "minMastery": 70 }
    }
  ],
  "edges": [
    { "from": "node-runtime-overview", "to": "commonjs-require-exports", "type": "requires" },
    { "from": "callbacks-pattern", "to": "promises-fundamentals", "type": "requires" },
    { "from": "promises-fundamentals", "to": "async-await", "type": "requires" },
    { "from": "async-await", "to": "http-create-server", "type": "recommends", "weight": 0.8 },
    { "from": "callbacks-pattern", "to": "callback-hell-refactor", "type": "extends" },
    { "from": "commonjs-require-exports", "to": "es-modules-import-export", "type": "contrasts" }
  ]
}
```

---

## 9. Estratégia Chunking code_heavy

| Padrão código | Regra chunk | overlap |
|---------------|-------------|---------|
| Função completa | 1 chunk por função | 48 tokens contexto |
| Ficheiro multi-função | split por export | 64 tokens |
| Exercício + solução | 2 chunks linked | 0 |
| Output prediction | código + pergunta junto | 32 tokens |

---

## 10. Invariantes

| ID | Invariante |
|----|------------|
| INV-M10-NODE-01 | Snippets target Node 20+ API |
| INV-M10-NODE-02 | Chunks code_heavy têm hasCodeBlock: true |
| INV-M10-NODE-03 | async-await requer promises-fundamentals |
| INV-M10-NODE-04 | metadata.nodeVersion declarado no manifest |

---

## 11. Critérios de Aceite

| ID | Critério |
|----|----------|
| AC-M10-03-01 | manifest nodejs-fundamentals 0.8.0 válido |
| AC-M10-03-02 | 70 conceitos em 7 domínios |
| AC-M10-03-03 | Progressão L1→L5 documentada |
| AC-M10-03-04 | ≥60% chunks com código |
| AC-M10-03-05 | rankingProfile code_heavy activo |
| AC-M10-03-06 | Event loop concept com chunk output prediction |
| AC-M10-03-07 | HTTP + REST sequência pedagógica |
| AC-M10-03-08 | Grafo acíclico |
| AC-M10-03-09 | Pack ≤ 10 MB |
| AC-M10-03-10 | engines.node >= 20.0.0 em exemplos |

---

## 12. Referências

- [Node.js 20 Documentation](https://nodejs.org/docs/latest-v20.x/api/)
- [00_README.md](./00_README.md)
- [05_Architecture.md](./05_Architecture.md)

---

*Node.js Fundamentals Pack — backend JavaScript offline com foco em código executável.*
