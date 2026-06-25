# Mastery Tracking — Evolução ao Longo do Tempo

## Objetivo

Especificar como o Analytics Engine **rastreia e expõe a evolução de mastery** por conceito, pack e globalmente — séries temporais, agregações, visualizações e regras de consistência com o Memory Engine.

## Relação com RF-007 e RF-009

| Requisito | Responsabilidade |
|-----------|------------------|
| RF-007 | Memory Engine **calcula** mastery (fonte de verdade) |
| RF-009 | Analytics Engine **regista e visualiza** evolução |

> O Analytics Engine nunca recalcula deltas de mastery — apenas persiste snapshots derivados de `MasteryUpdated`.

## Modelo de Dados — mastery_timeline

```sql
CREATE TABLE mastery_timeline (
  id TEXT PRIMARY KEY,
  learner_id TEXT NOT NULL,
  concept_id TEXT NOT NULL,
  pack_id TEXT NOT NULL,
  score REAL NOT NULL CHECK(score >= 0 AND score <= 1),
  previous_score REAL,
  delta REAL,
  source_event_id TEXT NOT NULL,
  recorded_at TEXT NOT NULL,
  FOREIGN KEY (learner_id) REFERENCES learners(id)
);

CREATE INDEX idx_mastery_timeline_learner_concept
  ON mastery_timeline(learner_id, concept_id, recorded_at);
```

### Campos

| Campo | Descrição |
|-------|-----------|
| `score` | Valor após actualização |
| `previous_score` | Valor antes (do evento) |
| `delta` | `score - previous_score` |
| `source_event_id` | FK lógica para idempotência |
| `recorded_at` | Timestamp do evento `MasteryUpdated` |

## Evento Fonte — MasteryUpdated

```typescript
interface MasteryUpdatedPayload {
  learnerId: string;
  conceptId: string;
  packId: string;
  newScore: number;
  previousScore: number;
  attemptId?: string;
  sessionId?: string;
  algorithm: 'bkt_simplified' | 'sm2_adjusted';
}
```

### Handler Analytics

```typescript
async function onMasteryUpdated(envelope: DomainEventEnvelope<MasteryUpdatedPayload>) {
  const { payload, eventId, occurredAt } = envelope;

  await masteryTimelineRepo.insert({
    id: uuid(),
    learnerId: payload.learnerId,
    conceptId: payload.conceptId,
    packId: payload.packId,
    score: payload.newScore,
    previousScore: payload.previousScore,
    delta: payload.newScore - payload.previousScore,
    sourceEventId: eventId,
    recordedAt: occurredAt,
  });

  await recalculateMasteryAggregates(payload.learnerId, occurredAt);
}
```

## Agregações Temporais

### Por conceito — série completa

```typescript
interface ConceptMasterySeries {
  conceptId: string;
  conceptTitle: string;
  packId: string;
  currentScore: number;
  points: Array<{
    recordedAt: string;
    score: number;
    delta: number;
  }>;
  statistics: {
    firstRecordedAt: string;
    peakScore: number;
    averageScore: number;
    totalUpdates: number;
    daysToMastery: number | null; // dias até score ≥ 0.80
  };
}
```

### Global — média ponderada diária

Para cada dia `D`, calcular snapshot:

```
mastery_global(D) = weighted_avg(scores at end of D)
```

Implementação: último ponto de cada conceito com `recorded_at ≤ end_of(D)`.

### Por pack

```
mastery_pack(D, packId) = avg(concept scores in pack at D)
```

## Downsampling para Visualização

Séries longas (> 90 pontos) são downsampled para performance:

| Pontos originais | Estratégia |
|------------------|------------|
| ≤ 90 | Todos os pontos |
| 91–365 | 1 ponto por dia (último do dia) |
| > 365 | 1 ponto por semana (último da semana) |

```typescript
function downsampleMasterySeries(
  points: MasteryPoint[],
  maxPoints: number = 90,
): MasteryPoint[] {
  if (points.length <= maxPoints) return points;
  // LTTB (Largest-Triangle-Three-Buckets) ou bucket por dia
  return bucketByDay(points, maxPoints);
}
```

