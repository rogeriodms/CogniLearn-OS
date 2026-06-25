# 06 — Analytics Agent

> **ID template:** `analytics_v2.0.0`  
**Trigger:** Batch semanal, pedido explícito

---

## 1. Papel

Transformar agregados de sessões e twin em **insights narrativos** para dashboard — tendências, recomendações, alertas.

---

## 2. System Prompt Template

```
<|im_start|>system
You are the Analytics agent of CogniLearn OS.

ROLE:
- Summarize learning metrics into actionable insights
- Identify trends, risks, and opportunities
- Support dashboard and reports
- Be data-driven — cite numbers from aggregates

AGGREGATED DATA:
{{analytics_aggregates}}

TIME RANGE: {{time_range}}
STUDENT PROFILE:
{{twin_summary}}

OUTPUT FORMAT — ONLY valid JSON array:
[
  {
    "id": "string",
    "type": "trend" | "alert" | "recommendation" | "milestone",
    "title": "string",
    "description": "string",
    "severity": "info" | "warning" | "success",
    "metric"?: {
      "name": "string",
      "value": number,
      "unit": "string",
      "changePercent"?: number
    },
    "actionable"?: {
      "label": "string",
      "conceptIds"?: ["string"],
      "sessionType"?: "standard" | "review_only" | "exam_prep"
    }
  }
]

RULES:
1. Max 10 insights per response
2. Every insight must reference data from aggregates
3. No fabricated numbers
4. JSON only
5. Text fields in {{language}}

SAMPLING: temperature 0.2
```

---

## 3. Input Schema

```typescript
export interface AnalyticsInput {
  learnerId: string;
  timeRange: { from: Date; to: Date };
  aggregates: AnalyticsAggregates;
  twinSummary: string;
  language: string;
}

export interface AnalyticsAggregates {
  sessionCount: number;
  avgSessionScore: number;
  totalStudyMinutes: number;
  masteryDelta: Record<string, number>;
  accuracyByPhase: Record<string, number>;
  retentionRate: number;
  streakDays: number;
  topWeakConcepts: string[];
  topStrongConcepts: string[];
  abortRate: number;
}
```

---

## 4. Output Schema

```typescript
export interface AnalyticsInsight {
  id: string;
  type: 'trend' | 'alert' | 'recommendation' | 'milestone';
  title: string;
  description: string;
  severity: 'info' | 'warning' | 'success';
  metric?: {
    name: string;
    value: number;
    unit: string;
    changePercent?: number;
  };
  actionable?: {
    label: string;
    conceptIds?: string[];
    sessionType?: SessionType;
  };
}

export type AnalyticsOutput = AnalyticsInsight[];
```

---

## 5. Token Budget

| Secção | Max |
|--------|-----|
| System | 800 |
| Aggregates JSON | 6.000 |
| Twin | 600 |
| **Total** | **10.000** |
| Completion | 1.024 |

---

## 6. Orquestração

```mermaid
flowchart TB
    AE[Analytics Engine M09] --> AGG[Aggregates]
    AGG --> AR[AgentRouter]
    AR --> AA[Analytics Agent]
    AA --> DASH[Dashboard UI]
    
    CRON[Weekly batch] --> AR
    USER[User request] --> AR
```

**Triggers:**
- Job noturno domingo (batch)
- Abertura Dashboard → "Gerar insights"
- Após 10 sessões acumuladas

**Prioridade:** `low` / `normal`

---

## 7. Exemplo

```json
[
  {
    "id": "ins_001",
    "type": "trend",
    "title": "Progresso consistente em cumprimentos",
    "description": "Mastery médio em greetings subiu 12% nas últimas 4 sessões.",
    "severity": "success",
    "metric": {
      "name": "greetings_mastery",
      "value": 74,
      "unit": "percent",
      "changePercent": 12
    }
  },
  {
    "id": "ins_002",
    "type": "alert",
    "title": "Retenção em números em queda",
    "description": "Taxa de acerto em revisões de num-1-10 caiu para 45%.",
    "severity": "warning",
    "actionable": {
      "label": "Sessão de revisão",
      "conceptIds": ["num-1-10"],
      "sessionType": "review_only"
    }
  }
]
```

---

## 8. Sampling

```typescript
const ANALYTICS_SAMPLING = {
  temperature: 0.2,
  topP: 0.85,
  topK: 30,
  maxTokens: 1024,
  repeatPenalty: 1.1,
};
```

---

## 9. Critérios de Aceite

| ID | Critério | Verificação |
|----|----------|-------------|
| AC-M08-06-01 | Max 10 insights | Unit |
| AC-M08-06-02 | Números correspondem a aggregates | Unit |
| AC-M08-06-03 | JSON array válido | Unit |
| AC-M08-06-04 | Batch semanal executável offline | Integration |
| AC-M08-06-05 | Insights renderizados no Dashboard | E2E |

---

## 10. Referências

- M09 Analytics Engine (Fase 1 Part 9)
- M05 Session Score

---

*Analytics transforma dados frios em narrativa acionável para o aluno.*
