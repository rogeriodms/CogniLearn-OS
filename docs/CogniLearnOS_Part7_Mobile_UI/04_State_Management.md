# Gestão de Estado

## Objetivo

Definir a **estratégia de gestão de estado** na app mobile: fronteiras entre Zustand (estado UI efémero), TanStack Query (dados locais reactivos) e SQLite (fonte de verdade).

---

## Visão Geral

```
┌─────────────────────────────────────────────────────────┐
│  React Components                                       │
├─────────────────────────────────────────────────────────┤
│  Hooks Layer                                            │
│  useQuery / useMutation          useXxxStore (Zustand)  │
├─────────────────────────────────────────────────────────┤
│  TanStack Query Cache          Zustand Stores           │
│  (server-state local)          (client-state UI)        │
├─────────────────────────────────────────────────────────┤
│  Facades → Engines → Repositories → SQLite              │
└─────────────────────────────────────────────────────────┘
```

**Princípio**: se o dado sobrevive ao fecho da app, vive em SQLite e é exposto via TanStack Query. Se é temporário de UI, vive em Zustand.

---

## Zustand — Estado de UI

### Stores Definidos

| Store | Ficheiro | Responsabilidade |
|-------|----------|------------------|
| `useAppStore` | `stores/app.ts` | Bootstrap, readiness flags |
| `useSessionUiStore` | `stores/session-ui.ts` | Passo actual, modal tutor |
| `useOnboardingStore` | `stores/onboarding.ts` | Passo wizard (antes de persistir) |
| `useSettingsStore` | `stores/settings.ts` | Tema, preferências (sync MMKV) |

### Exemplo: Session UI Store

```typescript
// apps/mobile/src/stores/session-ui.ts
import { create } from 'zustand';

interface SessionUiState {
  showTutorPanel: boolean;
  showHint: boolean;
  selectedAnswerId: string | null;
  isSubmitting: boolean;

  toggleTutorPanel: () => void;
  setSelectedAnswer: (id: string | null) => void;
  setSubmitting: (value: boolean) => void;
  reset: () => void;
}

export const useSessionUiStore = create<SessionUiState>((set) => ({
  showTutorPanel: false,
  showHint: false,
  selectedAnswerId: null,
  isSubmitting: false,

  toggleTutorPanel: () => set(s => ({ showTutorPanel: !s.showTutorPanel })),
  setSelectedAnswer: (id) => set({ selectedAnswerId: id }),
  setSubmitting: (value) => set({ isSubmitting: value }),
  reset: () => set({
    showTutorPanel: false,
    showHint: false,
    selectedAnswerId: null,
    isSubmitting: false,
  }),
}));
```

### Persistência Selectiva (MMKV)

```typescript
import { persist, createJSONStorage } from 'zustand/middleware';
import { mmkvStorage } from '../infrastructure/mmkv';

export const useSettingsStore = create(
  persist<SettingsState>(
    (set) => ({
      colorScheme: 'system',
      onboardingComplete: false,
      setColorScheme: (scheme) => set({ colorScheme: scheme }),
      completeOnboarding: () => set({ onboardingComplete: true }),
    }),
    {
      name: 'cognilearn-settings',
      storage: createJSONStorage(() => mmkvStorage),
      partialize: (state) => ({
        colorScheme: state.colorScheme,
        onboardingComplete: state.onboardingComplete,
      }),
    },
  ),
);
```

### Regras Zustand

1. Stores pequenos e focados (SRP).
2. Sem dados pedagógicos persistíveis apenas em Zustand.
3. Selectores para evitar re-renders: `useSessionUiStore(s => s.showTutorPanel)`.
4. `reset()` ao sair de ecrãs com estado local.

---

## TanStack Query — Dados Locais

### Configuração Global

```typescript
// apps/mobile/src/hooks/queries/queryClient.ts
import { QueryClient } from '@tanstack/react-query';

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 60_000,
      gcTime: 30 * 60_000,
      retry: 1,
      refetchOnWindowFocus: true,
      refetchOnReconnect: false, // offline-first: sem rede
    },
    mutations: {
      retry: 0,
    },
  },
});
```

### Convenção de Query Keys

```typescript
export const queryKeys = {
  learner: {
    all: ['learner'] as const,
    profile: (id: string) => ['learner', 'profile', id] as const,
  },
  sessions: {
    all: ['sessions'] as const,
    active: (learnerId: string) => ['sessions', 'active', learnerId] as const,
    detail: (id: string) => ['sessions', id] as const,
  },
  lessons: {
    list: (packId: string) => ['lessons', packId] as const,
    detail: (id: string) => ['lessons', id] as const,
  },
  mastery: {
    byLearner: (learnerId: string) => ['mastery', learnerId] as const,
    topic: (learnerId: string, topicId: string) => ['mastery', learnerId, topicId] as const,
  },
  reviews: {
    due: (learnerId: string) => ['reviews', 'due', learnerId] as const,
  },
  analytics: {
    dashboard: (learnerId: string, period: string) => ['analytics', learnerId, period] as const,
  },
  packs: {
    installed: () => ['packs', 'installed'] as const,
  },
} as const;
```

### Exemplo: Query de Sessão Activa

