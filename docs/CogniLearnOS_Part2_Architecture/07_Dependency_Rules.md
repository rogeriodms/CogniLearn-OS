# Regras de Dependência

## Introdução

Este documento define as **regras de dependência** do monorepo CogniLearn OS: que pacotes podem importar quais, como as camadas internas se relacionam e como a **inversão de dependências** (SOLID-D) é aplicada na prática. Estas regras são **enforçadas em CI** via dependency-cruiser e ESLint `import/no-restricted-paths`.

Violar estas regras introduz acoplamento, dificulta testes e compromete a substituibilidade da IA local — princípios fundamentais do sistema.

---

## Princípio Fundamental

> **Dependências apontam para abstrações estáveis (domínio), nunca para detalhes voláteis (infra, UI, frameworks).**

```mermaid
flowchart TB
    UI[UI / apps/mobile] --> APP[Application]
    APP --> DOM[Domain]
    INF[Infrastructure] -.->|implements| DOM
    INF -.->|implements| APP
```

---

## Regras de Camada (Intra-Pacote)

Aplicam-se a **cada** pacote em `packages/`:

| # | Regra | Descrição |
|---|-------|-----------|
| L1 | `domain` não importa nada externo ao domínio | Excepto `@cognilearn/shared` (tipos puros) |
| L2 | `application` importa apenas `domain` e ports | Nunca `infrastructure` |
| L3 | `infrastructure` importa `domain` + libs externas | Drizzle, fs, llama bindings |
| L4 | `index.ts` exporta só application (+ DTOs) | Nunca exportar entities directamente |
| L5 | Testes em `tests/` seguem mesmas regras | Excepto testes de integração em infra |

### Diagrama de Camadas

```mermaid
flowchart BT
    subgraph allowed [Imports Permitidos]
        D[domain]
        A[application]
        I[infrastructure]
    end

    A --> D
    I --> D
    I --> A
```

### Matriz de Imports Intra-Pacote

| De \ Para | domain | application | infrastructure | drizzle | react |
|-----------|--------|-------------|----------------|---------|-------|
| domain | ✅ | ❌ | ❌ | ❌ | ❌ |
| application | ✅ | ✅ | ❌ | ❌ | ❌ |
| infrastructure | ✅ | ✅* | ✅ | ✅ | ❌ |
| tests/unit | ✅ | ✅ | ❌ | ❌ | ❌ |
| tests/integration | ✅ | ✅ | ✅ | ✅ | ❌ |

\* infrastructure pode importar DTOs de application para mappers, mas não use cases.

---

## Regras Inter-Pacote (Monorepo)

### Hierarquia de Dependência

```mermaid
flowchart TB
    MOBILE[apps/mobile]

    subgraph tier3 [Tier 3 — Orquestração]
        LE[learning-engine]
    end

    subgraph tier2 [Tier 2 — Domínio Pedagógico / Cognitivo]
        PL[planner-engine]
        TE[teacher-engine]
        EX[examiner-engine]
        RF[reflection-engine]
        MEM[memory-engine]
        DT[digital-twin]
        AN[analytics-engine]
    end

    subgraph tier1 [Tier 1 — Infra de Conhecimento / IA]
        RAG[rag-engine]
        CE[content-engine]
        LLM[llm-runtime]
    end

    subgraph tier0 [Tier 0 — Kernel]
        SH[shared]
    end

    MOBILE --> tier3
    MOBILE --> tier2
    MOBILE --> tier1
    tier3 --> tier2
    tier3 --> tier1
    tier2 --> tier1
    tier2 --> tier0
    tier1 --> tier0
    tier3 --> tier0
```

### Tabela de Dependências Permitidas

| Pacote | Pode depender de |
|--------|-----------------|
| `shared` | *(nenhum pacote interno)* |
| `llm-runtime` | `shared` |
| `content-engine` | `shared` |
| `rag-engine` | `shared`, `llm-runtime` |
| `memory-engine` | `shared` |
| `planner-engine` | `shared`, `memory-engine`*, `digital-twin`* |
| `teacher-engine` | `shared`, `llm-runtime`, `rag-engine` |
| `examiner-engine` | `shared`, `llm-runtime` |
| `reflection-engine` | `shared` |
| `analytics-engine` | `shared` |
| `digital-twin` | `shared` |
| `learning-engine` | `shared`, engines tier 2 via **ports apenas** |
| `apps/mobile` | **Todos** (composition root) |

