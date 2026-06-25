# Arquitetura Mobile

## Objetivo

Definir a **arquitetura em camadas** da aplicação móvel CogniLearn OS: responsabilidades de cada camada, composition root, integração com engines TypeScript e módulos nativos para inferência llama.cpp.

---

## Visão Geral

A app mobile (`apps/mobile`) é o **composition root** do sistema no dispositivo. Orquestra engines do monorepo, apresenta UI e gere ciclo de vida — sem duplicar regras de domínio.

```
┌─────────────────────────────────────────────────────────────┐
│  Presentation Layer                                         │
│  Screens · Components · Hooks · Navigation                  │
├─────────────────────────────────────────────────────────────┤
│  Application Layer (mobile)                                 │
│  Facades · ViewModels · Mappers DTO → UI                    │
├─────────────────────────────────────────────────────────────┤
│  Composition / DI                                           │
│  EngineRegistry · ServiceLocator · LifecycleManager         │
├─────────────────────────────────────────────────────────────┤
│  Engines (packages/*)                                       │
│  learning · memory · rag · teacher · analytics · twin       │
├─────────────────────────────────────────────────────────────┤
│  Infrastructure                                             │
│  SQLite (Drizzle) · MMKV · Expo FileSystem · llm-runtime    │
├─────────────────────────────────────────────────────────────┤
│  Native Layer                                               │
│  llama.cpp (JSI) · SQLite native · Keychain/Keystore        │
└─────────────────────────────────────────────────────────────┘
```

---

## Camadas Detalhadas

### 1. Presentation Layer

| Responsabilidade | O que faz | O que NÃO faz |
|----------------|-----------|-----------------|
| Screens | Layout, composição de componentes | Queries SQL directas |
| Components | UI reutilizável, acessibilidade | Chamadas a llama.cpp |
| Hooks | Liga UI a facades e queries | Regras de mastery/SM-2 |
| Navigation | Rotas, deep links, back stack | Persistência |

**Regra**: componentes recebem dados via props ou hooks; nunca importam `infrastructure/` dos engines.

### 2. Application Layer (mobile)

Camada fina entre UI e engines:

```typescript
// apps/mobile/src/application/LearningFacade.ts
export class LearningFacade {
  constructor(
    private readonly startSession: StartSessionUseCase,
    private readonly submitAnswer: SubmitAnswerUseCase,
  ) {}

  async beginLesson(learnerId: string, lessonId: string): Promise<SessionViewModel> {
    const session = await this.startSession.execute({ learnerId, lessonId });
    return mapSessionToViewModel(session);
  }
}
```

**ViewModels** são DTOs optimizados para renderização (strings formatadas, flags booleanas, listas pré-ordenadas).

### 3. Composition / DI

O `EngineRegistry` inicializa dependências uma vez no arranque:

```typescript
// apps/mobile/src/composition/bootstrap.ts
export async function bootstrapApp(): Promise<AppContext> {
  const db = await openDatabase();
  const llm = await LlmRuntime.create({ modelPath, gpuLayers });
  const learning = createLearningEngine({ db, llm });
  const memory = createMemoryEngine({ db });
  // ...

  return {
    facades: {
      learning: new LearningFacade(learning),
      memory: new MemoryFacade(memory),
      // ...
    },
    db,
    llm,
  };
}
```

| Serviço | Momento de init | Lazy? |
|---------|-----------------|-------|
| SQLite | Splash (bloqueante) | Não |
| Migrações | Splash (bloqueante) | Não |
| MMKV | Splash | Não |
| LLM (llama.cpp) | Pós-onboarding ou 1.ª sessão | Sim |
| Embeddings model | 1.ª pesquisa RAG | Sim |

### 4. Engines (packages)

Consumidos apenas via **API pública** (`packages/<engine>/src/index.ts`). A UI nunca importa ficheiros internos de `domain/` ou `infrastructure/`.

### 5. Infrastructure

| Componente | Pacote / lib | Uso na UI |
|------------|--------------|-----------|
| SQLite | expo-sqlite + Drizzle | Via repositórios |
| Ficheiros | expo-file-system | Download modelos, packs |
| MMKV | react-native-mmkv | Tema, onboarding completo |
| LLM | packages/llm-runtime | Indirecto via engines |

### 6. Native Layer

Módulos nativos compilados no **Expo Dev Client** e builds EAS.

---

## Módulos Nativos — llama.cpp

### Arquitectura da Ponte

```mermaid
flowchart TB
    subgraph js [JavaScript / Hermes]
        Hook[useLlmInference]
        Facade[LlmFacade]
        Port[LlmPort interface]
    end

    subgraph bridge [Native Bridge]
        JSI[JSI / Nitro Modules]
        Thread[Inference Thread Pool]
    end

    subgraph cpp [C++ Native]
        Llama[llama.cpp]
        GGUF[GGUF Loader]
        KV[KV Cache]
    end

    Hook --> Facade --> Port --> JSI
    JSI --> Thread --> Llama
    Llama --> GGUF
    Llama --> KV
```

### Decisões Técnicas (ADR-003)

| Aspecto | Decisão |
|---------|---------|
| Binding | JSI / Nitro Modules (não bridge JSON legado) |
| Threading | Inferência em worker thread; UI nunca bloqueia |
| GPU iOS | Metal |
| GPU Android | Vulkan / OpenCL quando disponível |
| Fallback | CPU sempre funcional |
| API TS | `LlmPort`, `EmbeddingPort` em `packages/llm-runtime` |

