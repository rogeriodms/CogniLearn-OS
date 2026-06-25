# UI API — Hooks e Contratos

## Objetivo

Documentar a **API pública da camada UI** do CogniLearn OS: hooks React, facades, tipos TypeScript e contratos entre ecrãs e engines.

---

## Visão Geral

A UI consome dados exclusivamente via **hooks** em `apps/mobile/src/hooks/`. Nenhum ecrã importa repositórios ou engines directamente.

```
Screens → Hooks → Facades → Engines → Repositories
```

---

## Contexto da App

```typescript
// apps/mobile/src/composition/AppContext.tsx
interface AppContextValue {
  facades: {
    learning: LearningFacade;
    memory: MemoryFacade;
    analytics: AnalyticsFacade;
    content: ContentFacade;
    twin: TwinFacade;
    llm: LlmFacade;
  };
  learnerId: string;
  queryClient: QueryClient;
}

export function useAppContext(): AppContextValue;
```

Inicializado em `bootstrapApp()` e fornecido via `AppProvider`.

---

## Hooks de Leitura (Queries)

### Learner e Perfil

```typescript
/** Perfil do aprendiz activo */
function useLearnerProfile(learnerId: string): UseQueryResult<LearnerProfileViewModel>;

/** Resumo do Digital Twin */
function useDigitalTwin(learnerId: string): UseQueryResult<DigitalTwinViewModel>;

/** Objectivos activos */
function useGoals(learnerId: string): UseQueryResult<GoalViewModel[]>;
```

### Dashboard

```typescript
/** Dados agregados do dashboard */
function useDashboard(learnerId: string): UseQueryResult<DashboardViewModel>;

/** Contagem de revisões due (para badge tab) */
function useDueReviewCount(learnerId?: string): number;

/** Streak actual */
function useStreak(learnerId: string): UseQueryResult<StreakViewModel>;
```

### Sessões e Lições

```typescript
/** Sessão activa ou null */
function useActiveSession(learnerId: string): UseQueryResult<SessionViewModel | null>;

/** Detalhe de sessão */
function useSession(sessionId: string): UseQueryResult<SessionViewModel>;

/** Lição por ID */
function useLesson(lessonId: string): UseQueryResult<LessonViewModel>;

/** Lista de lições de um pack */
function useLessons(packId: string): UseQueryResult<LessonSummaryViewModel[]>;
```

### Exercícios

```typescript
/** Exercício por ID */
function useExercise(exerciseId: string): UseQueryResult<ExerciseViewModel>;

/** Tentativas de um exercício na sessão */
function useExerciseAttempts(sessionId: string, exerciseId: string): UseQueryResult<AttemptViewModel[]>;
```

### Revisões

```typescript
/** Revisões due agrupadas */
function useDueReviews(learnerId: string): UseQueryResult<ReviewGroupViewModel>;

/** Item de revisão individual */
function useReview(reviewId: string): UseQueryResult<ReviewItemViewModel>;
```

### Mastery

```typescript
/** Scores por tópico */
function useMasteryScores(learnerId: string): UseQueryResult<MasteryScoreViewModel[]>;

/** Score de um tópico */
function useMasteryTopic(learnerId: string, topicId: string): UseQueryResult<MasteryScoreViewModel>;
```

### Analytics

```typescript
/** Dados do ecrã Analytics */
function useAnalyticsDashboard(
  learnerId: string,
  period: 'week' | 'month' | 'year',
): UseQueryResult<AnalyticsDashboardViewModel>;
```

### Content / Packs

```typescript
/** Packs instalados */
function useInstalledPacks(): UseQueryResult<PackViewModel[]>;

/** Detalhe de pack */
function usePack(packId: string): UseQueryResult<PackDetailViewModel>;
```

### Settings

```typescript
/** Todas as settings */
function useSettings(): UseQueryResult<SettingsViewModel>;

/** Setting individual */
function useSetting<T>(key: string, defaultValue: T): T;
```

### LLM

```typescript
/** Estado do modelo IA */
function useLlmStatus(): ModelStatus;

/** Progresso de download do modelo */
function useModelDownload(): ModelDownloadState;
```

