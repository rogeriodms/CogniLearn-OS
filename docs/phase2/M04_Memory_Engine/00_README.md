# M04 — Memory Engine

> **Módulo:** `core/memory-engine/`
> **Fase 2 · Engenharia implementável**
> **Dependências:** M01, M02, M03
> **Consumidores:** M05, M06, M08, M09

---

## 1. Objetivo

Documentar o subsistema de memória de longo prazo: ingestão, consolidação, esquecimento inteligente, recuperação por cues, grafo semântico e event sourcing.

## 2. Contexto Fase 1 → Fase 2

| Aspeto | Fase 1 | Fase 2 |
|--------|--------|--------|
| Tabelas | memories | + memory_events, memory_relations |
| Esquecimento | decay simples | Ebbinghaus + custom |
| Relações | JSON | memory_relations |
| Histórico | updated_at | event log |

### Referências

- [Part4/00_README](../../CogniLearnOS_Part4_Memory_Engine/00_README.md)
- [Part4/07_Consolidation](../../CogniLearnOS_Part4_Memory_Engine/07_Memory_Consolidation.md)
- [Part8/02_SQLite_Schema](../../CogniLearnOS_Part8_Data_Layer/02_SQLite_Schema.md)
- [M02](../M02_SQLite_Design/00_README.md)
- [M05](../M05_Learning_Engine/00_README.md)

## 3. Design

```mermaid
flowchart TB
    API[MemoryEnginePort] --> ING[Ingest]
    API --> CON[Consolidation]
    API --> FG[Forgetting]
    API --> REC[Recovery]
    API --> REL[Relations]
    ING --> EVT[EventStore]
    EVT --> MEM[(memories)]
```

## 4. TypeScript — Port

```typescript
export interface MemoryEnginePort {
  ingest(request: IngestMemoriesRequest): Promise<IngestResult>;
  consolidate(request: ConsolidationRequest): Promise<ConsolidationResult>;
  query(request: MemoryQueryRequest): Promise<MemoryQueryResult>;
  recover(request: RecoveryRequest): Promise<RecoveryResult>;
  relate(request: RelateMemoriesRequest): Promise<RelationResult>;
  getEvents(request: EventStreamRequest): Promise<EventStreamPage>;
  applyForgetting(learnerId: string, options?: ForgettingOptions): Promise<ForgettingResult>;
  buildTwinMemorySlice(learnerId: string): Promise<TwinMemorySlice>;
}
```

## 5. Invariantes

| ID | Invariante | Enforcement |
|----|------------|-------------|
| INV-M04-01 | importance ∈ [0,1] | clamp |
| INV-M04-02 | confidence ∈ [0,1] | clamp |
| INV-M04-03 | merged ≠ active | status |
| INV-M04-04 | sequence monotónico | index |
| INV-M04-05 | no self-loop | CHECK |

## 6. Decisões

| Condição | Acção | Prioridade | Documento |
|----------|-------|------------|-----------|
| post_ingest | consolidate light | P0 | 01 |
| nightly | full | P1 | 01 |
| importance<0.1 | archive | P1 | 02 |
| failed exercise | recovery | P0 | 03 |

## 7. AC

| ID | Descrição | Verificação |
|----|-----------|-------------|
| AC-M04-00-01 | README completo | review |
| AC-M04-00-02 | Port compila | typecheck |
| AC-M04-00-03 | ER alinhado M02 | cross-ref |

## 8. Mapa

| Doc | Conteúdo |
|-----|----------|
| 01 | Consolidation |
| 02 | Forgetting |
| 03 | Recovery |
| 04 | Relations |
| 05 | Events |

## 9. Estrutura de pastas

```
core/memory-engine/
├── src/
│   ├── api/MemoryEnginePort.ts
│   ├── ingest/IngestService.ts
│   ├── consolidation/ConsolidationOrchestrator.ts
│   ├── forgetting/ForgettingEngine.ts
│   ├── recovery/RecoveryService.ts
│   ├── relations/RelationGraphService.ts
│   ├── events/MemoryEventStore.ts
│   └── repositories/
└── tests/
```

