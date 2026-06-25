# Monorepo

## Visão Geral

O CogniLearn OS é desenvolvido como um **monorepo TypeScript** gerido com **Turborepo**. Esta escolha (ADR-007) permite partilhar tipos, contratos e ferramentas de qualidade entre a aplicação mobile e os doze pacotes de domínio, mantendo fronteiras claras de dependência e pipelines de build incrementais.

O monorepo não é apenas organização de pastas — é a expressão física dos bounded contexts e das regras de Clean Architecture: cada pacote em `packages/` é um módulo deployável (como biblioteca interna) com API pública explícita.

---

## Estrutura de Diretórios

```
CogniLearn-OS/
├── apps/
│   └── mobile/                      # Aplicação React Native / Expo
│       ├── app/                     # Rotas (Expo Router)
│       ├── src/
│       │   ├── ui/                  # Componentes, screens, hooks
│       │   ├── composition/         # Wiring de DI, facades
│       │   └── platform/            # Código específico iOS/Android
│       ├── app.json
│       └── package.json
│
├── packages/
│   ├── shared/                      # Kernel partilhado (sem lógica de domínio)
│   ├── llm-runtime/
│   ├── content-engine/
│   ├── rag-engine/
│   ├── memory-engine/
│   ├── learning-engine/
│   ├── planner-engine/
│   ├── teacher-engine/
│   ├── examiner-engine/
│   ├── reflection-engine/
│   ├── analytics-engine/
│   └── digital-twin/
│
├── docs/                            # Documentação por partes
├── tooling/
│   ├── eslint-config/
│   ├── tsconfig/
│   └── dependency-cruiser/          # Validação de regras em CI
├── turbo.json
├── package.json
├── pnpm-workspace.yaml
└── tsconfig.base.json
```

---

## Diagrama de Dependências entre Pacotes

```mermaid
flowchart TB
    subgraph apps [Apps]
        M[apps/mobile]
    end

    subgraph pedagogy [Pedagogia]
        LE[learning-engine]
        PL[planner-engine]
        TE[teacher-engine]
        EX[examiner-engine]
        RF[reflection-engine]
    end

    subgraph ai [IA Local]
        LLM[llm-runtime]
        RAG[rag-engine]
        CE[content-engine]
    end

    subgraph state [Estado & Insights]
        MEM[memory-engine]
        DT[digital-twin]
        AN[analytics-engine]
    end

    SH[shared]

    M --> LE
    M --> AN
    M --> MEM

    LE --> PL
    LE --> TE
    LE --> EX
    LE --> RF
    LE --> MEM
    LE --> AN

    TE --> LLM
    TE --> RAG
    EX --> LLM

    RAG --> CE
    RAG --> LLM

    PL --> MEM
    PL --> DT

    MEM --> DT
    MEM --> AN

    LE --> SH
    MEM --> SH
    RAG --> SH
    LLM --> SH
    CE --> SH
    AN --> SH
    DT --> SH
```

**Regra de ouro**: dependências fluem **para dentro** — de UI/orquestração para domínio, nunca o inverso. Ver `07_Dependency_Rules.md`.

---

## Gestor de Pacotes e Workspaces

Utilizamos **pnpm workspaces** pela eficiência de disco (hard links) e resolução estrita de dependências.

```yaml
# pnpm-workspace.yaml
packages:
  - "apps/*"
  - "packages/*"
  - "tooling/*"
```

### Convenções de `package.json`

Cada pacote em `packages/` segue o naming scope interno:

```json
{
  "name": "@cognilearn/memory-engine",
  "version": "0.0.0",
  "private": true,
  "main": "./src/index.ts",
  "types": "./src/index.ts",
  "exports": {
    ".": "./src/index.ts"
  },
  "scripts": {
    "build": "tsc -p tsconfig.json",
    "test": "vitest run",
    "lint": "eslint src/",
    "typecheck": "tsc --noEmit"
  }
}
```

| Campo | Regra |
|-------|-------|
| `name` | Sempre `@cognilearn/<nome-do-pacote>` |
| `private` | `true` — não publicado no npm |
| `exports` | Apenas entrypoints públicos; nunca exportar `domain/` directamente |
| `dependencies` | Preferir `workspace:*` para pacotes internos |

---

## Turborepo

### `turbo.json` (estrutura conceptual)

```json
{
  "$schema": "https://turbo.build/schema.json",
  "globalDependencies": ["tsconfig.base.json"],
  "pipeline": {
    "build": {
      "dependsOn": ["^build"],
      "outputs": ["dist/**"]
    },
    "test": {
      "dependsOn": ["^build"],
      "outputs": []
    },
    "lint": {
      "outputs": []
    },
    "typecheck": {
      "dependsOn": ["^build"],
      "outputs": []
    }
  }
}
```

