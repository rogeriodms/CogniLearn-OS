# Analytics API — Interfaces TypeScript

## Objetivo

Definir as **interfaces TypeScript públicas** do Analytics Engine — contrato entre o subsistema de analytics e os consumidores (UI mobile, Planner, agentes, testes).

## Localização no Monorepo

```
packages/
└── analytics-engine/
    ├── src/
    │   ├── api/              ← interfaces públicas (este documento)
    │   ├── application/
    │   ├── domain/
    │   ├── infrastructure/
    │   └── index.ts          ← re-exports
    └── package.json
```

## Export Público

```typescript
// packages/analytics-engine/src/index.ts

export type {
  IAnalyticsService,
  IEventIngestionService,
  IRecommendationService,
  IReportService,
  DashboardDto,
  DashboardFilters,
  DashboardPeriod,
  KpiSnapshot,
  StudyTimeKpi,
  StreakKpi,
  MasteryGrowthKpi,
  RetentionRateKpi,
  ConfidenceIndexKpi,
  ConceptMasterySeries,
  RetentionCurve,
  Recommendation,
  PlannerHint,
  ReportRequest,
  ReportMetadata,
  AnalyticsExportBundle,
  DomainEventEnvelope,
} from './api';

export { AnalyticsService } from './application/analytics.service';
export { createAnalyticsModule } from './composition-root';
```

---

## Tipos Fundamentais

```typescript
type LearnerId = string;
type ConceptId = string;
type PackId = string;
type SessionId = string;
type EventId = string;
type ReportId = string;
type RecommendationId = string;

type DashboardPeriod = '7d' | '30d' | '90d' | 'all';
type KpiId =
  | 'KPI-STUDY-TIME'
  | 'KPI-STREAK'
  | 'KPI-MASTERY-GROWTH'
  | 'KPI-RETENTION-RATE'
  | 'KPI-CONFIDENCE-INDEX'
  | 'KPI-ACCURACY'
  | 'KPI-MASTERY-GLOBAL'
  | 'KPI-CONCEPTS-MASTERED'
  | 'KPI-GAP-LIST'
  | 'KPI-SESSIONS';
```

---

## IAnalyticsService — Serviço Principal

```typescript
interface IAnalyticsService {
  /**
   * Dashboard completo para o ecrã Home / Progress.
   * AC-RF009-01: deve completar em < 2s com cache quente.
   */
  getDashboard(
    learnerId: LearnerId,
    filters: DashboardFilters,
  ): Promise<DashboardDto>;

  /**
   * KPI individual — útil para widgets isolados.
   */
  getKpiSnapshot(
    learnerId: LearnerId,
    kpiId: KpiId,
    period: DashboardPeriod,
  ): Promise<KpiSnapshot>;

  /**
   * Série temporal de mastery para um conceito.
   */
  getConceptMasterySeries(
    learnerId: LearnerId,
    conceptId: ConceptId,
    options?: { downsample?: boolean; maxPoints?: number },
  ): Promise<ConceptMasterySeries>;

  /**
   * Curva de retenção agregada ou por conceito.
   */
  getRetentionCurve(
    learnerId: LearnerId,
    conceptId?: ConceptId,
  ): Promise<RetentionCurve>;

  /**
   * Comparação entre dois períodos.
   */
  compareMasteryPeriods(
    learnerId: LearnerId,
    periodA: { start: string; end: string },
    periodB: { start: string; end: string },
  ): Promise<MasteryComparison>;

  /**
   * Export completo para backup / GDPR.
   */
  exportAllData(learnerId: LearnerId): Promise<AnalyticsExportBundle>;

  /**
   * Eliminar todos os dados analytics do learner.
   */
  purgeAllData(learnerId: LearnerId): Promise<void>;

  /**
   * Rebuild agregados a partir de eventos (recovery / dev).
   */
  rebuildAggregates(learnerId: LearnerId): Promise<RebuildResult>;
}
```

### DashboardFilters

```typescript
interface DashboardFilters {
  period: DashboardPeriod;
  packId?: PackId;
  conceptDomain?: string;
}
```

