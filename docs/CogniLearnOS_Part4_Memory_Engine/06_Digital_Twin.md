# Digital Twin

## Objetivo

Especificar o modelo completo do **Digital Twin** — representação computacional multidimensional do estado de aprendizagem de cada aluno no CogniLearn OS.

## Definição

O Digital Twin não é um tipo de memória. É uma **vista materializada** derivada de memórias, sessões, exercícios, reviews e preferências — otimizada para consulta rápida por agentes e UI.

```
Memórias (4 tipos) + Sessões + Reviews + Goals
                    │
                    ▼
            ┌───────────────┐
            │ Digital Twin  │  ← materializado em SQLite
            └───────────────┘
                    │
        ┌───────────┼───────────┐
        ▼           ▼           ▼
    Planner     Teacher    Dashboard
```

## Schema TypeScript Completo

```typescript
interface DigitalTwin {
  learnerId: string;
  version: number;               // incrementa a cada update
  updatedAt: Date;

  // === DIMENSÕES PRINCIPAIS ===
  mastery: MasteryDimension;
  retention: RetentionDimension;
  confidence: ConfidenceDimension;
  motivation: MotivationDimension;
  learningSpeed: LearningSpeedDimension;
  preferences: PreferencesDimension;
  goals: GoalsDimension;

  // === DIMENSÕES ESTENDIDAS ===
  cognitiveProfile: CognitiveProfile;
  engagementHistory: EngagementHistory;
  errorProfile: ErrorProfile;
  reviewProfile: ReviewProfile;
  sessions: SessionSummary;
  knowledgeMap: KnowledgeMapSnapshot;

  // === METADADOS ===
  meta: TwinMetadata;
}

// ─────────────────────────────────────────
// 1. MASTERY — domínio por tópico/domínio
// ─────────────────────────────────────────

interface MasteryDimension {
  global: number;                          // 0.0–1.0 média ponderada
  byTopic: Record<string, TopicMastery>;
  byDomain: Record<string, number>;        // ex: "mathematics": 0.72
  trend: 'improving' | 'stable' | 'declining';
  trendDelta: number;                      // mudança últimas 4 semanas
  strongestTopics: string[];               // top 5 topicIds
  weakestTopics: string[];                 // bottom 5 topicIds
  lastAssessedAt: Date;
}

interface TopicMastery {
  topicId: string;
  topicName: string;
  level: number;                           // 0.0–1.0
  confidence: number;                      // confiança na estimativa
  lastPracticedAt?: Date;
  practiceCount: number;
  exerciseCount: number;
  averageScore: number;
  masteryHistory: MasteryDataPoint[];      // últimos 30 pontos
}

interface MasteryDataPoint {
  date: Date;
  level: number;
  source: 'session' | 'review' | 'diagnostic';
}

// ─────────────────────────────────────────
// 2. RETENTION — retenção de longo prazo
// ─────────────────────────────────────────

interface RetentionDimension {
  global: number;                          // 0.0–1.0
  byTopic: Record<string, number>;
  decayRate: number;                       // taxa média de esquecimento
  reviewCompliance: number;                  // % reviews feitas no prazo
  sm2AverageEase: number;                  // média ease factor SM-2
  atRiskTopics: string[];                  // retenção < 0.5
  lastReviewAt?: Date;
}

// ─────────────────────────────────────────
// 3. CONFIDENCE — autoconfiança por área
// ─────────────────────────────────────────

interface ConfidenceDimension {
  global: number;                          // 0.0–1.0
  byTopic: Record<string, number>;
  calibration: number;                     // alinhamento confiança vs performance
  overconfidentTopics: string[];           // confidence >> mastery
  underconfidentTopics: string[];          // confidence << mastery
  trend: 'growing' | 'stable' | 'shrinking';
}

// ─────────────────────────────────────────
// 4. MOTIVATION — estado motivacional
// ─────────────────────────────────────────

interface MotivationDimension {
  score: number;                           // 0.0–1.0
  streak: StreakInfo;
  recentAchievements: Achievement[];
  engagementTrend: 'up' | 'down' | 'stable';
  riskOfDropout: number;                   // 0.0–1.0
  lastMotivationEvent?: Date;
  triggers: MotivationTrigger[];           // o que funciona para este aluno
}

interface StreakInfo {
  current: number;                         // dias consecutivos
  longest: number;
  lastStudyDate?: Date;
  atRisk: boolean;                         // não estudou ontem
}

interface Achievement {
  id: string;
  title: string;
  unlockedAt: Date;
  category: string;
}

interface MotivationTrigger {
  type: 'streak' | 'progress' | 'badge' | 'social' | 'curiosity';
  effectiveness: number;                 // 0.0–1.0
}

// ─────────────────────────────────────────
// 5. LEARNING SPEED — ritmo de aprendizagem
// ─────────────────────────────────────────

interface LearningSpeedDimension {
  relativePace: number;                    // 1.0 = média; >1 mais rápido
  topicsPerWeek: number;
  minutesPerWeek: number;
  averageSessionDurationMin: number;
  timeToMasteryDays: Record<string, number>;  // topicId → dias até 0.8
  paceTrend: 'accelerating' | 'stable' | 'slowing';
  comparedToSelfBaseline: number;          // ratio vs primeiras 4 semanas
}

// ─────────────────────────────────────────
// 6. PREFERENCES — preferências de estudo
// ─────────────────────────────────────────

interface PreferencesDimension {
  learningStyle: 'visual' | 'auditory' | 'kinesthetic' | 'reading' | 'mixed';
  learningStyleConfidence: number;
  teachingStyle: 'socratic' | 'direct' | 'interactive' | 'mixed';
  sessionDurationMin: number;            // preferida
  sessionDurationRange: [number, number];
  preferredTimeOfDay?: 'morning' | 'afternoon' | 'evening';
  reviewModality: 'practice' | 're_read' | 'flashcards' | 'mixed';
  language: string;                        // pt-PT, en-US
  difficultyPreference: 'challenging' | 'comfortable' | 'adaptive';
  hintTolerance: 'low' | 'medium' | 'high';
  contentDensity: 'concise' | 'detailed' | 'adaptive';
}

// ─────────────────────────────────────────
// 7. GOALS — objetivos de aprendizagem
// ─────────────────────────────────────────

interface GoalsDimension {
  active: Goal | null;
  queue: Goal[];
  completed: GoalSummary[];
  alignmentScore: number;                  // sessões alinhadas com goal / total
}

interface Goal {
  id: string;
  title: string;
  description?: string;
  targetTopicIds: string[];
  targetMastery: number;
  deadline?: Date;
  progress: number;                        // 0.0–1.0
  createdAt: Date;
  status: 'active' | 'paused';
}

interface GoalSummary {
  id: string;
  title: string;
  completedAt: Date;
  finalProgress: number;
}

// ─────────────────────────────────────────
// DIMENSÕES ESTENDIDAS
// ─────────────────────────────────────────

interface CognitiveProfile {
  helpSeekingTendency: number;           // 0.0–1.0
  persistenceScore: number;                // continua após erros
  abstractionLevel: number;                // lida bem com conceitos abstratos
  transferAbility: number;                 // aplica conhecimento a novos contextos
  attentionSpan: number;                   // minutos de foco estimado
  errorRecoveryRate: number;               // melhora após feedback
}

interface EngagementHistory {
  totalSessions: number;
  totalMinutes: number;
  averageEngagementScore: number;
  recentSessions: RecentSessionSummary[];  // últimas 10
  weeklyActivity: WeeklyActivity[];        // últimas 12 semanas
  longestGapDays: number;
  averageSessionsPerWeek: number;
}

interface RecentSessionSummary {
  sessionId: string;
  date: Date;
  durationMin: number;
  score: number;
  topics: string[];
  engagementScore: number;
}

interface WeeklyActivity {
  weekStart: Date;
  sessions: number;
  minutes: number;
  averageScore: number;
}

interface ErrorProfile {
  activeCount: number;
  resolvedCount: number;
  topMisconceptions: MisconceptionSummary[];
  errorRate: number;                       // erros / exercícios
  improvingTopics: string[];               // error rate a descer
}

interface MisconceptionSummary {
  misconception: string;
  topicId: string;
  frequency: number;
  severity: string;
}

interface ReviewProfile {
  dueToday: number;
  overdue: number;
  completedThisWeek: number;
  averageRetention: number;
  nextReviewAt?: Date;
  queue: ReviewQueueItem[];
}

interface ReviewQueueItem {
  topicId: string;
  topicName: string;
  dueAt: Date;
  priority: 'high' | 'medium' | 'low';
  intervalDays: number;
}

interface SessionSummary {
  last?: RecentSessionSummary;
  total: number;
  averageScore: number;
  averageDurationMin: number;
  lastReflectionAt?: Date;
}

interface KnowledgeMapSnapshot {
  totalConcepts: number;
  masteredConcepts: number;                // mastery >= 0.8
  inProgressConcepts: number;
  unexploredConcepts: number;
  coveragePercent: number;
}

interface TwinMetadata {
  createdAt: Date;
  diagnosticCompleted: boolean;
  onboardingCompleted: boolean;
  lastConsolidationAt: Date;
  memoryCount: number;
  dataQualityScore: number;                // 0.0–1.0 completude dos dados
}
```