### Benefícios no CogniLearn OS

| Benefício | Como ajuda |
|-----------|-----------|
| Cache remoto/local | Rebuilds rápidos ao alterar só `apps/mobile` |
| Grafo de tarefas | `learning-engine` rebuild quando `memory-engine` muda |
| Paralelismo | Testes de todos os engines em paralelo no CI |
| Determinismo | Mesma ordem de build em dev e CI |

### Comandos habituais

```bash
# Desenvolvimento mobile com dependências
pnpm turbo dev --filter=@cognilearn/mobile

# Build de todos os pacotes
pnpm turbo build

# Testes apenas nos engines de pedagogia
pnpm turbo test --filter=@cognilearn/learning-engine...

# Typecheck global
pnpm turbo typecheck
```

---

## Catálogo de Pacotes

### `apps/mobile`

| Aspeto | Detalhe |
|--------|---------|
| **Stack** | React Native, Expo SDK 52+, Expo Router |
| **Responsabilidade** | UI, navegação, gestão de estado de apresentação |
| **Depende de** | Todos os engines necessários ao MVP via facades |
| **Não contém** | Regras de domínio, SQL, chamadas directas a llama.cpp |

### `packages/shared`

| Aspeto | Detalhe |
|--------|---------|
| **Conteúdo** | Tipos primitivos, `Result<T,E>`, IDs branded, erros base, utilitários puros |
| **Proibido** | Entidades de domínio, imports de outros engines |
| **Dependências** | Zero dependências de runtime pesado |

### `packages/llm-runtime`

| Aspeto | Detalhe |
|--------|---------|
| **Conteúdo** | `LlmPort`, `EmbeddingPort`, adapters llama.cpp, gestão de modelo GGUF |
| **Consumidores** | `teacher-engine`, `examiner-engine`, `rag-engine` |
| **Nativo** | Bindings C++ via módulo Expo / Nitro |

### `packages/content-engine`

| Aspeto | Detalhe |
|--------|---------|
| **Conteúdo** | Importação, validação e indexação de Knowledge Packs |
| **Formato** | manifest.json, content/, embeddings/ — ver ADR-010 |
| **Consumidores** | `rag-engine`, `apps/mobile` (UI de gestão de packs) |

### `packages/rag-engine`

| Aspeto | Detalhe |
|--------|---------|
| **Conteúdo** | Chunking, embeddings locais, vector search, context builder |
| **Modelo embedding** | bge-small-en-v1.5 (MVP) |
| **Persistência** | Tabelas de chunks e embeddings no SQLite |

### `packages/memory-engine`

| Aspeto | Detalhe |
|--------|---------|
| **Conteúdo** | Memória episódica, semântica, procedural; consolidação; SM-2/leitner |
| **Eventos** | Emite `MemoryUpdated`, `MasteryChanged` — ADR-008 |
| **Consumidores** | `planner-engine`, `learning-engine`, `digital-twin` |

### `packages/learning-engine`

| Aspeto | Detalhe |
|--------|---------|
| **Conteúdo** | Orquestração de sessões, máquina de estados da lição |
| **Papel** | **Application facade** principal consumida pela UI |
| **Coordena** | planner, teacher, examiner, reflection, memory, analytics |

### `packages/planner-engine`

| Aspeto | Detalhe |
|--------|---------|
| **Conteúdo** | Curriculum graph, spaced scheduling, adaptive difficulty input |
| **Inputs** | Mastery snapshot, goals, time budget |
| **Output** | `ActivityPlan` para o learning-engine |

### `packages/teacher-engine`

| Aspeto | Detalhe |
|--------|---------|
| **Conteúdo** | Geração de explicações, hints, Socratic tutoring |
| **Depende** | `llm-runtime`, `rag-engine` |
| **Padrão** | Prompt templates versionados no domínio |

### `packages/examiner-engine`

| Aspeto | Detalhe |
|--------|---------|
| **Conteúdo** | Avaliação de respostas, rubricas, geração de quizzes |
| **Modos** | Determinístico (exact match) + semântico (LLM assistido) |

### `packages/reflection-engine`

| Aspeto | Detalhe |
|--------|---------|
| **Conteúdo** | Prompts metacognitivos, journaling estruturado |
| **Output** | `ReflectionEntry` persistido via memory-engine |

### `packages/analytics-engine`

