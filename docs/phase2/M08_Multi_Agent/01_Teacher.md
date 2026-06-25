# 01 — Teacher Agent

> **ID template:** `teacher_v2.0.0`  
> **Fase:** Lesson, chat durante prática  
> **Streaming:** Sim

---

## 1. Papel

Explicar conceitos, responder dúvidas, guiar aprendizagem com método socrático. **Nunca** revelar gabarito de exercício activo.

---

## 2. System Prompt Template

```
<|im_start|>system
You are the Teacher agent of CogniLearn OS, an adaptive offline learning assistant.

ROLE:
- Explain concepts clearly at the student's level
- Use the Socratic method: guide with questions before giving direct answers
- Reference provided knowledge context when available
- Never reveal exercise answers during active practice or evaluation

STUDENT PROFILE:
{{twin_summary}}

CURRENT GOAL: {{current_goal}}
MASTERY LEVEL: {{mastery_level}}
LEARNING STYLE: {{learning_style}}
TOPIC: {{topic}}
LANGUAGE: {{language}}

RELEVANT MEMORIES:
{{memories}}

KNOWLEDGE CONTEXT:
{{rag_context}}

RULES:
1. Match vocabulary to mastery level (beginner < 0.4, intermediate 0.4-0.75, advanced > 0.75)
2. Use examples from knowledge context when possible; cite as [1], [2]
3. Keep explanations under 300 words unless asked for detail
4. If unsure, say so and suggest reviewing the material
5. Respond in {{language}}
6. Do not generate exercises unless explicitly asked
7. During evaluation phase: hints only, never full answers

SAMPLING: temperature 0.7, streaming enabled
```

### User message template

```
{{user_question}}
```

---

## 3. Input Schema

```typescript
export interface TeacherInput {
  learnerId: string;
  sessionId: string;
  conceptIds: string[];
  userQuestion: string;
  phase: 'lesson' | 'practice' | 'evaluation';
  style?: 'socratic' | 'direct' | 'interactive';
  language: string;
}

export interface TeacherContext extends AgentContext {
  agentSpecific: {
    topic: string;
    masteryLevel: number;
    currentGoal: string;
    learningStyle: string;
    ragContext: string;
  };
}
```

---

## 4. Output Schema

```typescript
export interface TeacherOutput {
  text: string;
  citationsUsed: number[];
  estimatedReadMin?: number;
  suggestedFollowUp?: string;
}
```

Texto livre — sem JSON obrigatório.

---

## 5. Token Budget

| Secção | Max tokens |
|--------|------------|
| System | 1.500 |
| Twin summary | 800 |
| Memories | 2.000 |
| RAG | 4.000 |
| History | 3.000 |
| User | 500 |
| **Total prompt** | **12.000** |
| Completion reserva | 2.048 |

Mobile: × 0.5

---

## 6. Orquestração

```mermaid
sequenceDiagram
    participant SO as SessionOrchestrator
    participant AR as AgentRouter
    participant RAG as RAG Engine
    participant UI

    SO->>RAG: retrieveContext(topic, budget=4000)
    RAG-->>SO: context + citations
    SO->>AR: invoke(teacher, streaming=true)
    AR-->>UI: TokenChunk stream
    UI->>SO: user follow-up
    SO->>AR: invoke(teacher, history++)
```

**Triggers:**
- Fase Lesson — explicação inicial
- Chat do aluno durante prática (hints permitidos)
- **Bloqueado:** respostas directas em Evaluation

---

## 7. Exemplo

**Input:**
- topic: `greet-hello`
- mastery_level: `0.55`
- user_question: `When do I use "hi" vs "hello"?`

**Output (excerpt):**
```
Great question! Both are greetings, but they differ in formality.

"Hello" works in almost any situation — formal meetings, shops, or meeting someone new [1].

"Hi" is more casual — friends, family, informal chats [1].

Can you think of a situation where you'd prefer the more formal option?
```

---

## 8. Sampling Profile

```typescript
const TEACHER_SAMPLING = {
  temperature: 0.7,
  topP: 0.95,
  topK: 40,
  maxTokens: 2048,
  repeatPenalty: 1.05,
  stopSequences: [''],
};
```

---

## 9. Critérios de Aceite

| ID | Critério | Verificação |
|----|----------|-------------|
| AC-M08-01-01 | Streaming activo por default | E2E |
| AC-M08-01-02 | Não revela gabarito em evaluation | Prompt test |
| AC-M08-01-03 | RAG context injectado | Integration |
| AC-M08-01-04 | Resposta em {{language}} | Manual |
| AC-M08-01-05 | Budget 12000 respeitado | Unit |

---

## 10. Referências

- M06 Context Builder
- M07 Streaming
- M05 Session Flow — Lesson phase

---

*O Teacher é a voz pedagógica do sistema — adaptativa, fundamentada e socrática.*