\* Apenas interfaces/DTOs expostos em `index.ts` — ver regra P6.

### Dependências PROIBIDAS (Exemplos)

| Import proibido | Razão |
|----------------|-------|
| `memory-engine` → `learning-engine` | Inversão de orquestração |
| `llm-runtime` → `teacher-engine` | IA não conhece pedagogia |
| `rag-engine` → `memory-engine` | Contextos independentes |
| `planner-engine` → `teacher-engine` | Acoplamento lateral |
| `domain/` de outro pacote | Viola bounded context |
| Qualquer pacote → `apps/mobile` | UI é folha da árvore |
| `shared` → qualquer engine | Kernel não acoplado |

---

## Inversão de Dependências (SOLID-D)

### Padrão Port na Application

Quando `learning-engine` precisa de `memory-engine`, **não importa** implementações:

```typescript
// ✅ CORRECTO — learning-engine define a port
// packages/learning-engine/src/application/ports/memory.port.ts

export interface IMemoryPort {
  recordAttempt(cmd: RecordAttemptCommand): Promise<void>;
  getMasterySnapshot(learnerId: string): Promise<MasterySnapshotDto>;
}
```

```typescript
// ✅ CORRECTO — adapter na app mobile ou em infrastructure
// apps/mobile/src/composition/adapters/memory-engine.adapter.ts

export class MemoryEngineAdapter implements IMemoryPort {
  constructor(private readonly recordAttempt: RecordAttemptUseCase) {}
  // ...
}
```

```typescript
// ❌ ERRADO — import directo de outro engine no use case
import { RecordAttemptUseCase } from '@cognilearn/memory-engine/src/application/...';
```

### Quando import de pacote é permitido

| Cenário | Permitido? | Alternativa preferida |
|---------|-----------|----------------------|
| Import de `index.ts` público | ⚠️ Com cuidado | Port + adapter na app |
| Import de tipo/DTO partilhado | ✅ Se em `shared` ou API pública | Mover para `shared` se transversal |
| Import de entity de outro context | ❌ Nunca | ACL + DTO |
| Import de use case concreto | ❌ No domain/application | Composition root |

---

## Regra P6: Integração entre Bounded Contexts

```mermaid
flowchart LR
    subgraph contextA [Context A]
        UC_A[Use Case]
        PORT[Port Interface]
    end

    subgraph contextB [Context B]
        API_B[Public API / index.ts]
    end

    subgraph app [apps/mobile]
        ADAPTER[Adapter]
    end

    UC_A --> PORT
    ADAPTER -.->|implements| PORT
    ADAPTER --> API_B
```

1. Contexto consumidor define **port** (interface).
2. **Adapter** no composition root implementa a port.
3. Adapter chama API pública do contexto fornecedor.
4. DTOs traduzidos via ACL se necessário.

---

## Regras Específicas por Tecnologia

### Drizzle ORM

| Regra | Detalhe |
|-------|---------|
| D1 | Schemas Drizzle só em `infrastructure/persistence/` |
| D2 | Um schema central em `shared` ou pacote `data` se partilhado |
| D3 | Migrações versionadas; nunca SQL raw no domain |
| D4 | `expo-sqlite` driver só em infrastructure / mobile |

### llama.cpp / LLM

| Regra | Detalhe |
|-------|---------|
| AI1 | Bindings nativos só em `llm-runtime/infrastructure/` |
| AI2 | Engines pedagógicos usam `LlmPort`, nunca `llama.cpp` |
| AI3 | `EmbeddingPort` separada de `LlmPort` |
| AI4 | Model path via config injectada, não hardcoded |

### React Native / Expo

| Regra | Detalhe |
|-------|---------|
| RN1 | `react`, `react-native` só em `apps/mobile` |
| RN2 | Engines são **zero React** |
| RN3 | Hooks de dados na UI chamam use cases, não repos |

### Domain Events

| Regra | Detalhe |
|-------|---------|
| E1 | Eventos definidos no publisher (domain) |
| E2 | Subscribers em `application/event-handlers/` |
| E3 | `analytics-engine` nunca publica eventos de domínio pedagógico |
| E4 | Handlers idempotentes (`eventId` dedup) |

