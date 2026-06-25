# Learning API

## Objetivo

Definir as **interfaces TypeScript públicas** do Learning Engine — contrato entre o subsistema de aprendizagem e consumidores (UI mobile, testes, analytics adapters).

## Localização no Monorepo

```
packages/
└── learning-engine/
    ├── src/
    │   ├── api/              ← interfaces públicas (este documento)
    │   ├── services/
    │   ├── orchestrator/
    │   └── index.ts          ← re-exports
    └── package.json
```

## Tipos Fundamentais

```typescript
/** Identificadores */
type LearnerId = string;
type SessionId = string;
type PlanId = string;
type GoalId = string;
type ConceptId = string;
type ExerciseId = string;
type PackId = string;
type BadgeId = string;

/** Fases da sessão */
type SessionPhaseType =
  | 'planning'
  | 'warmup'
  | 'lesson'
  | 'practice'
  | 'evaluation'
  | 'reflection'
  | 'memory_update';

type SessionStatus =
  | 'idle'
  | 'in_progress'
  | 'completed'
  | 'aborted';

type ExerciseType =
  | 'multiple_choice'
  | 'fill_blank'
  | 'translation'
  | 'listening'
  | 'speaking_prompt';

type GoalType = 'curriculum' | 'concept' | 'count' | 'time' | 'deadline';
type GoalStatus = 'active' | 'paused' | 'completed' | 'abandoned';

type TeachingStyle = 'socratic' | 'direct' | 'interactive';
```

## LearningService — Port Principal

```typescript
interface LearningService {
  /** Inicia nova sessão; executa planning */
  startSession(request: StartSessionRequest): Promise<StartSessionResponse>;

  /** Retoma sessão em progresso (< 24h) */
  resumeSession(sessionId: SessionId): Promise<StartSessionResponse>;

  /** Estado actual da sessão */
  getSessionState(sessionId: SessionId): Promise<SessionState | null>;

  /** Submete resposta de exercício (warmup, practice, evaluation) */
  submitExercise(
    sessionId: SessionId,
    submission: ExerciseSubmission,
  ): Promise<SubmitExerciseResponse>;

  /** Solicita hint para exercício actual */
  requestHint(sessionId: SessionId, exerciseId: ExerciseId): Promise<Hint>;

  /** Confirma fim da leitura da Lesson */
  completeLessonPhase(sessionId: SessionId): Promise<PhaseTransitionResponse>;

  /** Submete reflection */
  submitReflection(
    sessionId: SessionId,
    submission: ReflectionSubmission,
  ): Promise<SessionSummary>;

  /** Skip reflection */
  skipReflection(sessionId: SessionId): Promise<SessionSummary>;

  /** Aborta sessão */
  abortSession(sessionId: SessionId, reason?: string): Promise<void>;

  /** Lista sessões recentes */
  listSessions(
    learnerId: LearnerId,
    options?: ListSessionsOptions,
  ): Promise<SessionSummary[]>;
}
```

## Start Session

```typescript
interface StartSessionRequest {
  learnerId: LearnerId;
  packId: PackId;
  goalIds?: GoalId[];
  timeBudgetMin: number;
  sessionType?: 'standard' | 'review_only' | 'exam_prep';
  difficultyBias?: number;
}

interface StartSessionResponse {
  sessionId: SessionId;
  plan: ActivityPlan;
  state: SessionState;
}

interface SessionState {
  sessionId: SessionId;
  learnerId: LearnerId;
  packId: PackId;
  status: SessionStatus;
  currentPhase: SessionPhaseType;
  plan: ActivityPlan;
  phaseState: PhaseState;
  startedAt: Date;
  updatedAt: Date;
  elapsedMs: number;
}

type PhaseState =
  | WarmupPhaseState
  | LessonPhaseState
  | PracticePhaseState
  | EvaluationPhaseState
  | ReflectionPhaseState;

interface WarmupPhaseState {
  phase: 'warmup';
  exercises: Exercise[];
  currentIndex: number;
  results: EvaluationResult[];
}

interface LessonPhaseState {
  phase: 'lesson';
  content: LessonContent | null;
  loading: boolean;
}

interface PracticePhaseState {
  phase: 'practice';
  currentExercise: Exercise | null;
  completedCount: number;
  targetCount: number;
  results: EvaluationResult[];
}

interface EvaluationPhaseState {
  phase: 'evaluation';
  exercises: Exercise[];
  currentIndex: number;
  results: EvaluationResult[];
}

interface ReflectionPhaseState {
  phase: 'reflection';
  prompts: ReflectionPrompt[];
}
```