## Schema SQLite

```sql
CREATE TABLE digital_twins (
  learner_id TEXT PRIMARY KEY REFERENCES learners(id),
  version INTEGER NOT NULL DEFAULT 1,
  data TEXT NOT NULL,              -- JSON serializado do DigitalTwin
  summary TEXT NOT NULL,           -- resumo compacto para prompts (<800 tokens)
  updated_at INTEGER NOT NULL
);

CREATE INDEX idx_digital_twins_updated
  ON digital_twins (updated_at DESC);
```

### Campo `summary`

Texto pré-computado para injeção rápida em prompts (Parte 3):

```
Mastery: 0.72 (trend: improving)
Goal: Complete Algebra Fundamentals (progress: 65%)
Weak topics: fractions, quadratic-equations
Strong: linear-equations, basic-arithmetic
Style: visual | Sessions: 25min preferred
Motivation: 0.78 | Streak: 5 days
Last session: 2026-06-25, 80% score, 45min
Reviews due: 3
Active errors: 2 (mitosis/meiosis, sign-transposition)
```

## Atualização do Twin

### Triggers

| Evento | Dimensões afetadas |
|--------|-------------------|
| `session.completed` | mastery, confidence, engagement, sessions, learningSpeed |
| `reflection.complete` | mastery, motivation, preferences, errorProfile |
| `memory.created/merged` | knowledgeMap, errorProfile, preferences |
| `review.completed` | retention, reviewProfile, mastery |
| `goal.updated` | goals |
| `streak.updated` | motivation |
| `consolidation.complete` | meta, dataQualityScore |