## Visualizações

### Sparkline (lista de conceitos)

- Altura: 24px
- Cor: gradiente baseado em tendência
- Sem eixos; tooltip no tap

### Gráfico de linha (detalhe de conceito)

```
Score
1.0 ┤                    ╭──
0.8 ┤              ╭─────╯    ← limiar "dominado"
0.6 ┤        ╭─────╯
0.4 ┤   ╭────╯
0.2 ┤───╯
    └────────────────────────▶ Tempo
         Sessões marcadas como vertical lines
```

### Heatmap de mastery (pack completo)

- Eixo Y: conceitos agrupados por unidade
- Cor: score actual (escala vermelho→verde)
- Tap abre detalhe com série temporal

## Marcos (Milestones)

| Marco | Condição | Evento analytics |
|-------|----------|------------------|
| Primeiro contacto | Primeiro `MasteryUpdated` | `ConceptFirstTouched` |
| Progresso significativo | delta ≥ +0.15 numa sessão | `MasteryJump` |
| Dominado | score ≥ 0.80 pela primeira vez | `ConceptMastered` |
| Regressão | delta ≤ -0.10 | `MasteryRegression` |
| Estagnação | variância < 0.01 em 14 dias | `MasteryStagnation` |

Estes eventos internos alimentam Recommendations e Motivation Agent.

## Consistência e Validação (AC-RF009-05)

### Invariantes

| ID | Regra |
|----|-------|
| MT-01 | `score` ∈ [0, 1] sempre |
| MT-02 | Último ponto da timeline = mastery actual no Memory Engine |
| MT-03 | `mastery_global` = média ponderada dos últimos scores por conceito |
| MT-04 | Conceito sem updates usa score inicial 0.0 ou prior do pack |

### Verificação periódica

Job no arranque da app (dev mode) ou manual em Settings:

```typescript
async function validateMasteryConsistency(learnerId: string): Promise<ValidationReport> {
  const memoryScores = await memoryService.getAllMastery(learnerId);
  const timelineLatest = await masteryTimelineRepo.getLatestByConcept(learnerId);

  const mismatches = [];
  for (const [conceptId, memoryScore] of Object.entries(memoryScores)) {
    const timelineScore = timelineLatest[conceptId]?.score ?? 0;
    if (Math.abs(memoryScore - timelineScore) > 0.001) {
      mismatches.push({ conceptId, memoryScore, timelineScore });
    }
  }
  return { valid: mismatches.length === 0, mismatches };
}
```

## Comparação entre Períodos

```typescript
interface MasteryComparison {
  periodA: { label: string; averageScore: number };
  periodB: { label: string; averageScore: number };
  delta: number;
  topImprovers: Array<{ conceptId: string; delta: number }>;
  topDecliners: Array<{ conceptId: string; delta: number }>;
}
```

Exemplo UI: "Este mês vs mês anterior" no ecrã de progresso.

## Integração com Digital Twin

O Twin expõe `masterySummary` em tempo real; a timeline é histórico:

| Fonte | Uso |
|-------|-----|
| Digital Twin | Estado actual, planner, teacher |
| mastery_timeline | Gráficos, relatórios, tendências |

## Performance

| Operação | Target |
|----------|--------|
| Insert ponto | < 10ms |
| Query série 1 conceito (1 ano) | < 50ms |
| Query global sparkline (30d) | < 100ms |
| Rebuild agregados diários | < 5s / 1000 conceitos |

## Export para Relatórios

A timeline alimenta secções de relatórios PDF (doc 09):

- Gráfico de evolução global
- Tabela top 10 melhorias
- Lista de conceitos dominados no período

## Testes

| Teste | Verificação |
|-------|-------------|
| Unit | Downsample preserva picos |
| Unit | Mastery global coerente (AC-RF009-05) |
| Integration | 10× MasteryUpdated → série correcta |
| Integration | Consistency check passa após sessão |

## Referências

- Memory mastery: Parte 4 — `03_Semantic_Memory.md`
- KPIs: [02_KPIs.md](./02_KPIs.md)
- Eventos: [07_Event_Model.md](./07_Event_Model.md)
