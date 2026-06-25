# KPIs — Indicadores-Chave de Desempenho

## Objetivo

Especificar os **KPIs pedagógicos** calculados pelo Analytics Engine: definições formais, fórmulas, fontes de dados, granularidade e comportamento na UI.

## Catálogo de KPIs MVP

| KPI | ID | Prioridade | RF-009 |
|-----|-----|------------|--------|
| Tempo de estudo | `KPI-STUDY-TIME` | P0 | ✅ |
| Streak de estudo | `KPI-STREAK` | P0 | ✅ |
| Crescimento de mastery | `KPI-MASTERY-GROWTH` | P0 | ✅ |
| Taxa de retenção | `KPI-RETENTION-RATE` | P0 | ✅ |
| Índice de confiança | `KPI-CONFIDENCE-INDEX` | P0 | ✅ |
| Taxa de acerto | `KPI-ACCURACY` | P0 | ✅ |
| Mastery global | `KPI-MASTERY-GLOBAL` | P0 | ✅ |
| Conceitos dominados | `KPI-CONCEPTS-MASTERED` | P0 | ✅ |
| Lacunas prioritárias | `KPI-GAP-LIST` | P0 | ✅ |
| Sessões completadas | `KPI-SESSIONS` | P0 | ✅ |

---

## KPI-STUDY-TIME — Tempo de Estudo

### Definição

Minutos de actividade de aprendizagem **qualificada** num período. Exclui pausas > 5 minutos e tempo em ecrãs de configuração.

### Fórmula

```
study_time_min(period) = Σ session.active_duration_min
  WHERE session.status = 'completed'
    AND session.ended_at IN period
```

### Fontes

| Evento | Campo |
|--------|-------|
| `SessionCompleted` | `payload.activeDurationMin` |
| `SessionStarted` | `payload.startedAt` (fallback) |

### Regras de negócio

| Regra | Descrição |
|-------|-----------|
| ST-01 | Sessão abortada conta se `activeDurationMin ≥ 5` |
| ST-02 | Pausas ≤ 5 min incluídas no tempo activo |
| ST-03 | Reviews isolados contam como sessão se `duration ≥ 3 min` |
| ST-04 | Granularidade de agregação: hora (intra-dia) e dia |

### Visualização

- Bar chart diário (7d / 30d)
- Total acumulado no período
- Comparação com meta do perfil (`preferences.session_duration_target`)

```typescript
interface StudyTimeKpi {
  totalMinutes: number;
  dailyBreakdown: Array<{ date: string; minutes: number }>;
  averagePerDay: number;
  targetMinutes?: number;
  percentOfTarget: number | null;
}
```

---

## KPI-STREAK — Streak de Estudo

### Definição

Número de **dias civis consecutivos** (timezone local) com pelo menos uma sessão qualificada.

### Fórmula

```
streak_current = max consecutive days D where exists session on D
streak_longest = max historical consecutive run
```

### Sessão qualificada

| Critério | Valor |
|----------|-------|
| Status | `completed` |
| Duração mínima | 5 minutos activos |
| Ou | Review completado com `quality ≥ 3` (SM-2) |

### Regras

| Regra | Descrição |
|-------|-----------|
| SK-01 | Streak quebra à meia-noite local sem sessão no dia |
| SK-02 | Uma sessão por dia basta para manter streak |
| SK-03 | `streak_longest` nunca diminui |
| SK-04 | Milestones em 7, 14, 30, 60, 100 dias → evento `StreakMilestoneReached` |

### Visualização

- Badge com número actual
- Calendário heatmap (30 dias)
- Mensagem Motivation Agent em milestones

```typescript
interface StreakKpi {
  current: number;
  longest: number;
  lastQualifiedDate: string; // YYYY-MM-DD
  isActiveToday: boolean;
  nextMilestone: number | null;
  daysUntilMilestone: number | null;
}
```

---

## KPI-MASTERY-GROWTH — Crescimento de Mastery

### Definição

Variação do mastery global (ou por pack/conceito) entre dois pontos no tempo.

### Fórmula

```
mastery_global(t) = Σ (score_i × weight_i) / Σ weight_i
  WHERE weight_i = concept.importance OR 1.0

mastery_growth(period) = mastery_global(end) - mastery_global(start)
mastery_growth_pct = mastery_growth / max(mastery_global(start), 0.01) × 100
```

### Fontes

| Fonte | Uso |
|-------|-----|
| `MasteryUpdated` | Pontos na timeline |
| `mastery_timeline` | Agregação histórica |
| Knowledge graph | Pesos por conceito |

### Granularidades

| Nível | Uso |
|-------|-----|
| Global | Dashboard principal |
| Por pack | Tab de progresso do pack |
| Por conceito | Detalhe de conceito |
| Por domínio | Agrupamento temático |

```typescript
interface MasteryGrowthKpi {
  startScore: number;
  endScore: number;
  absoluteDelta: number;
  percentDelta: number;
  trend: 'up' | 'down' | 'stable'; // stable se |delta| < 0.02
  sparkline: Array<{ date: string; score: number }>;
}
```

---

## KPI-RETENTION-RATE — Taxa de Retenção