```typescript
export function useActiveSession(learnerId: string) {
  const { learningFacade } = useAppContext();

  return useQuery({
    queryKey: queryKeys.sessions.active(learnerId),
    queryFn: () => learningFacade.getActiveSession(learnerId),
    enabled: !!learnerId,
  });
}
```

### Exemplo: Mutation com Optimistic Update

```typescript
export function useSubmitAnswer() {
  const queryClient = useQueryClient();
  const { learningFacade } = useAppContext();

  return useMutation({
    mutationFn: learningFacade.submitAnswer,
    onMutate: async (variables) => {
      await queryClient.cancelQueries({
        queryKey: queryKeys.sessions.detail(variables.sessionId),
      });
      const previous = queryClient.getQueryData(
        queryKeys.sessions.detail(variables.sessionId),
      );
      // optimistic patch...
      return { previous };
    },
    onError: (_err, variables, context) => {
      if (context?.previous) {
        queryClient.setQueryData(
          queryKeys.sessions.detail(variables.sessionId),
          context.previous,
        );
      }
    },
    onSettled: (_data, _err, variables) => {
      queryClient.invalidateQueries({
        queryKey: queryKeys.sessions.detail(variables.sessionId),
      });
      queryClient.invalidateQueries({
        queryKey: queryKeys.mastery.byLearner(variables.learnerId),
      });
    },
  });
}
```

---

## Integração com Eventos de Domínio

```typescript
// apps/mobile/src/composition/eventBridge.ts
export function setupQueryInvalidation(eventBus: EventBus, queryClient: QueryClient) {
  eventBus.on('MasteryUpdated', ({ learnerId, topicId }) => {
    queryClient.invalidateQueries({ queryKey: queryKeys.mastery.byLearner(learnerId) });
    queryClient.invalidateQueries({
      queryKey: queryKeys.mastery.topic(learnerId, topicId),
    });
  });

  eventBus.on('ReviewScheduled', ({ learnerId }) => {
    queryClient.invalidateQueries({ queryKey: queryKeys.reviews.due(learnerId) });
  });

  eventBus.on('SessionCompleted', ({ sessionId, learnerId }) => {
    queryClient.invalidateQueries({ queryKey: queryKeys.sessions.active(learnerId) });
    queryClient.invalidateQueries({ queryKey: queryKeys.sessions.detail(sessionId) });
  });
}
```

---

## Matriz de Decisão: Onde Guardar?

| Dado | Zustand | TanStack Query | SQLite | MMKV |
|------|---------|----------------|--------|------|
| Modal aberto | ✓ | | | |
| Tema / onboarding flag | | | | ✓ |
| Sessão activa | | ✓ | ✓ | |
| Mastery scores | | ✓ | ✓ | |
| Resposta seleccionada (pré-submit) | ✓ | | | |
| Progresso download modelo | ✓ | ✓ | | |
| Digital twin snapshot | | ✓ | ✓ | |

---

## Loading e Error States

### Padrão em Hooks

```typescript
function LessonScreen() {
  const { lessonId } = useRoute<RouteProp<HomeStackParamList, 'Lesson'>>().params;
  const { data, isLoading, isError, error, refetch } = useLesson(lessonId);

  if (isLoading) return <LessonSkeleton />;
  if (isError) return <ErrorState error={error} onRetry={refetch} />;
  if (!data) return <EmptyState message="Lição não encontrada" />;

  return <LessonContent lesson={data} />;
}
```

### Estados Globais (App Store)

```typescript
interface AppState {
  isBootstrapped: boolean;
  bootstrapError: UiError | null;
  llmStatus: ModelStatus;
  setBootstrapped: (value: boolean) => void;
  setLlmStatus: (status: ModelStatus) => void;
}
```

---

## Sincronização Settings ↔ SQLite

Preferências pedagógicas (meta diária, notificações) persistem em SQLite (`settings` table) **e** são expostas via query:

```typescript
export function useSettings() {
  return useQuery({
    queryKey: ['settings'],
    queryFn: () => settingsRepository.getAll(),
  });
}

export function useUpdateSetting() {
  return useMutation({
    mutationFn: ({ key, value }: { key: string; value: string }) =>
      settingsRepository.set(key, value),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['settings'] }),
  });
}
```

MMKV guarda apenas flags de bootstrap (onboarding, tema) para leitura antes do DB estar pronto.

---

## Performance

| Técnica | Aplicação |
|---------|-----------|
| `select` em useQuery | Projectar só campos necessários |
| `placeholderData: keepPreviousData` | Listas de reviews |
| Prefetch no Dashboard | `queryClient.prefetchQuery` para próxima lição |
| `structuralSharing` | Default TanStack — manter |

---

## Testes

```typescript
function createTestQueryClient() {
  return new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
}

function wrapper({ children }: { children: React.ReactNode }) {
  return (
    <QueryClientProvider client={createTestQueryClient()}>
      {children}
    </QueryClientProvider>
  );
}
```

---

## Anti-Patterns

1. Duplicar dados de SQLite em Zustand "para performance".
2. `useEffect` + fetch manual quando TanStack Query resolve.
3. Invalidar `['sessions']` global em cada submit (granularidade).
4. Guardar `onboardingComplete` só em Zustand sem MMKV.

---

## Próximo Documento

[05_Screens.md](./05_Screens.md) — wireframes e descrição de todos os ecrãs.