## 10. Fluxo ingestão → consolidação

```mermaid
sequenceDiagram
    participant R as Reflection
    participant I as IngestService
    participant E as EventStore
    participant C as Consolidation
    participant T as Twin M03
    R->>I: MemoryDraft[]
    I->>E: memory.created
    I->>C: trigger post_ingest
    C->>E: memory.updated/merged
    C->>T: TwinMemorySlice
```

## 11. Tipos de memória

| Tipo | Uso | decayRate default | Doc Fase 1 |
|------|-----|-------------------|------------|
| episodic | Eventos de sessão | 0.05 | Part4/02 |
| semantic | Factos e conceitos | 0.01 | Part4/03 |
| procedural | Hábitos e estratégias | 0.008 | Part4/04 |
| error | Misconceptions | 0.03 | Part4/05 |

## 12. Tabelas SQLite (M02)

```sql
-- Projeção actual
CREATE TABLE memories (...);  -- ver Part8/02

-- Event log (Fase 2)
CREATE TABLE memory_events (
  id TEXT PRIMARY KEY,
  learner_id TEXT NOT NULL,
  aggregate_id TEXT NOT NULL,
  type TEXT NOT NULL,
  payload TEXT NOT NULL,
  sequence INTEGER NOT NULL,
  causation_id TEXT,
  correlation_id TEXT,
  occurred_at INTEGER NOT NULL,
  UNIQUE (learner_id, sequence)
);

-- Grafo semântico (Fase 2)
CREATE TABLE memory_relations (
  id TEXT PRIMARY KEY,
  learner_id TEXT NOT NULL,
  source_id TEXT NOT NULL,
  target_id TEXT NOT NULL,
  edge_type TEXT NOT NULL,
  weight REAL NOT NULL DEFAULT 0.5,
  metadata TEXT NOT NULL DEFAULT '{}',
  created_at INTEGER NOT NULL,
  CHECK (source_id != target_id)
);
```

## 13. Performance (P95)

| Operação | Target |
|----------|--------|
| ingest (10) | 80 ms |
| consolidate light | 200 ms |
| consolidate full (10k) | 30 s |
| query top-20 | 40 ms |
| recover | 60 ms |

## 14. Integração Digital Twin

```typescript
export interface TwinMemorySlice {
  learnerId: string;
  generatedAt: number;
  topStrengths: SemanticSummary[];
  activeErrors: ErrorSummary[];
  recentEpisodes: EpisodicSummary[];
  proceduralInsights: ProceduralSummary[];
  memoryStats: { activeCount: number; archivedCount: number; avgImportance: number };
}
```

## 15. Glossário

| Termo | Definição |
|-------|-----------|
| Consolidação | Pipeline que cura memórias brutas |
| Retrieval cue | Estímulo que facilita recall |
| Projeção | Estado em `memories` derivado de eventos |
| Spreading activation | Propagação no grafo de relações |

## 16. Estado implementação

| Componente | Spec | Código |
|------------|------|--------|
| MemoryEnginePort | ✅ | 🟡 |
| ConsolidationOrchestrator | ✅ | 🟡 |
| ForgettingEngine | ✅ | 🟡 |
| RecoveryService | ✅ | 🟡 |
| RelationGraphService | ✅ | 🟡 |
| MemoryEventStore | ✅ | 🟡 |

## 17. Ordem de leitura

`00 → 05 → 01 → 02 → 04 → 03`

## 18. Matriz dependências

| De → Para | 01 | 02 | 03 | 04 | 05 |
|-----------|----|----|----|----|-----|
| Consolidação | — | decay | — | infer edges | events |
| Forgetting | archive | — | recall↓ | — | events |
| Recovery | — | R(t) | — | spreading | accessed |
| Relations | infer | — | graph | — | relation_* |
| Events | audit | audit | replay | audit | — |