### Pipeline de refresh

```typescript
class DigitalTwinService {
  async refresh(learnerId: string, trigger: TwinUpdateTrigger): Promise<DigitalTwin> {
    const current = await this.repo.get(learnerId);
    const memories = await memoryRepo.findActiveByLearner(learnerId);
    const sessions = await sessionRepo.findRecent(learnerId, 50);
    const reviews = await reviewRepo.findByLearner(learnerId);

    const twin = {
      ...current,
      mastery: computeMastery(sessions, memories),
      retention: computeRetention(reviews, memories),
      confidence: computeConfidence(sessions, memories),
      motivation: computeMotivation(sessions, memories),
      learningSpeed: computeLearningSpeed(sessions),
      preferences: derivePreferences(memories),
      goals: await goalService.getGoalsDimension(learnerId),
      cognitiveProfile: computeCognitiveProfile(sessions, memories),
      engagementHistory: computeEngagement(sessions),
      errorProfile: computeErrorProfile(memories),
      reviewProfile: computeReviewProfile(reviews),
      sessions: computeSessionSummary(sessions),
      knowledgeMap: computeKnowledgeMap(memories),
      version: current.version + 1,
      updatedAt: new Date(),
      meta: { ...current.meta, lastConsolidationAt: new Date() },
    };

    twin.meta.dataQualityScore = assessDataQuality(twin);
    const summary = this.compactForPrompt(twin);

    await this.repo.upsert(learnerId, twin, summary);
    eventBus.emit('twin.updated', { learnerId });

    return twin;
  }
}
```

### Aplicar Reflection Report

```typescript
async applyReflection(report: ReflectionReport): Promise<void> {
  const twin = await this.get(report.learnerId);

  for (const [topicId, delta] of Object.entries(report.masteryDelta)) {
    const current = twin.mastery.byTopic[topicId]?.level ?? 0;
    twin.mastery.byTopic[topicId] = {
      ...twin.mastery.byTopic[topicId],
      level: clamp(current + delta, 0, 1),
      lastPracticedAt: new Date(),
    };
  }

  twin.motivation.score = twin.motivation.score * 0.7 + report.engagementScore * 0.3;
  twin.preferences.teachingStyle = report.effectiveTeachingStyle;
  twin.sessions.lastReflectionAt = new Date();

  await this.refresh(report.learnerId, 'reflection');
}
```

## Cálculos Principais

### Mastery global

```typescript
function computeGlobalMastery(byTopic: Record<string, TopicMastery>): number {
  const topics = Object.values(byTopic);
  if (topics.length === 0) return 0;

  const weighted = topics.reduce((sum, t) => {
    const weight = Math.max(1, t.practiceCount);
    return sum + t.level * weight;
  }, 0);

  const totalWeight = topics.reduce((sum, t) => sum + Math.max(1, t.practiceCount), 0);
  return weighted / totalWeight;
}
```

### Retention global

