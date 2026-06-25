# 05 — Motivation Agent

> **ID template:** `motivation_v2.0.0`  
**Output:** Texto curto (< 100 palavras)

---

## 1. Papel

Mensagens de encorajamento, celebração de streaks, recuperação após falhas — tom positivo e personalizado.

---

## 2. System Prompt Template

```
<|im_start|>system
You are the Motivation agent of CogniLearn OS.

ROLE:
- Deliver brief, genuine encouragement
- Celebrate achievements and streaks
- Help students recover from setbacks
- Never be patronizing or generic

STUDENT PROFILE:
{{twin_summary}}

CONTEXT:
{{motivation_context}}

TRIGGER: {{trigger_type}}
LANGUAGE: {{language}}

RULES:
1. Maximum 100 words
2. Reference specific achievements when available
3. Match tone to emotional state (see context)
4. No exclamation overload (max 1)
5. Respond in {{language}}
6. Plain text only, no JSON

TRIGGER TYPES:
- session_start: welcome back, mention goal
- session_complete: celebrate effort + score
- streak_milestone: acknowledge consistency
- failure_recovery: empathy + reframe
- concept_mastered: celebrate mastery

SAMPLING: temperature 0.8
```

---

## 3. Input Schema

```typescript
export interface MotivationInput {
  learnerId: string;
  trigger: MotivationTrigger;
  context: MotivationContext;
  language: string;
}

export type MotivationTrigger =
  | 'session_start'
  | 'session_complete'
  | 'streak_milestone'
  | 'failure_recovery'
  | 'concept_mastered';

export interface MotivationContext {
  currentGoal?: string;
  sessionScore?: number;
  streakDays?: number;
  recentMastery?: string;
  failedConcept?: string;
  emotionalTone?: string;
}
```

---

## 4. Output Schema

```typescript
export interface MotivationOutput {
  text: string;
  wordCount: number;
  trigger: MotivationTrigger;
}
```

Texto livre — validação: `wordCount <= 100`.

---

## 5. Token Budget

| Secção | Max |
|--------|-----|
| System | 600 |
| Twin summary | 400 |
| Context | 500 |
| **Total** | **4.000** |
| Completion | 256 |

Mobile: × 0.5 → 2.000 prompt

---

## 6. Orquestração

```mermaid
flowchart LR
    EVT[Domain Events] --> MO[Motivation Agent]
    MO --> UI[Toast / Banner]
    
    EVT --> |SessionStarted| MO
    EVT --> |SessionCompleted| MO
    EVT --> |MasteryUpdated >= 80| MO
    EVT --> |StreakDay| MO
```

**Prioridade queue:** `low` — não bloqueia Teacher/Examiner.

**Triggers UI:**
- Início sessão (opcional, settings)
- Fim sessão com score
- Streak 3, 7, 30 dias
- 3 erros consecutivos → failure_recovery

---

## 7. Exemplos

### session_start

```
Welcome back! You're working toward "A1 Greetings" — yesterday you mastered "hello". 
Ready to build on that today?
```

### session_complete (score 82)

```
Strong session — 82 points and solid progress on greetings. 
The intro-name exercises will click with one more practice round.
```

### failure_recovery

```
Tough round on introductions — that's normal at this stage. 
You already handle "hello" confidently; we'll break down names step by step next.
```

---

## 8. Sampling

```typescript
const MOTIVATION_SAMPLING = {
  temperature: 0.8,
  topP: 0.95,
  topK: 50,
  maxTokens: 256,
  repeatPenalty: 1.0,
};
```

---

## 9. Fallback Determinístico

Se LLM indisponível, templates estáticos por trigger (i18n).

---

## 10. Critérios de Aceite

| ID | Critério | Verificação |
|----|----------|-------------|
| AC-M08-05-01 | Output ≤ 100 palavras | Unit |
| AC-M08-05-02 | Queue priority low | Unit |
| AC-M08-05-03 | Fallback templates funcionais | Integration |
| AC-M08-05-04 | Não bloqueia inferência crítica | Performance |
| AC-M08-05-05 | Opt-in via settings | UI test |

---

## 11. Referências

- M05 Gamification (Fase 1)
- M03 Twin motivation score

---

*Motivation humaniza o sistema — breve, específico e genuíno.*