| Aspeto | Detalhe |
|--------|---------|
| **Conteúdo** | Ingestão de eventos, agregações, KPIs, relatórios locais |
| **Modelo** | Event sourcing leve — append-only `analytics_events` |
| **Privacidade** | Sem export automático; opt-in futuro |

### `packages/digital-twin`

| Aspeto | Detalhe |
|--------|---------|
| **Conteúdo** | Projeção read-model do aprendiz |
| **Agrega** | mastery, preferências, ritmo, pontos fracos |
| **Não duplica** | Regras de cálculo — apenas consome eventos/queries |

---

## Estrutura Interna Padrão de um Engine

```
packages/<engine>/
├── src/
│   ├── domain/
│   │   ├── entities/
│   │   ├── value-objects/
│   │   ├── events/
│   │   ├── repositories/        # Interfaces (ports)
│   │   └── services/            # Domain services puros
│   ├── application/
│   │   ├── use-cases/
│   │   ├── dto/
│   │   └── ports/               # Ports externas (LLM, clock, etc.)
│   ├── infrastructure/
│   │   ├── persistence/         # Drizzle repositories
│   │   ├── adapters/
│   │   └── mappers/
│   └── index.ts                 # API pública
├── tests/
│   ├── unit/
│   └── integration/
├── package.json
└── tsconfig.json
```

---

## TypeScript Base

`tsconfig.base.json` na raiz define:

```json
{
  "compilerOptions": {
    "strict": true,
    "noUncheckedIndexedAccess": true,
    "exactOptionalPropertyTypes": true,
    "moduleResolution": "bundler",
    "target": "ES2022",
    "module": "ESNext",
    "declaration": true,
    "declarationMap": true,
    "composite": true,
    "paths": {
      "@cognilearn/shared": ["packages/shared/src/index.ts"],
      "@cognilearn/memory-engine": ["packages/memory-engine/src/index.ts"]
    }
  }
}
```

Cada pacote estende a base com `"references"` para project references e builds incrementais.

---

## Versionamento e Releases

| Estratégia | Detalhe |
|-----------|---------|
| Versão única | Semver no `package.json` raiz (ex: `0.1.0-mvp`) |
| Pacotes internos | `0.0.0` com `workspace:*` |
| App stores | Versão Expo `version` + `ios.buildNumber` / `android.versionCode` |
| Knowledge Packs | Versionamento independente no `manifest.json` |

---

## CI/CD no Monorepo

```mermaid
flowchart LR
    PR[Pull Request] --> Lint[lint + typecheck]
    Lint --> DepCruiser[dependency-cruiser]
    DepCruiser --> Test[turbo test]
    Test --> Build[turbo build]
    Build --> EAS[EAS Build<br/>mobile only]
```

| Gate | Ferramenta | Falha se |
|------|-----------|----------|
| Estilo | ESLint | Erros em qualquer pacote |
| Tipos | `tsc --noEmit` | Incompatibilidade cross-package |
| Dependências | dependency-cruiser | Violação de `07_Dependency_Rules` |
| Testes | Vitest | Qualquer teste falhar |
| Cobertura | c8 | Domínio < 80% (warning no MVP) |

---

## Adicionar um Novo Pacote (Checklist)

1. Criar pasta em `packages/<nome>/` com estrutura padrão.
2. Registar em `pnpm-workspace.yaml` (automático se em `packages/*`).
3. Adicionar path em `tsconfig.base.json`.
4. Definir regras em `tooling/dependency-cruiser/`.
5. Documentar bounded context em `04_DDD.md`.
6. Actualizar diagramas em `05` e `06`.
7. Criar ADR se a decisão for significativa.
8. Inserir na ordem de implementação em `10`.

---

## Anti-Padrões no Monorepo

| Anti-padrão | Por que evitar | Alternativa |
|-------------|---------------|-------------|
| Import deep (`../../domain/entity`) | Quebra encapsulamento | Export via `index.ts` |
| `shared` como "lixo comum" | Acoplamento oculto | Novo pacote ou evento |
| Engine a importar outro engine de infra | Viola camadas | Port + adapter na app |
| Lógica SQL fora de `infrastructure/` | Domínio acoplado ao SQLite | Repository interface |
| Turbo pipeline sem `dependsOn: ^build` | Builds stale | Corrigir `turbo.json` |

---

## Resumo

O monorepo CogniLearn OS organiza **uma app** e **doze pacotes** sob Turborepo e pnpm, com fronteiras DDD explícitas e estrutura Clean Architecture homogénea. A app mobile compõe os engines; os engines comunicam via APIs públicas e eventos; `shared` permanece mínimo; CI valida dependências automaticamente.