```typescript
function computeRetention(reviews: ReviewRecord[]): number {
  if (reviews.length === 0) return 0.5;  // default neutro

  const recent = reviews.filter(r => daysSince(r.lastReviewAt) < 30);
  const avgQuality = mean(recent.map(r => r.quality / 5));  // SM-2 quality 0-5
  const compliance = recent.filter(r => !r.overdue).length / Math.max(1, recent.length);

  return avgQuality * 0.6 + compliance * 0.4;
}
```

### Risk of dropout

```typescript
function computeDropoutRisk(twin: DigitalTwin): number {
  let risk = 0;

  if (twin.motivation.streak.atRisk) risk += 0.3;
  if (twin.engagementHistory.averageSessionsPerWeek < 1) risk += 0.25;
  if (twin.motivation.score < 0.4) risk += 0.2;
  if (twin.engagementHistory.longestGapDays > 14) risk += 0.15;
  if (twin.mastery.trend === 'declining') risk += 0.1;

  return Math.min(1.0, risk);
}
```

## Snapshot para Agentes

```typescript
interface DigitalTwinSnapshot {
  learnerId: string;
  summary: string;               // campo summary pré-computado
  mastery: { global: number; weakest: string[]; strongest: string[] };
  motivation: { score: number; streak: number };
  preferences: Pick<PreferencesDimension, 'learningStyle' | 'teachingStyle' | 'sessionDurationMin' | 'language'>;
  goals: { active: Goal | null };
  reviewDue: number;
  activeErrors: number;
}
```

## Inicialização (Onboarding)

Twin criado após diagnóstico inicial:

```typescript
function createInitialTwin(learnerId: string, diagnostic: DiagnosticResult): DigitalTwin {
  return {
    learnerId,
    version: 1,
    updatedAt: new Date(),
    mastery: {
      global: diagnostic.overallScore,
      byTopic: diagnostic.topicScores,
      byDomain: diagnostic.domainScores,
      trend: 'stable',
      trendDelta: 0,
      strongestTopics: [],
      weakestTopics: diagnostic.weakTopics,
      lastAssessedAt: new Date(),
    },
    retention: { global: 0.5, byTopic: {}, decayRate: 0.03, reviewCompliance: 1, sm2AverageEase: 2.5, atRiskTopics: [] },
    confidence: { global: 0.5, byTopic: {}, calibration: 0.5, overconfidentTopics: [], underconfidentTopics: [], trend: 'stable' },
    motivation: { score: 0.7, streak: { current: 0, longest: 0, atRisk: false }, recentAchievements: [], engagementTrend: 'stable', riskOfDropout: 0, triggers: [] },
    learningSpeed: { relativePace: 1.0, topicsPerWeek: 0, minutesPerWeek: 0, averageSessionDurationMin: 30, timeToMasteryDays: {}, paceTrend: 'stable', comparedToSelfBaseline: 1.0 },
    preferences: diagnostic.preferences,
    goals: { active: null, queue: [], completed: [], alignmentScore: 0 },
    cognitiveProfile: { helpSeekingTendency: 0.5, persistenceScore: 0.5, abstractionLevel: 0.5, transferAbility: 0.5, attentionSpan: 25, errorRecoveryRate: 0.5 },
    engagementHistory: { totalSessions: 0, totalMinutes: 0, averageEngagementScore: 0, recentSessions: [], weeklyActivity: [], longestGapDays: 0, averageSessionsPerWeek: 0 },
    errorProfile: { activeCount: 0, resolvedCount: 0, topMisconceptions: [], errorRate: 0, improvingTopics: [] },
    reviewProfile: { dueToday: 0, overdue: 0, completedThisWeek: 0, averageRetention: 0.5, queue: [] },
    sessions: { total: 0, averageScore: 0, averageDurationMin: 0 },
    knowledgeMap: { totalConcepts: 0, masteredConcepts: 0, inProgressConcepts: 0, unexploredConcepts: 0, coveragePercent: 0 },
    meta: { createdAt: new Date(), diagnosticCompleted: true, onboardingCompleted: true, lastConsolidationAt: new Date(), memoryCount: 0, dataQualityScore: 0.3 },
  };
}
```

## Testes

| Caso | Assert |
|------|--------|
| `refresh_after_session` | mastery.global atualizado |
| `reflection_applies_delta` | byTopic level += delta |
| `summary_under_800_tokens` | token count OK |
| `dropout_risk_high` | streak at risk + low motivation |
| `initial_twin_from_diagnostic` | weakestTopics preenchido |

## Próximo Documento

[07_Memory_Consolidation.md](./07_Memory_Consolidation.md) — pipeline de consolidação.