## Activity Plan

```typescript
interface ActivityPlan {
  planId: PlanId;
  sessionId: SessionId;
  packId: PackId;
  estimatedDurationMin: number;
  difficultyLevel: number;
  targetConceptIds: ConceptId[];
  phases: PlannedPhase[];
  rationale: string;
  metadata: ActivityPlanMetadata;
}

interface PlannedPhase {
  type: SessionPhaseType;
  durationMin: number;
  conceptIds: ConceptId[];
  exerciseCount?: number;
  style?: TeachingStyle;
  format?: 'quiz' | 'freeform' | 'mixed';
  priority: number;
}

interface ActivityPlanMetadata {
  reviewCount: number;
  newConceptCount: number;
  reinforcementCount: number;
  algorithmVersion: string;
}
```

## Exercise e Submissão

```typescript
interface Exercise {
  id: ExerciseId;
  type: ExerciseType;
  conceptIds: ConceptId[];
  difficulty: number;
  prompt: string;
  instructions?: string;
  media?: ExerciseMedia;
  payload: ExercisePayload;
  hints: Hint[];
  maxHints: number;
  timeLimitSec?: number;
  metadata: ExerciseMetadata;
}

type ExercisePayload =
  | MultipleChoicePayload
  | FillBlankPayload
  | TranslationPayload
  | ListeningPayload
  | SpeakingPromptPayload;

interface ExerciseSubmission {
  exerciseId: ExerciseId;
  payload: SubmissionPayload;
  latencyMs: number;
  hintsUsed: number;
  confidenceRating?: 1 | 2 | 3 | 4 | 5;
}

type SubmissionPayload =
  | { type: 'multiple_choice'; selectedOptionIds: string[] }
  | { type: 'fill_blank'; answers: Record<string, string> }
  | { type: 'translation'; text: string }
  | { type: 'listening'; subPayload: SubmissionPayload }
  | { type: 'speaking_prompt'; text: string };

interface SubmitExerciseResponse {
  result: EvaluationResult;
  nextExercise?: Exercise;
  phaseComplete: boolean;
  phaseTransition?: PhaseTransitionResponse;
}

interface EvaluationResult {
  exerciseId: ExerciseId;
  correct: boolean;
  partialCredit: number;
  score: number;
  feedback: string;
  detailedFeedback?: string;
  misconceptionTags?: string[];
  latencyMs: number;
  hintsUsed: number;
  masteryDelta?: number;
}

interface PhaseTransitionResponse {
  previousPhase: SessionPhaseType;
  nextPhase: SessionPhaseType;
  payload?: LessonContent | ReflectionPrompt[];
}
```

## Lesson e Reflection

```typescript
interface LessonContent {
  conceptIds: ConceptId[];
  sections: LessonSection[];
  estimatedReadMin: number;
  style: TeachingStyle;
}

interface LessonSection {
  heading: string;
  body: string;
  citations: RagCitation[];
  checkpoint?: { question: string; expectedKeywords: string[] };
}

interface RagCitation {
  chunkId: string;
  documentId: string;
  excerpt: string;
  score: number;
}

interface ReflectionPrompt {
  id: string;
  text: string;
  category: 'difficulty' | 'application' | 'strategy' | 'forward';
}

interface ReflectionSubmission {
  responses: Array<{ promptId: string; answer: string }>;
  skipped: boolean;
}
```

## Mastery

```typescript
interface MasterySnapshot {
  learnerId: LearnerId;
  packId: PackId;
  scores: Record<ConceptId, MasteryRecord>;
  globalMastery: number;
  capturedAt: Date;
}

interface MasteryRecord {
  conceptId: ConceptId;
  mastery: number;
  accuracyNorm: number;
  timeNorm: number;
  retentionNorm: number;
  confidenceNorm: number;
  lastPracticedAt?: Date;
  lastDifficulty: number;
}

interface MasteryCalculatorPort {
  getSnapshot(learnerId: LearnerId, packId: PackId): Promise<MasterySnapshot>;
  previewDelta(
    conceptId: ConceptId,
    attempt: AttemptRecord,
  ): Promise<number>;
}
```

## Knowledge Graph Port

