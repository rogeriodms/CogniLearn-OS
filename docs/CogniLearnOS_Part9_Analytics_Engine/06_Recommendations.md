# Motor de Recomendações

## Objetivo

Especificar o **motor de recomendações pedagógicas** do Analytics Engine: regras, scoring, tipos de recomendação, integração com Planner e APIs de consumo.

## Princípios

| Princípio | Descrição |
|-----------|-----------|
| Acionável | Toda recomendação tem CTA concreto |
| Explicável | Utilizador entende o "porquê" |
| Local | Sem ML cloud; regras determinísticas + heurísticas |
| Não intrusivo | Máximo 3 recomendações activas no dashboard |
| Pedagogia > gamificação | Prioriza lacunas e retenção, não vanity |

## Arquitectura

```
┌─────────────────────────────────────────────────────────┐
│  Inputs                                                  │
│  ├── KPIs (gaps, retention, streak, confidence)         │
│  ├── mastery_timeline                                     │
│  ├── retention_snapshots                                  │
│  ├── review queue (Memory Engine)                         │
│  └── Digital Twin (preferences, goals)                    │
├─────────────────────────────────────────────────────────┤
│  RecommendationEngine                                    │
│  ├── RuleEvaluator (regras prioritárias)                 │
│  ├── Scorer (ranking 0–100)                              │
│  └── Deduplicator (merge recomendações similares)        │
├─────────────────────────────────────────────────────────┤
│  Outputs                                                 │
│  ├── Dashboard cards                                       │
│  ├── Planner hints (próxima actividade)                   │
│  └── Motivation Agent context                            │
└─────────────────────────────────────────────────────────┘
```

## Tipos de Recomendação

| Tipo | ID | Trigger principal |
|------|-----|-------------------|
| Rever conceito | `REC-REVIEW` | Retenção < 50% ou review overdue |
| Preencher lacuna | `REC-GAP` | Mastery < 60% em conceito activo |
| Manter streak | `REC-STREAK` | Sem sessão hoje e streak > 0 |
| Consolidar vitória | `REC-CELEBRATE` | Conceito atingiu mastery ≥ 80% |
| Variar estudo | `REC-VARIETY` | 5+ sessões seguidas mesmo tipo |
| Ajustar meta | `REC-GOAL` | Study time consistentemente abaixo/acima da meta |
| Retomar após pausa | `REC-COMEBACK` | Gap > 3 dias sem sessão |
| Aprofundar | `REC-DEEPEN` | Alta accuracy + mastery estagnado 70–79% |

## Modelo de Dados

```typescript
type RecommendationPriority = 'critical' | 'high' | 'medium' | 'low';

type RecommendationType =
  | 'review'
  | 'gap'
  | 'streak'
  | 'celebrate'
  | 'variety'
  | 'goal'
  | 'comeback'
  | 'deepen';

interface Recommendation {
  id: string;
  learnerId: string;
  type: RecommendationType;
  priority: RecommendationPriority;
  score: number; // 0-100 para ranking
  title: string;
  description: string;
  reason: string; // explicável ao utilizador
  action: RecommendationAction;
  conceptId?: string;
  packId?: string;
  expiresAt?: string;
  createdAt: string;
  dismissedAt?: string;
  actedUponAt?: string;
}

interface RecommendationAction {
  type: 'start_session' | 'start_review' | 'open_concept' | 'adjust_goal' | 'dismiss_only';
  targetId?: string;
  params?: Record<string, string>;
}
```

## Regras de Avaliação

### REC-REVIEW — Rever conceito

```typescript
const ruleReview: RecommendationRule = {
  id: 'REC-REVIEW',
  evaluate(ctx) {
    const overdue = ctx.reviews.filter(r => r.isOverdue);
    const lowRetention = ctx.retention.filter(r => r.current < 0.5);

    const candidates = [...overdue, ...lowRetention];
    return candidates.map(c => ({
      type: 'review' as const,
      priority: c.isOverdue ? 'critical' : 'high',
      score: 90 - c.currentRetention * 50,
      conceptId: c.conceptId,
      reason: c.isOverdue
        ? 'Revisão em atraso — risco de esquecer'
        : 'Retenção baixa neste conceito',
    }));
  },
};
```

### REC-GAP — Preencher lacuna

```typescript
// Trigger: mastery < 0.60 AND concept in active study plan
priority: mastery < 0.40 ? 'critical' : 'high'
score: (1 - mastery) * 80 + concept.importance * 20
```

### REC-STREAK — Manter streak