## 19. Comandos dev

```bash
pnpm --filter @cognilearn/memory-engine test
pnpm --filter @cognilearn/memory-engine test -- --grep "AC-M04"
pnpm --filter @cognilearn/memory-engine typecheck
```

## 20. Critérios AC-M04-00 (completos)

| ID | Descrição | Verificação |
|----|-----------|-------------|
| AC-M04-00-01 | README cobre escopo e mapa | doc review |
| AC-M04-00-02 | MemoryEnginePort compila | typecheck |
| AC-M04-00-03 | ER alinhado M02 | cross-ref |
| AC-M04-00-04 | Invariantes INV-M04 listados | unit |
| AC-M04-00-05 | Performance targets documentados | bench |
| AC-M04-00-06 | Cross-refs Part4 e Part8 válidos | link check |
| AC-M04-00-07 | Fluxos Mermaid renderizam | CI md lint |
| AC-M04-00-08 | TwinMemorySlice contract exportado | types |

---

*M04 Memory Engine — Fase 2.*

## Apêndice A.1 — Cenário de integração

**Cenário:** Learner completa sessão com 1 memórias novas (mix semantic/episodic).

| Passo | Componente | Evento | SLA |
|-------|------------|--------|-----|
| 1 | IngestService | memory.created × 1 | < 50ms |
| 2 | ConsolidationOrchestrator | post_ingest light | < 200ms |
| 3 | ForgettingEngine | skip (same day) | — |
| 4 | TwinRefreshAdapter | delta slice | < 100ms |

**Invariantes verificadas:** INV-M04-01..05, INV-M04-05-01 (evento por insert).


## Apêndice A.2 — Cenário de integração

**Cenário:** Learner completa sessão com 2 memórias novas (mix semantic/episodic).

| Passo | Componente | Evento | SLA |
|-------|------------|--------|-----|
| 1 | IngestService | memory.created × 2 | < 100ms |
| 2 | ConsolidationOrchestrator | post_ingest light | < 200ms |
| 3 | ForgettingEngine | skip (same day) | — |
| 4 | TwinRefreshAdapter | delta slice | < 100ms |

**Invariantes verificadas:** INV-M04-01..05, INV-M04-05-01 (evento por insert).


## Apêndice A.3 — Cenário de integração

**Cenário:** Learner completa sessão com 3 memórias novas (mix semantic/episodic).

| Passo | Componente | Evento | SLA |
|-------|------------|--------|-----|
| 1 | IngestService | memory.created × 3 | < 150ms |
| 2 | ConsolidationOrchestrator | post_ingest light | < 200ms |
| 3 | ForgettingEngine | skip (same day) | — |
| 4 | TwinRefreshAdapter | delta slice | < 100ms |

**Invariantes verificadas:** INV-M04-01..05, INV-M04-05-01 (evento por insert).


## Apêndice A.4 — Cenário de integração

**Cenário:** Learner completa sessão com 4 memórias novas (mix semantic/episodic).

| Passo | Componente | Evento | SLA |
|-------|------------|--------|-----|
| 1 | IngestService | memory.created × 4 | < 200ms |
| 2 | ConsolidationOrchestrator | post_ingest light | < 200ms |
| 3 | ForgettingEngine | skip (same day) | — |
| 4 | TwinRefreshAdapter | delta slice | < 100ms |

**Invariantes verificadas:** INV-M04-01..05, INV-M04-05-01 (evento por insert).


## Apêndice A.5 — Cenário de integração

**Cenário:** Learner completa sessão com 5 memórias novas (mix semantic/episodic).

| Passo | Componente | Evento | SLA |
|-------|------------|--------|-----|
| 1 | IngestService | memory.created × 5 | < 250ms |
| 2 | ConsolidationOrchestrator | post_ingest light | < 200ms |
| 3 | ForgettingEngine | skip (same day) | — |
| 4 | TwinRefreshAdapter | delta slice | < 100ms |