```typescript
interface CurriculumPort {
  getConcept(conceptId: ConceptId): Promise<ConceptNode | null>;
  getGraph(packId: PackId): Promise<CurriculumGraph>;
  getUnlockedConcepts(
    packId: PackId,
    mastery: Record<ConceptId, number>,
  ): Promise<ConceptId[]>;
  getLearningPath(
    goalConceptId: ConceptId,
    mastery: Record<ConceptId, number>,
  ): Promise<ConceptId[]>;
  isUnlocked(
    conceptId: ConceptId,
    mastery: Record<ConceptId, number>,
  ): Promise<boolean>;
}

interface ConceptNode {
  id: ConceptId;
  title: string;
  description?: string;
  domain: string;
  level: string;
  importance: number;
  estimatedMinutes: number;
  tags: string[];
  documentRefs: string[];
  unlockPolicy: UnlockPolicy;
}

interface CurriculumGraph {
  packId: PackId;
  concepts: ConceptNode[];
  edges: ConceptEdge[];
}
```

## Goal Service Port

```typescript
interface GoalServicePort {
  create(input: CreateGoalInput): Promise<LearningGoal>;
  update(goalId: GoalId, patch: UpdateGoalInput): Promise<LearningGoal>;
  pause(goalId: GoalId): Promise<void>;
  resume(goalId: GoalId): Promise<void>;
  abandon(goalId: GoalId): Promise<void>;
  getActive(learnerId: LearnerId): Promise<LearningGoal[]>;
  getProgress(goalId: GoalId): Promise<GoalProgress>;
  suggest(learnerId: LearnerId, packId: PackId): Promise<GoalSuggestion[]>;
}

interface LearningGoal {
  id: GoalId;
  learnerId: LearnerId;
  packId: PackId;
  type: GoalType;
  title: string;
  description?: string;
  status: GoalStatus;
  priority: number;
  targetConceptIds: ConceptId[];
  targetMastery: number;
  targetCount?: number;
  targetMinutes?: number;
  dueDate?: Date;
  createdAt: Date;
  updatedAt: Date;
  completedAt?: Date;
  metadata: Record<string, unknown>;
}

interface GoalProgress {
  goalId: GoalId;
  progressPct: number;
  conceptsMastered: number;
  conceptsTotal: number;
  averageMastery: number;
  estimatedCompletionDate?: Date;
  learningPathRemaining: ConceptId[];
  atRisk: boolean;
}

interface CreateGoalInput {
  learnerId: LearnerId;
  packId: PackId;
  type: GoalType;
  title: string;
  targetConceptIds: ConceptId[];
  targetMastery?: number;
  priority?: number;
  dueDate?: Date;
}

type UpdateGoalInput = Partial<
  Pick<LearningGoal, 'title' | 'description' | 'priority' | 'dueDate' | 'targetConceptIds'>
>;
```

## Gamification Port

```typescript
interface GamificationPort {
  getProfile(learnerId: LearnerId): Promise<GamificationProfile>;
  getBadgeDefinitions(): Promise<BadgeDefinition[]>;
  getEarnedBadges(learnerId: LearnerId): Promise<BadgeEarned[]>;
}

interface GamificationProfile {
  learnerId: LearnerId;
  totalXP: number;
  level: number;
  streak: StreakState;
  todayXP: number;
  badgesEarned: BadgeEarned[];
  updatedAt: Date;
}

interface StreakState {
  currentStreak: number;
  longestStreak: number;
  lastQualifiedDate?: string;
  freezesRemaining: number;
}

interface BadgeDefinition {
  id: BadgeId;
  title: string;
  description: string;
  icon: string;
  category: string;
  xpReward: number;
  hidden?: boolean;
}

interface BadgeEarned {
  badgeId: BadgeId;
  earnedAt: Date;
  sessionId?: SessionId;
}
```

## Planner Port

```typescript
interface PlannerPort {
  createPlan(request: PlanRequest): Promise<ActivityPlan>;
}

interface PlanRequest {
  learnerId: LearnerId;
  packId: PackId;
  goalIds?: GoalId[];
  timeBudgetMin: number;
  masterySnapshot: Record<ConceptId, number>;
  reviewQueue: ReviewItem[];
  errorConceptIds?: ConceptId[];
  blockedConceptIds?: ConceptId[];
  twinHints?: TwinPlanningHints;
  difficultyBias?: number;
  sessionType?: 'standard' | 'review_only' | 'exam_prep';
}

interface ReviewItem {
  conceptId: ConceptId;
  priority: 'high' | 'medium' | 'low';
  dueAt: Date;
  intervalDays: number;
  easeFactor: number;
}

interface TwinPlanningHints {
  preferredStyle?: TeachingStyle;
  frustrationTolerance?: number;
  recentSessionCount?: number;
}
```

## Session Summary

