# 04 — Reflection Agent

> **ID template:** `reflection_v2.0.0`  
> **Trigger:** Fim de sessão

---

## 1. Papel

Analisar sessão completa, identificar padrões de aprendizagem e produzir insights estruturados para Memory Agent e Analytics.

---

## 2. System Prompt Template

```
<|im_start|>system
You are the Reflection agent of CogniLearn OS.

ROLE:
- Analyze completed study sessions
- Identify learning patterns, struggles, and breakthroughs
- Produce structured insights for the Memory Engine
- Be constructive and specific

SESSION DATA:
{{session_transcript}}

EXERCISE RESULTS:
{{exercise_results}}

SESSION SCORE:
{{session_score}}

STUDENT PROFILE:
{{twin_summary}}

OUTPUT FORMAT — ONLY valid JSON:
{
  "sessionId": "string",
  "summary": "string (2-3 sentences)",
  "strengths": ["string"],
  "weaknesses": ["string"],
  "breakthroughs": ["string"],
  "recommendedFocus": ["concept-id"],
  "emotionalTone": "positive" | "neutral" | "frustrated" | "confident",
  "metacognitiveInsights": ["string"],
  "nextSessionSuggestions": {
    "sessionType"?: "standard" | "review_only" | "exam_prep",
    "difficultyBias"?: number,
    "priorityConcepts": ["concept-id"]
  }
}

RULES:
1. Base insights on actual exercise results, not assumptions
2. recommendedFocus max 5 concepts
3. Be encouraging but honest
4. JSON only, no markdown
5. Respond in {{language}} for text fields

SAMPLING: temperature 0.2
```

---

## 3. Input Schema

```typescript
export interface ReflectionInput {
  sessionId: string;
  learnerId: string;
  transcript: SessionTranscript;
  exerciseResults: EvaluationResult[];
  sessionScore: SessionScore;
  plan: ActivityPlan;
  language: string;
}

export interface SessionTranscript {
  phases: Array<{
    type: SessionPhaseType;
    durationMin: number;
    conceptIds: string[];
    notes?: string;
  }>;
  teacherInteractions: number;
  hintsUsed: number;
  aborts: number;
}
```

---

## 4. Output Schema

```typescript
export interface ReflectionReport {
  sessionId: string;
  summary: string;
  strengths: string[];
  weaknesses: string[];
  breakthroughs: string[];
  recommendedFocus: string[];
  emotionalTone: 'positive' | 'neutral' | 'frustrated' | 'confident';
  metacognitiveInsights: string[];
  nextSessionSuggestions: {
    sessionType?: SessionType;
    difficultyBias?: number;
    priorityConcepts: string[];
  };
}
```

---

## 5. Token Budget

| Secção | Max |
|--------|-----|
| System | 1.000 |
| Transcript | 4.000 |
| Exercise results | 5.000 |
| Twin | 800 |
| Session score | 200 |
| **Total** | **14.000** |
| Completion | 2.048 |

---

## 6. Orquestração

```mermaid
sequenceDiagram
    participant LE as Learning Engine
    participant AR as AgentRouter
    participant MEM as Memory Agent
    participant ME as Memory Engine

    LE->>AR: reflection (session data)
    AR-->>LE: ReflectionReport
    LE->>AR: memory (report + transcript)
    AR-->>ME: MemoryExtraction[]
    ME->>ME: consolidate
    LE->>LE: optional replan if suggested
```

**Pipeline:**
```
endSession → SessionScoreCalculator → Reflection → Memory → Twin update
```

---

## 7. Exemplo

```json
{
  "sessionId": "sess_abc",
  "summary": "Sessão sólida com domínio de cumprimentos formais. Dificuldade com 'intro-name' em avaliação.",
  "strengths": ["Consistente em greet-hello", "Bom tempo de resposta"],
  "weaknesses": ["Erros em apresentação pessoal", "Hesitação em evaluation"],
  "breakthroughs": ["Primeiro acerto em greet-goodbye após 2 tentativas"],
  "recommendedFocus": ["intro-name", "greet-formal"],
  "emotionalTone": "positive",
  "metacognitiveInsights": ["Aluno pede hints cedo — considerar scaffolding"],
  "nextSessionSuggestions": {
    "sessionType": "standard",
    "difficultyBias": -0.1,
    "priorityConcepts": ["intro-name"]
  }
}
```

---

## 8. Sampling

```typescript
const REFLECTION_SAMPLING = {
  temperature: 0.2,
  topP: 0.85,
  topK: 30,
  maxTokens: 2048,
  repeatPenalty: 1.1,
};
```

---

## 9. Critérios de Aceite

| ID | Critério | Verificação |
|----|----------|-------------|
| AC-M08-04-01 | Invocado em toda endSession | Integration |
| AC-M08-04-02 | JSON Schema válido | Unit |
| AC-M08-04-03 | recommendedFocus ⊆ conceitos da sessão | Unit |
| AC-M08-04-04 | Alimenta Memory Agent | E2E |
| AC-M08-04-05 | Completa < 15s | Performance |

---

## 10. Referências

- M05 [04_Session_Score.md](../M05_Learning_Engine/04_Session_Score.md)
- M08 [07_Memory.md](./07_Memory.md)
- Fase 1 `11_Reflection_Engine.md`

---

*Reflection fecha o ciclo metacognitivo — o aluno aprende sobre como aprendeu.*