### KpiSnapshot

```typescript
interface KpiSnapshot {
  kpiId: KpiId;
  period: DashboardPeriod;
  calculatedAt: string;
  value: StudyTimeKpi | StreakKpi | MasteryGrowthKpi | RetentionRateKpi
       | ConfidenceIndexKpi | number | GapListKpi;
}
```

### RebuildResult

```typescript
interface RebuildResult {
  eventsProcessed: number;
  durationMs: number;
  aggregatesRebuilt: number;
  errors: Array<{ eventId: EventId; message: string }>;
}
```

---

## IEventIngestionService — Ingestão de Eventos

Usado pelo EventBus e testes de integração.

```typescript
interface IEventIngestionService {
  /**
   * Ingere um evento de domínio. Idempotente por eventId.
   */
  ingest(envelope: DomainEventEnvelope): Promise<IngestResult>;

  /**
   * Batch ingest — optimizado pós-sessão.
   */
  ingestBatch(envelopes: DomainEventEnvelope[]): Promise<IngestResult[]>;

  /**
   * Verifica se evento já foi processado.
   */
  isProcessed(eventId: EventId): Promise<boolean>;
}

interface IngestResult {
  eventId: EventId;
  status: 'processed' | 'skipped_duplicate' | 'failed';
  error?: string;
}
```

---

## IRecommendationService

```typescript
interface IRecommendationService {
  getActive(learnerId: LearnerId): Promise<Recommendation[]>;

  dismiss(learnerId: LearnerId, recommendationId: RecommendationId): Promise<void>;

  recordAction(learnerId: LearnerId, recommendationId: RecommendationId): Promise<void>;

  getPlannerHints(learnerId: LearnerId): Promise<PlannerHint>;

  /**
   * Força re-avaliação de regras (após sessão).
   */
  refresh(learnerId: LearnerId): Promise<Recommendation[]>;
}

interface PlannerHint {
  prioritizeConceptIds: ConceptId[];
  sessionMode?: 'gentle_review' | 'intensive' | 'balanced';
  maxNewConcepts?: number;
}
```

---

## IReportService

```typescript
interface IReportService {
  generate(request: ReportRequest): Promise<ReportMetadata>;

  list(learnerId: LearnerId): Promise<ReportMetadata[]>;

  getFilePath(reportId: ReportId): Promise<string>;

  delete(reportId: ReportId): Promise<void>;

  /**
   * Pré-visualização — base64 ou file URI local.
   */
  getPreviewUri(reportId: ReportId): Promise<string>;
}
```

---

## DTOs de Dashboard (completos)

```typescript
interface DashboardDto {
  learnerId: LearnerId;
  generatedAt: string;
  period: DashboardPeriod;
  greeting: {
    displayName: string;
    streak: StreakKpi;
    dailyGoal: {
      targetMinutes: number;
      completedMinutes: number;
      percentComplete: number;
    };
  };
  summary: {
    masteryGlobal: number;
    masteryGrowth: MasteryGrowthKpi;
    confidenceIndex: ConfidenceIndexKpi;
    studyTime: StudyTimeKpi;
    accuracy: number;
    sessionsCompleted: number;
    conceptsMastered: number;
    retentionRate: RetentionRateKpi;
  };
  continueLearning: {
    packId: PackId;
    packTitle: string;
    nextActivityId: string;
    nextActivityTitle: string;
    estimatedMinutes: number;
  } | null;
  gapList: Array<{
    conceptId: ConceptId;
    conceptTitle: string;
    masteryScore: number;
    packId: PackId;
  }>;
  charts: {
    studyTimeDaily: Array<{ date: string; minutes: number }>;
    masterySparkline: Array<{ date: string; score: number }>;
  };
  highlights: DashboardHighlights;
}

interface DashboardHighlights {
  streakMilestone?: number;
  masteryMilestone?: number;
  comebackAfterGap?: boolean;
}
```

---

## Erros