**Invariantes verificadas:** INV-M04-01..05, INV-M04-05-01 (evento por insert).


## Apêndice A.6 — Cenário de integração

**Cenário:** Learner completa sessão com 6 memórias novas (mix semantic/episodic).

| Passo | Componente | Evento | SLA |
|-------|------------|--------|-----|
| 1 | IngestService | memory.created × 6 | < 300ms |
| 2 | ConsolidationOrchestrator | post_ingest light | < 200ms |
| 3 | ForgettingEngine | skip (same day) | — |
| 4 | TwinRefreshAdapter | delta slice | < 100ms |

**Invariantes verificadas:** INV-M04-01..05, INV-M04-05-01 (evento por insert).


## Apêndice A.7 — Cenário de integração

**Cenário:** Learner completa sessão com 7 memórias novas (mix semantic/episodic).

| Passo | Componente | Evento | SLA |
|-------|------------|--------|-----|
| 1 | IngestService | memory.created × 7 | < 350ms |
| 2 | ConsolidationOrchestrator | post_ingest light | < 200ms |
| 3 | ForgettingEngine | skip (same day) | — |
| 4 | TwinRefreshAdapter | delta slice | < 100ms |

**Invariantes verificadas:** INV-M04-01..05, INV-M04-05-01 (evento por insert).


## Apêndice A.8 — Cenário de integração

**Cenário:** Learner completa sessão com 8 memórias novas (mix semantic/episodic).

| Passo | Componente | Evento | SLA |
|-------|------------|--------|-----|
| 1 | IngestService | memory.created × 8 | < 400ms |
| 2 | ConsolidationOrchestrator | post_ingest light | < 200ms |
| 3 | ForgettingEngine | skip (same day) | — |
| 4 | TwinRefreshAdapter | delta slice | < 100ms |

**Invariantes verificadas:** INV-M04-01..05, INV-M04-05-01 (evento por insert).


## Apêndice A.9 — Cenário de integração

**Cenário:** Learner completa sessão com 9 memórias novas (mix semantic/episodic).

| Passo | Componente | Evento | SLA |
|-------|------------|--------|-----|
| 1 | IngestService | memory.created × 9 | < 450ms |
| 2 | ConsolidationOrchestrator | post_ingest light | < 200ms |
| 3 | ForgettingEngine | skip (same day) | — |
| 4 | TwinRefreshAdapter | delta slice | < 100ms |

**Invariantes verificadas:** INV-M04-01..05, INV-M04-05-01 (evento por insert).


## Apêndice A.10 — Cenário de integração

**Cenário:** Learner completa sessão com 10 memórias novas (mix semantic/episodic).

| Passo | Componente | Evento | SLA |
|-------|------------|--------|-----|
| 1 | IngestService | memory.created × 10 | < 500ms |
| 2 | ConsolidationOrchestrator | post_ingest light | < 200ms |
| 3 | ForgettingEngine | skip (same day) | — |
| 4 | TwinRefreshAdapter | delta slice | < 100ms |

**Invariantes verificadas:** INV-M04-01..05, INV-M04-05-01 (evento por insert).


## Apêndice A.11 — Cenário de integração

**Cenário:** Learner completa sessão com 11 memórias novas (mix semantic/episodic).

| Passo | Componente | Evento | SLA |
|-------|------------|--------|-----|
| 1 | IngestService | memory.created × 11 | < 550ms |
| 2 | ConsolidationOrchestrator | post_ingest light | < 200ms |
| 3 | ForgettingEngine | skip (same day) | — |
| 4 | TwinRefreshAdapter | delta slice | < 100ms |

**Invariantes verificadas:** INV-M04-01..05, INV-M04-05-01 (evento por insert).


## Apêndice A.12 — Cenário de integração