---

## Dependency-Cruiser (CI)

Configuração conceptual em `tooling/dependency-cruiser/.dependency-cruiser.cjs`:

```javascript
module.exports = {
  forbidden: [
  {
      name: 'no-domain-to-infra',
      severity: 'error',
      from: { path: '^packages/[^/]+/src/domain/' },
      to: { path: '(infrastructure|drizzle-orm|expo-|react)' },
    },
    {
      name: 'no-engine-to-mobile',
      severity: 'error',
      from: { path: '^packages/' },
      to: { path: '^apps/mobile/' },
    },
    {
      name: 'no-llm-to-pedagogy',
      severity: 'error',
      from: { path: '^packages/llm-runtime/' },
      to: { path: '^packages/(learning|teacher|examiner|planner)-engine/' },
    },
    {
      name: 'no-memory-to-learning',
      severity: 'error',
      from: { path: '^packages/memory-engine/' },
      to: { path: '^packages/learning-engine/' },
    },
    {
      name: 'shared-is-leaf',
      severity: 'error',
      from: { path: '^packages/shared/' },
      to: { path: '^packages/(?!shared)' },
    },
    {
      name: 'no-deep-imports',
      severity: 'error',
      from: { path: '^packages/' },
      to: { path: '^packages/[^/]+/src/(domain|infrastructure)/' },
    },
  ],
};
```

### Comando CI

```bash
pnpm depcruise --config tooling/dependency-cruiser/.dependency-cruiser.cjs packages apps
```

---

## ESLint: Restricted Paths

```javascript
// tooling/eslint-config/restricted-imports.js
module.exports = {
  rules: {
    'import/no-restricted-paths': ['error', {
      zones: [
        {
          target: './packages/*/src/domain',
          from: './packages/*/src/infrastructure',
          message: 'Domain não pode importar infrastructure',
        },
        {
          target: './packages/*/src/**',
          from: './apps/mobile',
          message: 'Packages não podem importar a app mobile',
        },
      ],
    }],
  },
};
```

---

## Árvore de Dependências Válida (Resumo Visual)

```mermaid
flowchart BT
    SH[shared]

    LLM[llm-runtime] --> SH
    CE[content-engine] --> SH
    RAG[rag-engine] --> LLM
    RAG --> CE
    RAG --> SH

    MEM[memory-engine] --> SH
    AN[analytics-engine] --> SH
    DT[digital-twin] --> SH
    RF[reflection-engine] --> SH

    PL[planner-engine] --> MEM
    PL --> DT
    PL --> SH

    TE[teacher-engine] --> LLM
    TE --> RAG
    TE --> SH

    EX[examiner-engine] --> LLM
    EX --> SH

    LE[learning-engine] --> SH

    MOB[apps/mobile] --> LE
    MOB --> PL
    MOB --> TE
    MOB --> EX
    MOB --> RF
    MOB --> MEM
    MOB --> AN
    MOB --> DT
    MOB --> RAG
    MOB --> CE
    MOB --> LLM
```

---

## Excepções e Waivers

| Situação | Processo |
|----------|----------|
| Nova dependência lateral entre engines | ADR obrigatório + update deste doc |
| Waiver temporário no CI | `// depcruise-ignore` com ticket JIRA/GitLab |
| Shared a crescer demais | Revisão trimestral; split em pacotes |

**Nunca** mergear waiver permanente sem ADR.

---

## Checklist de PR (Dependências)

- [ ] `pnpm depcruise` passa?
- [ ] Novos imports cross-package usam `index.ts` ou port?
- [ ] Nenhum import de `drizzle-orm` fora de `infrastructure/`?
- [ ] Nenhum import de `react` fora de `apps/mobile`?
- [ ] Adapter registado no composition root se nova port?
- [ ] Diagrama em `02_Monorepo.md` actualizado se novo pacote?

---

## Resumo

As regras de dependência protegem a arquitetura em três níveis: **camadas internas** (domain ← application ← infrastructure), **pacotes do monorepo** (hierarquia tier 0–3) e **bounded contexts** (ports + adapters no composition root). CI valida automaticamente via dependency-cruiser. A inversão de dependências garante que llama.cpp, Drizzle e React são detalhes substituíveis — não pilares estruturais.