---

## Hooks de Escrita (Mutations)

### Sessões

```typescript
function useStartSession(): UseMutationResult<
  SessionViewModel,
  Error,
  { learnerId: string; lessonId: string }
>;

function useSubmitAnswer(): UseMutationResult<
  SubmitAnswerResult,
  Error,
  SubmitAnswerInput
>;

function useCompleteSession(): UseMutationResult<
  SessionSummaryViewModel,
  Error,
  { sessionId: string }
>;

function usePauseSession(): UseMutationResult<void, Error, { sessionId: string }>;
```

### Revisões

```typescript
function useSubmitReviewQuality(): UseMutationResult<
  void,
  Error,
  { reviewId: string; quality: 1 | 2 | 3 | 4 | 5 }
>;

function useStartReviewSession(): UseMutationResult<
  ReviewSessionViewModel,
  Error,
  { learnerId: string; reviewIds: string[] }
>;
```

### Tutor

```typescript
function useAskTutor(): UseMutationResult<
  TutorMessage,
  Error,
  { sessionId: string; question: string; context?: string }
>;
```

### Perfil e Settings

```typescript
function useUpdateLearner(): UseMutationResult<void, Error, UpdateLearnerInput>;

function useUpdateSetting(): UseMutationResult<void, Error, { key: string; value: string }>;

function useUpdateGoal(): UseMutationResult<void, Error, UpdateGoalInput>;
```

### Content

```typescript
function useInstallPack(): UseMutationResult<void, Error, { packId: string }>;

function useUninstallPack(): UseMutationResult<void, Error, { packId: string }>;
```

### Modelo

```typescript
function useDownloadModel(): UseMutationResult<void, Error, { modelId: string }>;

function useLoadModel(): UseMutationResult<void, Error, void>;

function useUnloadModel(): UseMutationResult<void, Error, void>;
```

---

## ViewModels (Tipos UI)

```typescript
interface DashboardViewModel {
  greeting: string;
  continueLesson: {
    lessonId: string;
    title: string;
    progress: number;
    sessionId?: string;
  } | null;
  todayStats: {
    minutesStudied: number;
    reviewsCompleted: number;
    accuracy: number;
  };
  dueReviewsPreview: ReviewSummaryViewModel[];
  dailyGoal: {
    targetMinutes: number;
    currentMinutes: number;
  };
}

interface LessonViewModel {
  id: string;
  title: string;
  content: string; // Markdown
  exerciseIds: string[];
  estimatedMinutes: number;
  topicId: string;
}

interface ExerciseViewModel {
  id: string;
  type: 'multiple_choice' | 'fill_blank' | 'ordering' | 'free_text';
  question: string;
  options?: { id: string; text: string }[];
  metadata: Record<string, unknown>;
}

interface SubmitAnswerResult {
  correct: boolean;
  feedback: string;
  correctAnswer?: string;
  masteryDelta?: number;
  nextExerciseId?: string;
}

interface SessionSummaryViewModel {
  sessionId: string;
  accuracy: number;
  correctCount: number;
  totalCount: number;
  durationMinutes: number;
  masteryUpdates: { topicName: string; delta: number }[];
  reviewsScheduled: number;
}

interface DigitalTwinViewModel {
  summary: string;
  strengths: string[];
  weaknesses: string[];
  learningStyle: string;
  updatedAt: Date;
}
```

---

## Facades (Camada Application)

```typescript
// apps/mobile/src/application/LearningFacade.ts
export interface LearningFacade {
  getActiveSession(learnerId: string): Promise<SessionViewModel | null>;
  getSession(sessionId: string): Promise<SessionViewModel>;
  startSession(input: StartSessionInput): Promise<SessionViewModel>;
  submitAnswer(input: SubmitAnswerInput): Promise<SubmitAnswerResult>;
  completeSession(sessionId: string): Promise<SessionSummaryViewModel>;
  getLesson(lessonId: string): Promise<LessonViewModel>;
  getExercise(exerciseId: string): Promise<ExerciseViewModel>;
}
```