**Cenário:** Learner completa sessão com 12 memórias novas (mix semantic/episodic).

| Passo | Componente | Evento | SLA |
|-------|------------|--------|-----|
| 1 | IngestService | memory.created × 12 | < 600ms |
| 2 | ConsolidationOrchestrator | post_ingest light | < 200ms |
| 3 | ForgettingEngine | skip (same day) | — |
| 4 | TwinRefreshAdapter | delta slice | < 100ms |

**Invariantes verificadas:** INV-M04-01..05, INV-M04-05-01 (evento por insert).


## Apêndice A.13 — Cenário de integração

**Cenário:** Learner completa sessão com 13 memórias novas (mix semantic/episodic).

| Passo | Componente | Evento | SLA |
|-------|------------|--------|-----|
| 1 | IngestService | memory.created × 13 | < 650ms |
| 2 | ConsolidationOrchestrator | post_ingest light | < 200ms |
| 3 | ForgettingEngine | skip (same day) | — |
| 4 | TwinRefreshAdapter | delta slice | < 100ms |

**Invariantes verificadas:** INV-M04-01..05, INV-M04-05-01 (evento por insert).


## Apêndice A.14 — Cenário de integração

**Cenário:** Learner completa sessão com 14 memórias novas (mix semantic/episodic).

| Passo | Componente | Evento | SLA |
|-------|------------|--------|-----|
| 1 | IngestService | memory.created × 14 | < 700ms |
| 2 | ConsolidationOrchestrator | post_ingest light | < 200ms |
| 3 | ForgettingEngine | skip (same day) | — |
| 4 | TwinRefreshAdapter | delta slice | < 100ms |

**Invariantes verificadas:** INV-M04-01..05, INV-M04-05-01 (evento por insert).


## Apêndice A.15 — Cenário de integração

**Cenário:** Learner completa sessão com 15 memórias novas (mix semantic/episodic).

| Passo | Componente | Evento | SLA |
|-------|------------|--------|-----|
| 1 | IngestService | memory.created × 15 | < 750ms |
| 2 | ConsolidationOrchestrator | post_ingest light | < 200ms |
| 3 | ForgettingEngine | skip (same day) | — |
| 4 | TwinRefreshAdapter | delta slice | < 100ms |

**Invariantes verificadas:** INV-M04-01..05, INV-M04-05-01 (evento por insert).


## Apêndice A.16 — Cenário de integração

**Cenário:** Learner completa sessão com 16 memórias novas (mix semantic/episodic).

| Passo | Componente | Evento | SLA |
|-------|------------|--------|-----|
| 1 | IngestService | memory.created × 16 | < 800ms |
| 2 | ConsolidationOrchestrator | post_ingest light | < 200ms |
| 3 | ForgettingEngine | skip (same day) | — |
| 4 | TwinRefreshAdapter | delta slice | < 100ms |

**Invariantes verificadas:** INV-M04-01..05, INV-M04-05-01 (evento por insert).


## Apêndice A.17 — Cenário de integração

**Cenário:** Learner completa sessão com 17 memórias novas (mix semantic/episodic).

| Passo | Componente | Evento | SLA |
|-------|------------|--------|-----|
| 1 | IngestService | memory.created × 17 | < 850ms |
| 2 | ConsolidationOrchestrator | post_ingest light | < 200ms |
| 3 | ForgettingEngine | skip (same day) | — |
| 4 | TwinRefreshAdapter | delta slice | < 100ms |

**Invariantes verificadas:** INV-M04-01..05, INV-M04-05-01 (evento por insert).


## Apêndice A.18 — Cenário de integração

**Cenário:** Learner completa sessão com 18 memórias novas (mix semantic/episodic).

| Passo | Componente | Evento | SLA |
|-------|------------|--------|-----|
| 1 | IngestService | memory.created × 18 | < 900ms |
| 2 | ConsolidationOrchestrator | post_ingest light | < 200ms |
| 3 | ForgettingEngine | skip (same day) | — |
| 4 | TwinRefreshAdapter | delta slice | < 100ms |