```typescript
type AnalyticsErrorCode =
  | 'LEARNER_NOT_FOUND'
  | 'INVALID_PERIOD'
  | 'INSUFFICIENT_DATA'
  | 'REPORT_GENERATION_FAILED'
  | 'STORAGE_FULL'
  | 'REBUILD_FAILED'
  | 'EVENT_SCHEMA_UNSUPPORTED';

class AnalyticsError extends Error {
  constructor(
    public readonly code: AnalyticsErrorCode,
    message: string,
    public readonly cause?: unknown,
  ) {
    super(message);
    this.name = 'AnalyticsError';
  }
}
```

---

## Composition Root

```typescript
interface AnalyticsModuleConfig {
  db: DrizzleDatabase;
  clock: IClock;
  logger: ILogger;
  learnerProfilePort: ILearnerProfilePort;
  memoryQueryPort: IMemoryQueryPort;
  plannerPort?: IPlannerPort;
}

function createAnalyticsModule(config: AnalyticsModuleConfig): {
  analyticsService: IAnalyticsService;
  eventIngestion: IEventIngestionService;
  recommendationService: IRecommendationService;
  reportService: IReportService;
  registerEventHandlers: (bus: IEventBus) => void;
};
```

### Registo no EventBus

```typescript
function registerAnalyticsHandlers(
  bus: IEventBus,
  ingestion: IEventIngestionService,
): void {
  const types = [
    'SessionStarted', 'SessionCompleted', 'SessionAborted',
    'AttemptRecorded', 'MasteryUpdated', 'ReviewCompleted',
    'MemoryConsolidated', 'PackImported', 'PackRemoved',
    'RetrievalPerformed', 'InferenceCompleted', 'ReflectionSubmitted',
  ];
  for (const type of types) {
    bus.subscribe(type, (e) => ingestion.ingest(e));
  }
}
```

---

## Ports Externas (dependências)

```typescript
/** Lê displayName e preferences — não escreve */
interface ILearnerProfilePort {
  getProfile(learnerId: LearnerId): Promise<{
    displayName: string;
    preferences: { sessionDurationTarget?: number };
  }>;
}

/** Valida mastery actual para consistency check */
interface IMemoryQueryPort {
  getMasteryScore(learnerId: LearnerId, conceptId: ConceptId): Promise<number>;
  getAllMastery(learnerId: LearnerId): Promise<Record<ConceptId, number>>;
  getOverdueReviews(learnerId: LearnerId): Promise<ReviewSummary[]>;
}
```

---

## Uso na UI (exemplo)

```typescript
// apps/mobile/src/hooks/useDashboard.ts
import { useQuery } from '@tanstack/react-query';
import { analyticsService } from '@/services/analytics';

export function useDashboard(learnerId: string, period: DashboardPeriod) {
  return useQuery({
    queryKey: ['dashboard', learnerId, period],
    queryFn: () => analyticsService.getDashboard(learnerId, { period }),
    staleTime: 60_000,
  });
}
```

---

## Uso em Testes

```typescript
import { createAnalyticsModule, createInMemoryDb } from '@cognilearn/analytics-engine/testing';

const { analyticsService, eventIngestion } = createAnalyticsModule({
  db: createInMemoryDb(),
  clock: new FixedClock('2026-06-25T10:00:00Z'),
  // ...
});

await eventIngestion.ingest(mockSessionCompletedEvent);
const dashboard = await analyticsService.getDashboard(learnerId, { period: '7d' });
expect(dashboard.summary.sessionsCompleted).toBe(1);
```

---

## Versionamento da API

| Versão pacote | Mudança |
|---------------|---------|
| 0.1.0 | MVP — interfaces iniciais |
| 0.2.0 | `compareMasteryPeriods` (P1) |
| 0.3.0 | `getRetentionCurve` com confidence interval |

Breaking changes incrementam major; DTOs usam campos opcionais para evolução.

---

## Referências

- Event Model: [07_Event_Model.md](./07_Event_Model.md)
- Dashboards: [03_Dashboards.md](./03_Dashboards.md)
- Data Layer: Parte 8 — `10_Data_API.md`
- Quality test utilities: Parte 10 — `10_Quality_API.md`