```typescript
export interface MemoryFacade {
  getDueReviews(learnerId: string): Promise<ReviewGroupViewModel>;
  submitReviewQuality(reviewId: string, quality: number): Promise<void>;
}

export interface TwinFacade {
  getTwin(learnerId: string): Promise<DigitalTwinViewModel>;
}

export interface AnalyticsFacade {
  getDashboard(learnerId: string, period: string): Promise<AnalyticsDashboardViewModel>;
  trackEvent(event: AnalyticsEventInput): Promise<void>;
}

export interface LlmFacade {
  getStatus(): ModelStatus;
  askTutor(input: TutorInput): Promise<TutorMessage>;
  downloadModel(modelId: string, onProgress: (p: number) => void): Promise<void>;
}
```

---

## Hooks de UI (Não-dados)

```typescript
/** Tema activo */
function useTheme(): { colors: ThemeColors; scheme: 'light' | 'dark' };

/** Padding com safe area */
function useScreenPadding(): ViewStyle;

/** Guard de saída de lição */
function useLessonExitGuard(sessionId?: string): void;

/** Config de motion (reduced motion) */
function useMotionConfig(): MotionConfig;

/** Toast helper */
function useToast(): {
  show: (options: ToastOptions) => void;
  hide: () => void;
};
```

---

## Erros Tipados

```typescript
type UiErrorCode =
  | 'DB_ERROR'
  | 'LLM_NOT_READY'
  | 'LLM_OOM'
  | 'PACK_NOT_FOUND'
  | 'SESSION_NOT_FOUND'
  | 'VALIDATION_ERROR';

interface UiError {
  code: UiErrorCode;
  message: string;
  recoverable: boolean;
  cause?: unknown;
}

function mapEngineError(error: unknown): UiError;
```

---

## Exemplo de Uso Completo

```typescript
function ExerciseScreen() {
  const { exerciseId, sessionId } = useRoute().params;
  const { learnerId } = useAppContext();
  const { data: exercise, isLoading } = useExercise(exerciseId);
  const submitAnswer = useSubmitAnswer();
  const selectedId = useSessionUiStore(s => s.selectedAnswerId);
  const setSelected = useSessionUiStore(s => s.setSelectedAnswer);

  const handleSubmit = () => {
    if (!selectedId) return;
    submitAnswer.mutate({
      sessionId,
      exerciseId,
      learnerId,
      answerId: selectedId,
    });
  };

  if (isLoading || !exercise) return <ExerciseSkeleton />;

  return (
    <MultipleChoiceExercise
      question={exercise.question}
      options={exercise.options ?? []}
      selectedId={selectedId}
      onSelect={setSelected}
      result={submitAnswer.data?.correct ? 'correct' : undefined}
    />
  );
}
```

---

## Versionamento da API

| Versão | Alterações |
|--------|------------|
| 1.0 | MVP — hooks listados neste documento |

Breaking changes em ViewModels requerem bump de versão interna e migração de testes.

---

## Testes de Hooks

```typescript
import { renderHook, waitFor } from '@testing-library/react-native';

it('useDashboard retorna dados do facade', async () => {
  const { result } = renderHook(() => useDashboard('learner-1'), { wrapper });

  await waitFor(() => expect(result.current.isSuccess).toBe(true));
  expect(result.current.data?.greeting).toContain('Olá');
});
```

---

## Anti-Patterns na UI API

1. Exportar facades para componentes leaf.
2. Hooks que aceitam repositórios como parâmetro.
3. ViewModels com entidades de domínio cruas.
4. Mutations sem invalidação de queries relacionadas.

---

## Ligação com Parte 8

Os hooks delegam em facades que usam **repositórios Drizzle** documentados na [Parte 8 — Data API](../CogniLearnOS_Part8_Data_Layer/10_Data_API.md).

---

## Fim da Parte 7

Documentação mobile UI completa. Seguinte: [Parte 8 — Data Layer](../CogniLearnOS_Part8_Data_Layer/00_README.md).