### Ciclo de Vida do Modelo

```typescript
interface ModelLifecycle {
  /** Verifica se GGUF existe em disco */
  isModelDownloaded(modelId: string): Promise<boolean>;

  /** Download com progress callback (UI) */
  downloadModel(modelId: string, onProgress: (pct: number) => void): Promise<void>;

  /** Carrega modelo em memória (pesado) */
  loadModel(config: LoadConfig): Promise<void>;

  /** Liberta RAM — chamado em background / low memory */
  unloadModel(): Promise<void>;

  /** Estado actual para UI */
  getStatus(): ModelStatus; // 'idle' | 'downloading' | 'loading' | 'ready' | 'inferring' | 'error'
}
```

### Gestão de Memória

| Evento SO | Acção da app |
|-----------|--------------|
| `AppState.background` | Considerar unload se modelo > 2 GB |
| `memoryWarning` (iOS) | Unload imediato do LLM |
| Retorno a foreground | Lazy reload na próxima inferência |
| Low RAM Android | Reduzir `n_gpu_layers` automaticamente |

---

## Fluxo de Arranque (Cold Start)

```mermaid
sequenceDiagram
    participant OS as Sistema Operativo
    participant Splash as SplashScreen
    participant Boot as bootstrapApp
    participant Nav as Navigation
    participant Onb as Onboarding

    OS->>Splash: launch
    Splash->>Boot: openDatabase + migrations
    Boot-->>Splash: AppContext ready
    Splash->>Splash: check onboarding flag (MMKV)
    alt Primeira execução
        Splash->>Onb: navigate
    else Utilizador existente
        Splash->>Nav: navigate Dashboard
    end
```

**Meta de performance**: cold start até Dashboard interactivo em < 5 s (sem carregar LLM).

---

## Comunicação UI ↔ Engines

### Padrão Request-Response (síncrono na UI, async no código)

```typescript
// Hook expõe estado React Query
function useActiveSession(learnerId: string) {
  return useQuery({
    queryKey: ['session', 'active', learnerId],
    queryFn: () => learningFacade.getActiveSession(learnerId),
    staleTime: 30_000,
  });
}
```

### Padrão Event-Driven (actualizações pós-commit)

```typescript
// Engine emite evento de domínio; analytics/twin reagem
eventBus.on('MasteryUpdated', (event) => {
  queryClient.invalidateQueries({ queryKey: ['mastery', event.learnerId] });
});
```

A UI **não subscreve** o event bus directamente em componentes — apenas hooks invalidam cache TanStack Query.

---

## Separação UI State vs Domain State

| Tipo | Onde vive | Exemplo |
|------|-----------|---------|
| UI state | Zustand | Modal aberto, passo do wizard |
| Domain state | SQLite | Sessão activa, mastery scores |
| Cache | TanStack Query | Snapshot para renderização |
| Preferências | MMKV | Tema dark/light, idioma |

**Regra de ouro**: SQLite é a única fonte de verdade para dados pedagógicos.

---

## Estrutura de Módulos Nativos (Expo)

```
apps/mobile/modules/
└── cognilearn-llm/
    ├── android/
    │   └── src/main/cpp/llama_jni.cpp
    ├── ios/
    │   └── CognilearnLlm.mm
    ├── src/
    │   └── index.ts          # Re-export Nitro spec
    └── cognilearn-llm.podspec
```

Configuração em `app.json`:

```json
{
  "expo": {
    "plugins": [
      ["./modules/cognilearn-llm/app.plugin.js"]
    ]
  }
}
```

---

## Tratamento de Erros na Camada Mobile

| Erro | Camada | Resposta UI |
|------|--------|-------------|
| DB migration fail | Infrastructure | Ecrã de erro fatal + export logs |
| LLM OOM | Native | Toast + sugerir modelo menor |
| Engine validation | Application | Inline error no formulário |
| Pack corrupto | Content | Card com acção "reinstalar pack" |

```typescript
type UiError = {
  code: string;
  message: string;
  recoverable: boolean;
  action?: { label: string; handler: () => void };
};
```

---

## Segurança na Camada Mobile

- Credenciais inexistentes no MVP (app local single-user).
- Ficheiros GGUF em `documentDirectory` — não backup cloud automático.
- Logs de debug sem conteúdo pedagógico em produção.
- `expo-secure-store` reservado para chave SQLCipher (fase 2).

---

## Testabilidade

| Camada | Estratégia |
|--------|-----------|
| Components | RNTL + mocks de hooks |
| Hooks | renderHook + QueryClient wrapper |
| Facades | Testes unitários com engines mock |
| Navigation | Testes de integração com container mock |
| Native LLM | Testes manuais em dispositivo; CI só compila |

---

## Anti-Patterns Proibidos

1. Importar `drizzle-orm` ou SQL em componentes.
2. Chamar `llama.cpp` directamente a partir de screens.
3. Guardar progresso pedagógico apenas em Zustand.
4. Bloquear a thread JS durante inferência.
5. Hardcode de strings de domínio na UI (usar i18n).

---

## Próximo Documento

[02_Design_System.md](./02_Design_System.md) — tokens visuais, tipografia e dark mode.