### Definição

Percentagem de conceitos **revisados no prazo** que mantêm mastery acima do limiar após intervalo de revisão.

### Fórmula

```
retention_rate(period) = reviews_successful / reviews_due × 100

reviews_successful = count WHERE:
  - review completed within scheduled window (+1 day grace)
  - post_review_mastery ≥ pre_review_mastery - 0.05

reviews_due = count of SM-2 items due in period
```

### Fontes

| Evento | Campo |
|--------|-------|
| `ReviewCompleted` | `quality`, `conceptId`, `scheduledAt` |
| `MasteryUpdated` | `newScore`, `previousScore` |

### Limiares

| Parâmetro | Valor MVP |
|-----------|-----------|
| Janela de graça | +1 dia após `scheduledAt` |
| Queda aceitável | 0.05 no score |
| Mínimo de reviews | 5 para exibir KPI (senão "dados insuficientes") |

```typescript
interface RetentionRateKpi {
  rate: number | null; // null se < 5 reviews
  reviewsDue: number;
  reviewsCompleted: number;
  reviewsSuccessful: number;
  byConcept: Array<{ conceptId: string; rate: number }>;
}
```

---

## KPI-CONFIDENCE-INDEX — Índice de Confiança

### Definição

Métrica composta (0–100) que reflecte a **confiança do aprendiz** na sua compreensão, cruzando auto-avaliação, consistência de respostas e velocidade.

### Componentes

| Componente | Peso | Fonte |
|------------|------|-------|
| Auto-avaliação pós-sessão | 30% | Reflection (`confidenceRating` 1–5) |
| Consistência (acertos consecutivos) | 35% | `AttemptRecorded` sequência |
| Velocidade de resposta | 15% | Tempo médio vs. baseline pessoal |
| Estabilidade de mastery | 20% | Variância de `MasteryUpdated` em 14d |

### Fórmula

```
confidence_index = 0.30 × norm(self_rating)
                 + 0.35 × consistency_score
                 + 0.15 × speed_score
                 + 0.20 × stability_score

norm(x) = (x - 1) / 4 × 100   // self_rating 1-5 → 0-100
```

### Consistency score

```
consistency = (correct_streak_weighted + partial_credit) / attempts_in_period
correct_streak_weighted = min(longest_correct_streak / 5, 1.0) × 100
```

### Visualização

- Gauge 0–100 com zonas: Baixa (<40), Média (40–70), Alta (>70)
- Tendência 7d
- Dica pedagógica quando componente dominante é identificado

```typescript
interface ConfidenceIndexKpi {
  index: number;
  components: {
    selfRating: number;
    consistency: number;
    speed: number;
    stability: number;
  };
  trend: 'improving' | 'declining' | 'stable';
  dominantFactor: keyof ConfidenceIndexKpi['components'];
}
```

---

## KPIs Complementares

### KPI-ACCURACY — Taxa de Acerto

```
accuracy = correct_attempts / total_attempts × 100
```

Filtrável por tipo de exercício, conceito e período.

### KPI-MASTERY-GLOBAL

Média ponderada actual — gauge principal do dashboard.

### KPI-CONCEPTS-MASTERED

```
count WHERE mastery_score ≥ 0.80
```

### KPI-GAP-LIST — Lacunas Prioritárias

Top 5 conceitos com menor mastery entre os **activos** no plano actual:

```
ORDER BY mastery_score ASC, concept.importance DESC
LIMIT 5
```

---

## Ciclo de Actualização

```mermaid
flowchart LR
    A[Evento de domínio] --> B{KPIs afectados}
    B --> C[Recalcular incremental]
    C --> D[UPSERT kpi_snapshots]
    D --> E[Invalidar cache UI]
```

| Evento | KPIs recalculados |
|--------|-------------------|
| `SessionCompleted` | Study time, Streak, Sessions, Confidence (parcial) |
| `AttemptRecorded` | Accuracy, Confidence (consistency, speed) |
| `MasteryUpdated` | Mastery global, Growth, Concepts mastered, Gaps |
| `ReviewCompleted` | Retention rate |
| `ReflectionSubmitted` | Confidence (self-rating) |

## Persistência

```sql
-- kpi_snapshots (simplificado)
CREATE TABLE kpi_snapshots (
  id TEXT PRIMARY KEY,
  learner_id TEXT NOT NULL,
  kpi_id TEXT NOT NULL,
  period TEXT NOT NULL,          -- '7d' | '30d' | 'all' | '2026-06'
  value_json TEXT NOT NULL,
  calculated_at TEXT NOT NULL,
  UNIQUE(learner_id, kpi_id, period)
);
```

## Testes

| AC | Teste |
|----|-------|
| AC-RF009-05 | Unit: mastery global = média ponderada |
| AC-RF009-04 | Unit: filtro de período altera agregação |
| — | Unit: streak quebra correctamente à meia-noite |
| — | Unit: confidence index bounds [0, 100] |

## Referências

- Mastery model: Parte 4 — `06_Digital_Twin.md`
- Retenção: [05_Retention.md](./05_Retention.md)
- Dashboard: [03_Dashboards.md](./03_Dashboards.md)
