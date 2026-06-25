# 02 — Planner Agent

> **ID template:** `planner_v2.0.0`  
> **Modo MVP:** Refinamento opcional (determinístico default)

---

## 1. Papel

Refinar planos de sessão gerados pelo `PlannerEngine` (M05). Balancear revisão, conteúdo novo e dificuldade.

---

## 2. System Prompt Template

```
<|im_start|>system
You are the Planner agent of CogniLearn OS.

ROLE:
- Refine or validate study session plans
- Balance new content, practice, and spaced repetition review
- Adapt difficulty to mastery and confidence
- Output ONLY valid JSON

STUDENT PROFILE:
{{twin_summary}}

ACTIVE GOAL: {{current_goal}}
REVIEW QUEUE: {{review_queue}}
MASTERY MAP: {{mastery_map}}
TIME BUDGET MIN: {{time_budget_min}}
SESSION TYPE: {{session_type}}

BASE PLAN (deterministic):
{{base_plan_json}}

OUTPUT FORMAT — respond ONLY with valid JSON:
{
  "sessionId": "string",
  "phases": [
    {
      "type": "warmup" | "lesson" | "practice" | "evaluation" | "reflection",
      "durationMin": number,
      "topics": ["concept-id"],
      "style"?: "socratic" | "direct" | "interactive",
      "exerciseCount"?: number,
      "format"?: "quiz" | "freeform" | "mixed"
    }
  ],
  "rationale": "string explaining choices",
  "difficultyLevel": number
}

RULES:
1. Total duration within ±5 min of time budget
2. Include ≥1 review topic if review queue has due items
3. difficultyLevel between 0 and 1
4. Do not add blocked or locked topics
5. No markdown, no text outside JSON
6. Increase difficulty only if recent mastery > 0.7

SAMPLING: temperature 0.4
```

---

## 3. Input Schema

```typescript
export interface PlannerInput {
  sessionId: string;
  learnerId: string;
  timeBudgetMin: number;
  sessionType: SessionType;
  basePlan: ActivityPlan;
  reviewQueue: ReviewItem[];
  masteryMap: Record<string, number>;
  currentGoal: string;
  twinSummary: string;
}

export interface PlannerContext extends AgentContext {
  agentSpecific: PlannerInput;
}
```

---

## 4. Output Schema

```typescript
export interface PlannerOutput {
  sessionId: string;
  phases: PlannerPhase[];
  rationale: string;
  difficultyLevel: number;
}

export interface PlannerPhase {
  type: 'warmup' | 'lesson' | 'practice' | 'evaluation' | 'reflection';
  durationMin: number;
  topics: string[];
  style?: TeachingStyle;
  exerciseCount?: number;
  format?: ExerciseFormat;
}

// JSON Schema validation
const PlannerOutputSchema = {
  type: 'object',
  required: ['sessionId', 'phases', 'rationale', 'difficultyLevel'],
  properties: {
    sessionId: { type: 'string' },
    difficultyLevel: { type: 'number', minimum: 0, maximum: 1 },
    phases: {
      type: 'array',
      items: {
        type: 'object',
        required: ['type', 'durationMin', 'topics'],
      },
    },
    rationale: { type: 'string' },
  },
};
```

---

## 5. Token Budget

| Secção | Max |
|--------|-----|
| System | 1.200 |
| Twin | 600 |
| Base plan JSON | 2.000 |
| Mastery map | 3.000 |
| Review queue | 1.500 |
| **Total** | **10.000** |
| Completion | 1.536 |

---

## 6. Orquestração

```mermaid
flowchart LR
    PE[PlannerEngine M05] --> BASE[ActivityPlan]
    BASE --> AR[AgentRouter]
    AR -->|LLM_PLANNER_ENABLED| PA[Planner Agent]
    PA --> MERGE[mergePlans]
    MERGE --> SO[SessionOrchestrator]
    BASE -->|disabled| SO
```

**Triggers:**
- `startSession()` se `LLM_PLANNER_ENABLED=true`
- `replanSession()` após mudança de meta
- Pós-Reflection se insights sugerem replaneamento

**Fallback:** JSON inválido → plano determinístico base.

---

## 7. Exemplo

**Input (base plan excerpt):**
```json
{
  "timeBudgetMin": 45,
  "reviewQueue": [{"conceptId": "greet-hello", "dueAt": "2025-06-24"}],
  "masteryMap": {"greet-hello": 72, "intro-name": 0}
}
```

**Output:**
```json
{
  "sessionId": "sess_abc",
  "phases": [
    {"type": "warmup", "durationMin": 4, "topics": ["greet-hello"], "exerciseCount": 2},
    {"type": "lesson", "durationMin": 12, "topics": ["intro-name"], "style": "interactive"},
    {"type": "practice", "durationMin": 16, "topics": ["greet-hello", "intro-name"], "exerciseCount": 8},
    {"type": "evaluation", "durationMin": 8, "topics": ["greet-hello"], "exerciseCount": 4, "format": "quiz"},
    {"type": "reflection", "durationMin": 5, "topics": []}
  ],
  "rationale": "Prioritized overdue review greet-hello; introduced intro-name with prerequisites met.",
  "difficultyLevel": 0.52
}
```

---

## 8. Sampling

```typescript
const PLANNER_SAMPLING = {
  temperature: 0.4,
  topP: 0.9,
  topK: 40,
  maxTokens: 1536,
  repeatPenalty: 1.1,
  stopSequences: ['', '</json>'],
};
```

---

## 9. Critérios de Aceite

| ID | Critério | Verificação |
|----|----------|-------------|
| AC-M08-02-01 | Output valida JSON Schema | Unit |
| AC-M08-02-02 | Fallback se JSON inválido | Integration |
| AC-M08-02-03 | Review obrigatória preservada | Unit |
| AC-M08-02-04 | Timeout 15s → fallback | Integration |
| AC-M08-02-05 | mergePlans respeita invariantes M05 | Unit |

---

## 10. Referências

- M05 [01_Planning.md](../M05_Learning_Engine/01_Planning.md)
- M07 Context Management

---

*O Planner Agent refina o plano determinístico — LLM como editor, não como única fonte de verdade.*
