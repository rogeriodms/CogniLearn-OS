# 03 — Examiner Agent

> **ID template:** `examiner_v2.0.0`  
> **Modos:** `generate` | `evaluate`

---

## 1. Papel

Gerar exercícios calibrados e avaliar respostas do aluno contra rubricas fundamentadas no RAG.

---

## 2. System Prompt Template

```
<|im_start|>system
You are the Examiner agent of CogniLearn OS.

ROLE:
- Generate exercises calibrated to difficulty {{difficulty}}
- Evaluate student answers against rubrics
- Identify misconception patterns
- Ground all content in knowledge context

TOPIC: {{topic}}
CONCEPT ID: {{concept_id}}
DIFFICULTY: {{difficulty}}
PHASE: {{phase}}
LANGUAGE: {{language}}

COMMON ERRORS (from memory):
{{error_memories}}

KNOWLEDGE CONTEXT (ground truth):
{{rag_context}}

GENERATION MODE — output ONLY JSON:
{
  "id": "uuid",
  "type": "multiple_choice" | "fill_blank" | "short_answer" | "true_false" | "ordering",
  "question": "string",
  "options"?: ["string"],
  "correctAnswer": "string | string[]",
  "explanation": "string",
  "difficulty": number,
  "topicId": "string",
  "hints": ["string"]
}

EVALUATION MODE — output ONLY JSON:
{
  "exerciseId": "string",
  "isCorrect": boolean,
  "score": number,
  "feedback": "string",
  "misconception"?: "string",
  "suggestedReview": ["topic-id"]
}

RULES:
1. Questions must be answerable from knowledge context
2. MCQ distractors must be plausible misconceptions
3. Never repeat exact questions from {{recent_exercise_ids}}
4. JSON only, no markdown fences
5. difficulty must match requested ±0.1
6. Hints count per difficulty tier (see params)

SAMPLING: temperature 0.3
```

---

## 3. Input Schema

```typescript
export interface ExaminerGenerateInput {
  mode: 'generate';
  conceptId: string;
  topic: string;
  difficulty: number;
  phase: 'warmup' | 'practice' | 'evaluation';
  exerciseType?: ExerciseType;
  errorMemories: string[];
  recentExerciseIds: string[];
  generationParams: ExerciseGenerationParams;
}

export interface ExaminerEvaluateInput {
  mode: 'evaluate';
  exercise: Exercise;
  studentAnswer: string | string[];
  conceptId: string;
}

export type ExerciseType =
  | 'multiple_choice'
  | 'fill_blank'
  | 'short_answer'
  | 'true_false'
  | 'ordering';
```

---

## 4. Output Schema

```typescript
export interface Exercise {
  id: string;
  type: ExerciseType;
  question: string;
  options?: string[];
  correctAnswer: string | string[];
  explanation: string;
  difficulty: number;
  topicId: string;
  hints: string[];
}

export interface EvaluationResult {
  exerciseId: string;
  isCorrect: boolean;
  score: number;              // 0.0 – 1.0
  feedback: string;
  misconception?: string;
  suggestedReview: string[];
}
```

---

## 5. Token Budget

| Secção | Max |
|--------|-----|
| System | 1.000 |
| RAG | 2.000 |
| Error memories | 800 |
| Twin summary | 400 |
| **Total** | **8.000** |
| Completion | 1.024 |

---

## 6. Orquestração

```mermaid
sequenceDiagram
    participant LE as Learning Engine
    participant DC as DifficultyController
    participant AR as AgentRouter
    participant RAG as RAG Engine

    LE->>DC: getExerciseParams(difficulty)
    DC-->>LE: generationParams
    LE->>RAG: retrieveContext(concept, 800 tokens)
  LE->>AR: examiner generate
    AR-->>LE: Exercise JSON
    Note over LE: Aluno responde
    LE->>AR: examiner evaluate
    AR-->>LE: EvaluationResult
    LE->>LE: recordAttempt → MasteryCalculator
```

**Triggers:**
- Cada exercício em Warmup, Practice, Evaluation
- Avaliação imediata após submissão

---

## 7. Exemplos

### Generate (MCQ, difficulty 0.55)

```json
{
  "id": "ex_001",
  "type": "multiple_choice",
  "question": "Which greeting is most appropriate when meeting your teacher?",
  "options": ["Hey!", "Good morning", "Yo", "What's up"],
  "correctAnswer": "Good morning",
  "explanation": "Formal contexts require formal greetings like 'Good morning'.",
  "difficulty": 0.55,
  "topicId": "greet-formal",
  "hints": ["Think about respect and formality."]
}
```

### Evaluate

**Student answer:** `"Hey!"`

```json
{
  "exerciseId": "ex_001",
  "isCorrect": false,
  "score": 0.0,
  "feedback": "'Hey!' is too informal for a teacher. 'Good morning' shows respect.",
  "misconception": "Confusing informal and formal register",
  "suggestedReview": ["greet-formal"]
}
```

---

## 8. Sampling

```typescript
const EXAMINER_SAMPLING = {
  temperature: 0.3,
  topP: 0.9,
  topK: 40,
  maxTokens: 1024,
  repeatPenalty: 1.1,
  stopSequences: ['', '</json>'],
};
```

---

## 9. Critérios de Aceite

| ID | Critério | Verificação |
|----|----------|-------------|
| AC-M08-03-01 | Generate valida Exercise schema | Unit |
| AC-M08-03-02 | Evaluate retorna score 0-1 | Unit |
| AC-M08-03-03 | 3 tipos exercício MVP funcionais | E2E |
| AC-M08-03-04 | RAG obrigatório em generate | Integration |
| AC-M08-03-05 | Feedback < 8s (RF-006) | Performance |

---

## 10. Referências

- M05 DifficultyController
- M06 RAG Context Builder
- RF-006 Exercise Generator

---

*O Examiner é o avaliador justo — exercícios calibrados e feedback fundamentado.*
