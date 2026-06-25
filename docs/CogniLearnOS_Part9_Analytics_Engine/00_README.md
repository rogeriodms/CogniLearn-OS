# Parte 9 — Analytics Engine

## Visão Geral

A **Parte 9** define o subsistema de analytics do CogniLearn OS: ingestão de eventos de domínio, cálculo de KPIs pedagógicos, dashboards para o aprendiz, motor de recomendações, relatórios locais e interfaces TypeScript públicas.

### Princípios

| Princípio | Descrição |
|-----------|-----------|
| **100% local** | Todos os cálculos e persistência ocorrem no dispositivo; zero telemetria obrigatória |
| **Event sourcing leve** | Eventos append-only em `analytics_events`; agregados derivados por materialização |
| **Pedagogia primeiro** | Métricas orientadas a progresso real, não vanity metrics |
| **Privacidade por defeito** | Dados nunca saem do dispositivo sem acção explícita do utilizador |
| **Desacoplamento** | Consome domain events; não altera regras de mastery ou memória |

### Stack

```
┌─────────────────────────────────────────────────────────┐
│  Mobile UI — Dashboard, Reports (Parte 7)               │
├─────────────────────────────────────────────────────────┤
│  Analytics API — interfaces públicas (doc 10)           │
├─────────────────────────────────────────────────────────┤
│  Application Services                                   │
│    EventIngestionService, KpiCalculator,                │
│    MasteryTimelineService, RetentionAnalyzer,           │
│    RecommendationEngine, ReportGenerator                │
├─────────────────────────────────────────────────────────┤
│  Domain                                                 │
│    AnalyticsEvent, DailyAggregate, KpiSnapshot,         │
│    RetentionCurve, Recommendation                       │
├─────────────────────────────────────────────────────────┤
│  Infrastructure                                         │
│    AnalyticsEventRepository, AggregateRepository        │
│    PdfReportRenderer, SQLite + Drizzle                  │
└─────────────────────────────────────────────────────────┘
```

### Índice de Documentos

| # | Documento | Conteúdo |
|---|-----------|----------|
| 01 | [Analytics Overview](./01_Analytics_Overview.md) | Arquitectura, fluxos, modelo 100% local |
| 02 | [KPIs](./02_KPIs.md) | Tempo de estudo, streak, mastery growth, retenção, confiança |
| 03 | [Dashboards](./03_Dashboards.md) | Vista do aprendiz, componentes, filtros |
| 04 | [Mastery Tracking](./04_Mastery_Tracking.md) | Evolução de mastery ao longo do tempo |
| 05 | [Retention](./05_Retention.md) | Curvas de retenção e spaced repetition |
| 06 | [Recommendations](./06_Recommendations.md) | Motor de recomendações pedagógicas |
| 07 | [Event Model](./07_Event_Model.md) | Todos os tipos de evento com schemas |
| 08 | [Privacy](./08_Privacy.md) | Zero telemetria, soberania de dados |
| 09 | [Reports](./09_Reports.md) | Relatórios semanais/mensais PDF locais |
| 10 | [Analytics API](./10_Analytics_API.md) | Interfaces TypeScript completas |

### Posição no Ecossistema

```mermaid
flowchart TB
    subgraph Publishers
        LE[learning-engine]
        ME[memory-engine]
        RE[rag-engine]
        LLM[llm-runtime]
        CE[content-engine]
    end

    subgraph Analytics
        BUS[InProcessEventBus]
        ING[Event Ingestion]
        AGG[Aggregates]
        KPI[KPI Calculator]
        DASH[Dashboard Queries]
    end

    subgraph Consumers
        UI[apps/mobile]
        PL[planner-engine]
        DT[digital-twin]
    end

    LE --> BUS
    ME --> BUS
    RE --> BUS
    LLM --> BUS
    CE --> BUS
    BUS --> ING
    ING --> AGG
    AGG --> KPI
    KPI --> DASH
    DASH --> UI
    KPI --> PL
    AGG --> DT
```

### Requisitos Rastreados

| Requisito | Cobertura |
|-----------|-----------|
| RF-009 | Analytics local — dashboard, KPIs, relatórios |
| NFR-OFF-001 | Dashboard funcional em modo avião |
| NFR-SEC-004 | Sem telemetria obrigatória |
| NFR-UX-001 | Dashboard como ecrã principal pós-login |

### Localização no Monorepo

```
packages/
└── analytics-engine/
    ├── src/
    │   ├── domain/
    │   ├── application/
    │   ├── infrastructure/
    │   └── index.ts
    └── tests/
        ├── unit/
        └── integration/
```

### Convenções

- IDs de evento: UUID v4 (`eventId`)
- Timestamps: ISO 8601 UTC em SQLite
- Períodos de agregação: dia civil local do utilizador (timezone do dispositivo)
- Scores de mastery: `REAL` 0.0–1.0
- Percentagens: 0–100 com uma casa decimal na UI

### Glossário

| Termo | Definição |
|-------|-----------|
| **KPI** | Indicador-chave de desempenho pedagógico |
| **Agregado diário** | Snapshot materializado por `(learnerId, date)` |
| **Curva de retenção** | Probabilidade de recall ao longo do tempo por conceito |
| **Índice de confiança** | Métrica composta de auto-avaliação e consistência |
| **Streak** | Dias consecutivos com pelo menos uma sessão qualificada |

### Estado MVP

| Componente | Status |
|------------|--------|
| Event model completo | Especificado |
| KPIs core (6+) | Especificado |
| Dashboard learner view | Especificado |
| Relatórios PDF locais | Especificado (P1) |
| Analytics API | Especificado |
| Implementação código | Planeado |

### Leitura Recomendada

1. Parte 1 — `05_Functional_Requirements.md` (RF-009)
2. Parte 2 — `04_DDD.md` (domain events)
3. Parte 4 — `06_Digital_Twin.md` (fonte de projeções)
4. Parte 8 — `02_SQLite_Schema.md` (tabelas analytics)
5. Parte 10 — `09_Acceptance_Criteria.md` (AC-RF009-*)