```typescript
interface SessionSummary {
  sessionId: SessionId;
  learnerId: LearnerId;
  packId: PackId;
  durationMin: number;
  phasesCompleted: SessionPhaseType[];
  conceptsTouched: ConceptId[];
  masteryDeltas: Record<ConceptId, number>;
  exercisesTotal: number;
  exercisesCorrect: number;
  accuracyPct: number;
  xpEarned: number;
  badgesEarned: BadgeId[];
  streakAfter: number;
  reflectionSkipped: boolean;
  startedAt: Date;
  completedAt: Date;
}

interface ListSessionsOptions {
  limit?: number;
  offset?: number;
  since?: Date;
}
```

## Eventos de Domínio

```typescript
type LearningDomainEvent =
  | { type: 'SessionStarted'; payload: SessionStartedPayload }
  | { type: 'PhaseCompleted'; payload: PhaseCompletedPayload }
  | { type: 'ExerciseSubmitted'; payload: ExerciseSubmittedPayload }
  | { type: 'MasteryUpdated'; payload: MasteryUpdatedPayload }
  | { type: 'ConceptUnlocked'; payload: ConceptUnlockedPayload }
  | { type: 'SessionCompleted'; payload: SessionSummary }
  | { type: 'SessionAborted'; payload: SessionAbortedPayload }
  | { type: 'GoalProgressUpdated'; payload: GoalProgressUpdatedPayload };

interface MasteryUpdatedPayload {
  learnerId: LearnerId;
  conceptId: ConceptId;
  previousMastery: number;
  newMastery: number;
  sessionId: SessionId;
}

interface ConceptUnlockedPayload {
  learnerId: LearnerId;
  conceptId: ConceptId;
  unlockedBy: ConceptId[];
}
```

## Erros

```typescript
type LearningErrorCode =
  | 'SESSION_NOT_FOUND'
  | 'INVALID_PHASE_TRANSITION'
  | 'EXERCISE_NOT_FOUND'
  | 'PLANNING_FAILED'
  | 'NO_UNLOCKED_CONCEPTS'
  | 'PACK_NOT_LOADED'
  | 'SESSION_ALREADY_ACTIVE'
  | 'GOAL_LIMIT_EXCEEDED';

class LearningError extends Error {
  constructor(
    public readonly code: LearningErrorCode,
    message: string,
    public readonly details?: Record<string, unknown>,
  ) {
    super(message);
    this.name = 'LearningError';
  }
}
```

## Injeção de Dependências

```typescript
interface LearningEngineDependencies {
  planner: PlannerPort;
  teacher: TeacherPort;
  examiner: ExaminerPort;
  reflection: ReflectionPort;
  memory: MemoryPort;
  curriculum: CurriculumPort;
  gamification: GamificationPort;
  goals: GoalServicePort;
  mastery: MasteryCalculatorPort;
  eventBus: EventBus;
}

/** Factory */
function createLearningService(deps: LearningEngineDependencies): LearningService;
```

## Exemplo de Uso (UI)

```typescript
const learning = createLearningService(deps);

const { sessionId, state } = await learning.startSession({
  learnerId: 'learner-1',
  packId: 'english',
  goalIds: ['goal-greetings'],
  timeBudgetMin: 45,
});

// Warm-up / practice loop
const response = await learning.submitExercise(sessionId, {
  exerciseId: state.phaseState.currentExercise!.id,
  payload: { type: 'multiple_choice', selectedOptionIds: ['opt-b'] },
  latencyMs: 4200,
  hintsUsed: 0,
  confidenceRating: 4,
});

if (response.phaseComplete && response.phaseTransition?.nextPhase === 'lesson') {
  await learning.completeLessonPhase(sessionId);
}

// ... após evaluation
const summary = await learning.submitReflection(sessionId, {
  responses: [{ promptId: 'p1', answer: 'Preciso praticar mais listening.' }],
  skipped: false,
});
```

## Versionamento

| Versão API | Alterações |
|------------|------------|
| `1.0.0` | MVP — 5 tipos exercício, 6 fases |
| `1.1.0` (plan) | `ordering`, voice speaking |

Campo `apiVersion` em `package.json` do learning-engine.

## Referências

- Comportamento das fases: **09_Session_Flow**
- Planner: **02_Lesson_Planner**
- Memory API: Parte 4 **10_Memory_API**
- RAG API: Parte 6 **10_RAG_API**

---

*A Learning API é o contrato estável entre pedagogia e interface — tipos explícitos para cada fase do percurso de aprendizagem.*