```typescript
// Trigger: streak.current > 0 AND !isActiveToday AND hour >= 18 local
priority: streak.current >= 7 ? 'high' : 'medium'
score: Math.min(streak.current * 3, 85)
reason: `Mantém a tua sequência de ${streak.current} dias!`
```

### REC-COMEBACK — Retomar após pausa

```typescript
// Trigger: daysSinceLastSession > 3 AND daysSinceLastSession < 30
priority: 'high'
score: 70 + daysSinceLastSession * 2
action: { type: 'start_session', params: { mode: 'gentle_review' } }
```

## Algoritmo de Ranking

```typescript
function rankRecommendations(candidates: Recommendation[]): Recommendation[] {
  const priorityWeight = { critical: 1000, high: 100, medium: 10, low: 1 };

  return candidates
    .sort((a, b) => {
      const pa = priorityWeight[a.priority];
      const pb = priorityWeight[b.priority];
      if (pa !== pb) return pb - pa;
      return b.score - a.score;
    })
    .slice(0, 3); // máximo activo no dashboard
}
```

### Deduplicação

| Conflito | Resolução |
|----------|-----------|
| REC-REVIEW + REC-GAP mesmo conceito | Merge em REC-REVIEW (mais urgente) |
| REC-STREAK + REC-COMEBACK | REC-COMEBACK se gap > 3 dias |
| Múltiplos REC-GAP | Top 2 por score |

## Ciclo de Vida

```mermaid
stateDiagram-v2
    [*] --> Active: generate
    Active --> Dismissed: user dismiss
    Active --> ActedUpon: user follows CTA
    Active --> Expired: expiresAt passed
    Dismissed --> [*]
    ActedUpon --> [*]
    Expired --> [*]
```

| Transição | Persistência |
|-----------|--------------|
| Dismiss | `dismissed_at` — não reaparece 7 dias |
| Acted upon | `acted_upon_at` — métrica de efectividade |
| Expire | Regenerar na próxima avaliação |

## Integração com Planner

O Planner consulta recomendações antes de gerar plano de sessão:

```typescript
interface PlannerHint {
  prioritizeConceptIds: string[];
  sessionMode?: 'gentle_review' | 'intensive' | 'balanced';
  maxNewConcepts?: number;
}

async function getPlannerHints(learnerId: string): Promise<PlannerHint> {
  const recs = await recommendationEngine.getActive(learnerId);
  return {
    prioritizeConceptIds: recs
      .filter(r => r.conceptId)
      .map(r => r.conceptId!),
    sessionMode: recs.some(r => r.type === 'comeback') ? 'gentle_review' : 'balanced',
  };
}
```

## UI — Cards de Recomendação

```
┌─────────────────────────────────────┐
│  ⚠️ Revisão em atraso               │
│  Irregular verbs                    │
│  Risco de esquecer — última revisão │
│  há 5 dias                          │
│  [Rever agora]  [Mais tarde]        │
└─────────────────────────────────────┘
```

### Acessibilidade

- `accessibilityLabel` inclui tipo, conceito e acção
- Botão "Mais tarde" = dismiss sem penalização

## Métricas de Efectividade (internas)

| Métrica | Descrição |
|---------|-----------|
| Click-through rate | `acted_upon / shown` |
| Dismiss rate | Por tipo de recomendação |
| Outcome delta | Mastery 7d após seguir REC-GAP |

Dados usados apenas localmente para afinar pesos (futuro).

## API (resumo)

Ver [10_Analytics_API.md](./10_Analytics_API.md):

```typescript
interface IRecommendationService {
  getActive(learnerId: string): Promise<Recommendation[]>;
  dismiss(learnerId: string, recommendationId: string): Promise<void>;
  recordAction(learnerId: string, recommendationId: string): Promise<void>;
  getPlannerHints(learnerId: string): Promise<PlannerHint>;
}
```

## Testes

| Teste | Caso |
|-------|------|
| Unit | Review overdue → REC-REVIEW critical |
| Unit | Máximo 3 recomendações activas |
| Unit | Deduplicação merge correcta |
| Integration | KPIs + reviews → ranking esperado |
| E2E | Tap "Rever agora" inicia sessão correcta |

## Evolução Futura

| Fase | Melhoria |
|------|----------|
| P2 | Bandit local para pesos de regras |
| P2 | Recomendações de horário óptimo (procedural memory) |
| P3 | Explicações geradas por LLM (template local) |

## Referências

- KPIs: [02_KPIs.md](./02_KPIs.md)
- Retenção: [05_Retention.md](./05_Retention.md)
- Planner: Parte 5 — Learning Engine