**Invariantes verificadas:** INV-M04-01..05, INV-M04-05-01 (evento por insert).


## Apêndice A.19 — Cenário de integração

**Cenário:** Learner completa sessão com 19 memórias novas (mix semantic/episodic).

| Passo | Componente | Evento | SLA |
|-------|------------|--------|-----|
| 1 | IngestService | memory.created × 19 | < 950ms |
| 2 | ConsolidationOrchestrator | post_ingest light | < 200ms |
| 3 | ForgettingEngine | skip (same day) | — |
| 4 | TwinRefreshAdapter | delta slice | < 100ms |

**Invariantes verificadas:** INV-M04-01..05, INV-M04-05-01 (evento por insert).


## Apêndice A.20 — Cenário de integração

**Cenário:** Learner completa sessão com 20 memórias novas (mix semantic/episodic).

| Passo | Componente | Evento | SLA |
|-------|------------|--------|-----|
| 1 | IngestService | memory.created × 20 | < 1000ms |
| 2 | ConsolidationOrchestrator | post_ingest light | < 200ms |
| 3 | ForgettingEngine | skip (same day) | — |
| 4 | TwinRefreshAdapter | delta slice | < 100ms |

**Invariantes verificadas:** INV-M04-01..05, INV-M04-05-01 (evento por insert).


## Apêndice A.21 — Cenário de integração

**Cenário:** Learner completa sessão com 21 memórias novas (mix semantic/episodic).

| Passo | Componente | Evento | SLA |
|-------|------------|--------|-----|
| 1 | IngestService | memory.created × 21 | < 1050ms |
| 2 | ConsolidationOrchestrator | post_ingest light | < 200ms |
| 3 | ForgettingEngine | skip (same day) | — |
| 4 | TwinRefreshAdapter | delta slice | < 100ms |

**Invariantes verificadas:** INV-M04-01..05, INV-M04-05-01 (evento por insert).


## Apêndice A.22 — Cenário de integração

**Cenário:** Learner completa sessão com 22 memórias novas (mix semantic/episodic).

| Passo | Componente | Evento | SLA |
|-------|------------|--------|-----|
| 1 | IngestService | memory.created × 22 | < 1100ms |
| 2 | ConsolidationOrchestrator | post_ingest light | < 200ms |
| 3 | ForgettingEngine | skip (same day) | — |
| 4 | TwinRefreshAdapter | delta slice | < 100ms |

**Invariantes verificadas:** INV-M04-01..05, INV-M04-05-01 (evento por insert).


## Apêndice A.23 — Cenário de integração

**Cenário:** Learner completa sessão com 23 memórias novas (mix semantic/episodic).

| Passo | Componente | Evento | SLA |
|-------|------------|--------|-----|
| 1 | IngestService | memory.created × 23 | < 1150ms |
| 2 | ConsolidationOrchestrator | post_ingest light | < 200ms |
| 3 | ForgettingEngine | skip (same day) | — |
| 4 | TwinRefreshAdapter | delta slice | < 100ms |

**Invariantes verificadas:** INV-M04-01..05, INV-M04-05-01 (evento por insert).


## Apêndice A.24 — Cenário de integração

**Cenário:** Learner completa sessão com 24 memórias novas (mix semantic/episodic).

| Passo | Componente | Evento | SLA |
|-------|------------|--------|-----|
| 1 | IngestService | memory.created × 24 | < 1200ms |
| 2 | ConsolidationOrchestrator | post_ingest light | < 200ms |
| 3 | ForgettingEngine | skip (same day) | — |
| 4 | TwinRefreshAdapter | delta slice | < 100ms |

**Invariantes verificadas:** INV-M04-01..05, INV-M04-05-01 (evento por insert).

