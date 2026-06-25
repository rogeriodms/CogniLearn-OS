# Visão Geral do Analytics Engine

## Objetivo

Definir a arquitectura, responsabilidades e fluxos do **Analytics Engine** — subsistema que transforma eventos de aprendizagem em métricas acionáveis, visualizações e recomendações, **exclusivamente no dispositivo do utilizador**.

## Missão

> Dar ao aprendiz visibilidade clara sobre o seu progresso, hábitos e lacunas — sem sacrificar privacidade nem depender de servidores externos.

### Objetivos mensuráveis

| Objetivo | Métrica |
|----------|---------|
| Actualização pós-sessão | KPIs actualizados em < 500ms após `SessionCompleted` |
| Renderização dashboard | Primeiro paint < 2s (AC-RF009-01) |
| Integridade | Mastery global coerente com scores individuais (AC-RF009-05) |
| Privacidade | 0 bytes de analytics enviados em release default |
| Fiabilidade | Handlers idempotentes — replay seguro de `eventId` |

## Modelo 100% Local

O Analytics Engine é um **bounded context supporting** que nunca inicia comunicação de rede para fins analíticos.

```
┌──────────────────────────────────────────────────────────┐
│                    DISPOSITIVO LOCAL                      │
│                                                           │
│  ┌─────────────┐    ┌──────────────┐    ┌────────────┐  │
│  │ Domain      │───▶│ analytics_   │───▶│ daily_     │  │
│  │ Events      │    │ events       │    │ aggregates │  │
│  └─────────────┘    └──────────────┘    └────────────┘  │
│         │                  │                   │         │
│         │                  ▼                   ▼         │
│         │           ┌──────────────┐    ┌────────────┐  │
│         └──────────▶│ kpi_         │    │ PDF Report │  │
│                     │ snapshots    │    │ (export)   │  │
│                     └──────────────┘    └────────────┘  │
│                                                           │
│  ❌ Sem Firebase Analytics                                │
│  ❌ Sem Sentry de uso (apenas crash opt-in futuro)        │
│  ❌ Sem Google Analytics / Mixpanel                       │
└──────────────────────────────────────────────────────────┘
```

### O que é local vs. o que não é

| Operação | Local? | Notas |
|----------|--------|-------|
| Ingestão de eventos | ✅ | Append-only SQLite |
| Cálculo de KPIs | ✅ | Background após sessão |
| Dashboard | ✅ | TanStack Query + cache local |
| Export PDF/JSON | ✅ | Ficheiro no filesystem do utilizador |
| Download de modelo LLM (setup) | ⚠️ | Única operação que pode usar rede; não é analytics |
| Sync cloud (futuro) | 🔮 | Opt-in explícito; fora do MVP |

## Arquitectura em Camadas

```
┌─────────────────────────────────────────────────────────┐
│  Presentation — DashboardScreen, ProgressScreen (P7)    │
├─────────────────────────────────────────────────────────┤
│  Analytics API — IAnalyticsService (doc 10)             │
├─────────────────────────────────────────────────────────┤
│  Application                                              │
│    IngestDomainEventUseCase                               │
│    RebuildAggregatesUseCase                               │
│    GetDashboardUseCase                                    │
│    GenerateReportUseCase                                  │
│    GetRecommendationsUseCase                              │
├─────────────────────────────────────────────────────────┤
│  Domain                                                   │
│    AnalyticsEvent, DailyAggregate, KpiDefinition          │
│    RetentionCurve, RecommendationRule                     │
├─────────────────────────────────────────────────────────┤
│  Infrastructure                                           │
│    DrizzleAnalyticsEventRepo                              │
│    DrizzleAggregateRepo                                   │
│    LocalPdfRenderer (react-native-pdf-lib ou similar)     │
│    EventBusHandlerRegistry                                │
└─────────────────────────────────────────────────────────┘
```

## Fluxo Principal — Sessão até Dashboard

```mermaid
sequenceDiagram
    participant LE as learning-engine
    participant Bus as EventBus
    participant AN as analytics-engine
    participant DB as SQLite
    participant UI as Dashboard

    LE->>Bus: SessionStarted
    Bus->>AN: handler (append event)
    AN->>DB: INSERT analytics_events

    loop Cada exercício
        LE->>Bus: AttemptRecorded
        Bus->>AN: handler
        AN->>DB: INSERT analytics_events
    end

    LE->>Bus: SessionCompleted
    Bus->>AN: handler
    AN->>DB: INSERT + UPDATE daily_aggregates
    AN->>AN: recalculate KPIs
    AN->>DB: UPSERT kpi_snapshots

    UI->>AN: getDashboard(learnerId, period)
    AN->>DB: SELECT aggregates + snapshots
    AN-->>UI: DashboardDto
```

## Event Sourcing Leve

O Analytics Engine adopta **event sourcing leve** — não reconstrói todo o estado a partir de eventos, mas mantém:

1. **Log append-only** (`analytics_events`) — fonte de verdade auditável
2. **Agregados materializados** (`daily_aggregates`) — performance de leitura
3. **Snapshots de KPI** (`kpi_snapshots`) — cache por período

### Porquê não full event sourcing?

| Factor | Decisão |
|--------|---------|
| Complexidade | MVP prioriza simplicidade |
| Volume | ~50–200 eventos/sessão; SQLite aguenta |
| Replay | Suportado para rebuild manual (dev/recovery) |
| Storage | Agregados evitam scan completo no dashboard |

## Pipeline de Processamento

```mermaid
flowchart TD
    A[Domain Event recebido] --> B{eventId já processado?}
    B -->|Sim| C[Skip — idempotente]
    B -->|Não| D[Validar schemaVersion]
    D --> E[Persistir analytics_events]
    E --> F{Tipo de evento}
    F -->|SessionCompleted| G[Actualizar daily_aggregate]
    F -->|MasteryUpdated| H[Actualizar mastery_timeline]
    F -->|AttemptRecorded| I[Actualizar accuracy counters]
    F -->|ReviewCompleted| J[Actualizar retention data]
    G --> K[Recalcular KPIs afectados]
    H --> K
    I --> K
    J --> K
    K --> L[Persistir kpi_snapshots]
    L --> M[Emitir AnalyticsUpdated — opcional]
```

## Integrações com Outros Contextos

| Contexto | Relação | Dados consumidos |
|----------|---------|------------------|
| learning-engine | Customer → Supplier | SessionStarted, AttemptRecorded, SessionCompleted |
| memory-engine | Customer → Supplier | MasteryUpdated, MemoryConsolidated |
| rag-engine | Customer → Supplier | RetrievalPerformed |
| llm-runtime | Customer → Supplier | InferenceCompleted |
| content-engine | Customer → Supplier | PackImported |
| digital-twin | Supplier → Customer | Analytics lê projeções; não escreve no Twin |
| planner-engine | Consumer | Recomendações e lacunas prioritárias |

### Regra de ouro

> O Analytics Engine **nunca** altera mastery, memórias ou sessões. Apenas **lê** eventos e **escreve** nas suas próprias tabelas.

## Tabelas SQLite (resumo)

| Tabela | Propósito |
|--------|-----------|
| `analytics_events` | Log append-only de todos os eventos |
| `daily_aggregates` | Métricas por dia (tempo, sessões, acertos) |
| `mastery_timeline` | Pontos (conceptId, score, timestamp) |
| `retention_snapshots` | Curvas de retenção por conceito |
| `kpi_snapshots` | Cache de KPIs por período |
| `processed_event_ids` | Dedup para idempotência |

Detalhes em Parte 8 — `02_SQLite_Schema.md`.

## Agente Analytics (Multi-Agent)

No orquestrador multi-agente (Parte 3), o **Analytics Agent** é um consumidor de leitura:

| Responsabilidade | Descrição |
|------------------|-----------|
| Resumo verbal | Gera narrativa de progresso para Reflection/Motivation |
| Alertas | Detecta queda de streak ou mastery estagnado |
| Não faz | Cálculos pesados — delega ao analytics-engine |

```typescript
// Fluxo simplificado
const snapshot = await analyticsService.getKpiSnapshot(learnerId, '7d');
const narrative = await llmRuntime.complete({
  template: 'analytics_summary',
  variables: { snapshot },
});
```

## Performance e Escalabilidade Local

| Cenário | Target | Estratégia |
|---------|--------|------------|
| 1 ano de uso (~500 sessões) | Dashboard < 2s | Agregados diários |
| 10 000 eventos | Ingestão < 50ms/evento | Batch insert em sessão |
| Rebuild completo | < 30s | Job manual em Settings (dev) |
| Storage analytics | < 50 MB/ano | Purge de eventos raw > 2 anos (opt-in) |

## Modos de Operação

### Modo Normal

Eventos processados síncronamente no handler do EventBus (latência < 100ms por evento).

### Modo Catch-up

Após import de backup ou migração, `RebuildAggregatesUseCase` reprocessa eventos por ordem cronológica.

### Modo Degradado

Se SQLite locked, eventos enfileirados em memória (max 100) com retry exponencial — nunca perder eventos de sessão.

## Erros e Recuperação

| Erro | Comportamento |
|------|---------------|
| Schema version desconhecida | Log warning; persistir raw; skip agregação |
| Payload inválido | Rejeitar evento; não crashar handler |
| Falha em agregação | Marcar evento `processing_status: failed`; retry no próximo arranque |
| Corrupção de agregado | Rebuild a partir de `analytics_events` |

## Referências

- RF-009: [05_Functional_Requirements.md](../CogniLearnOS_Part1_Foundation/05_Functional_Requirements.md)
- Domain Events: [04_DDD.md](../CogniLearnOS_Part2_Architecture/04_DDD.md)
- KPIs detalhados: [02_KPIs.md](./02_KPIs.md)
- Event schemas: [07_Event_Model.md](./07_Event_Model.md)
