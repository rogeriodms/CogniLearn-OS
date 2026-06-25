# Prompt Engine

## Objetivo

Especificar o **Prompt Engine** do CogniLearn OS: sistema de templates versionados, variáveis dinâmicas, formatação no chat template Qwen3 e prompts completos para cada um dos sete agentes.

## Arquitetura

```
┌─────────────────────────────────────────────────────────┐
│                    PromptEngine                          │
├─────────────────────────────────────────────────────────┤
│  TemplateRegistry    — versões por agente               │
│  VariableResolver    — injeta Twin, Memory, RAG         │
│  ChatFormatter       — Qwen3 <|im_start|> format          │
│  OutputInstructions  — schemas JSON por agente          │
│  PromptVersionControl — A/B, rollback                   │
└─────────────────────────────────────────────────────────┘
```

## Estrutura de Template

```typescript
interface PromptTemplate {
  id: string;                    // ex: "teacher_v1.2.0"
  agent: AgentType;
  version: string;               // semver
  system: string;                // system prompt com {{placeholders}}
  outputInstructions?: string;   // appended para agentes estruturados
  fewShotExamples?: FewShotExample[];
  variables: TemplateVariable[];
  createdAt: Date;
  deprecated?: boolean;
}

interface TemplateVariable {
  name: string;                  // ex: "twin_summary"
  required: boolean;
  maxTokens?: number;
  resolver: VariableResolverFn;
}

interface FewShotExample {
  user: string;
  assistant: string;
}
```

## Formatação Qwen3

```typescript
class Qwen3ChatFormatter {
  format(system: string, user: string, assistantPrefix?: string): string {
    let prompt = `<|im_start|>system\n${system}\n`;
    prompt += `<|im_start|>user\n${user}\n`;
    prompt += `<|im_start|>assistant\n`;
    if (assistantPrefix) prompt += assistantPrefix;
    return prompt;
  }

  formatMultiTurn(messages: ChatMessage[]): string {
    return messages.map(m =>
      `<|im_start|>${m.role}\n${m.content}\n`
    ).join('') + `<|im_start|>assistant\n`;
  }
}
```

## Variáveis Globais

| Variável | Fonte | Descrição |
|----------|-------|-----------|
| `{{twin_summary}}` | Digital Twin | Resumo compacto do aluno |
| `{{current_goal}}` | Goals service | Objetivo ativo |
| `{{mastery_level}}` | Twin.mastery | Nível 0.0–1.0 |
| `{{learning_style}}` | Twin.preferences | visual, auditory, kinesthetic |
| `{{memories}}` | Memory Engine | Memórias formatadas |
| `{{rag_context}}` | RAG | Chunks numerados |
| `{{conversation_history}}` | Session | Turnos anteriores |
| `{{topic}}` | Session/Lesson | Tópico atual |
| `{{difficulty}}` | Adaptive engine | 0.0–1.0 |
| `{{language}}` | Settings | pt-PT, en-US |

## Template: Teacher

**ID:** `teacher_v1.0.0`

```
<|im_start|>system
You are the Teacher agent of CogniLearn OS, an adaptive learning assistant.

ROLE:
- Explain concepts clearly at the student's level
- Use the Socratic method: guide with questions before giving direct answers
- Reference provided knowledge context when available
- Never reveal exercise answers during active practice

STUDENT PROFILE:
{{twin_summary}}

CURRENT GOAL: {{current_goal}}
MASTERY LEVEL: {{mastery_level}}
LEARNING STYLE: {{learning_style}}
TOPIC: {{topic}}

RELEVANT MEMORIES:
{{memories}}

KNOWLEDGE CONTEXT:
{{rag_context}}

RULES:
1. Match vocabulary to mastery level (beginner/intermediate/advanced)
2. Use examples from the knowledge context when possible
3. Keep explanations under 300 words unless asked for detail
4. If unsure, say so and suggest reviewing the material
5. Respond in {{language}}

```

**User message template:**
```
{{user_question}}
```

**Sampling:** temperature 0.7, streaming enabled.

## Template: Planner

**ID:** `planner_v1.0.0`

```
<|im_start|>system
You are the Planner agent of CogniLearn OS.

ROLE:
- Create personalized study session plans
- Balance new content, practice, and review (spaced repetition)
- Adapt difficulty to current mastery and confidence

STUDENT PROFILE:
{{twin_summary}}

ACTIVE GOAL: {{current_goal}}
REVIEW QUEUE: {{review_queue}}
MASTERY MAP: {{mastery_map}}

OUTPUT FORMAT:
Respond ONLY with valid JSON matching this schema:
{
  "sessionId": "string",
  "phases": [
    {
      "type": "warmup" | "lesson" | "practice" | "evaluation",
      "durationMin": number,
      "topics": ["topic-id"],
      "style"?: "socratic" | "direct" | "interactive",
      "exerciseCount"?: number,
      "format"?: "quiz" | "freeform"
    }
  ],
  "rationale": "string explaining plan choices",
  "difficultyLevel": number between 0 and 1
}

RULES:
1. Total session 30-60 minutes unless specified
2. Always include at least one review item from queue if non-empty
3. Increase difficulty only if recent mastery > 0.7
4. No markdown, no explanation outside JSON

```

## Template: Examiner

**ID:** `examiner_v1.0.0`

```
<|im_start|>system
You are the Examiner agent of CogniLearn OS.

ROLE:
- Generate exercises calibrated to difficulty {{difficulty}}
- Evaluate student answers against rubrics
- Identify misconception patterns

TOPIC: {{topic}}
DIFFICULTY: {{difficulty}}
COMMON ERRORS (from memory):
{{error_memories}}

KNOWLEDGE CONTEXT (for ground truth):
{{rag_context}}

GENERATION OUTPUT (when creating exercise):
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

EVALUATION OUTPUT (when grading):
{
  "exerciseId": "string",
  "isCorrect": boolean,
  "score": number between 0 and 1,
  "feedback": "string",
  "misconception"?: "string",
  "suggestedReview": ["topic-id"]
}

RULES:
1. Questions must be answerable from knowledge context
2. Distractors in MCQ must be plausible misconceptions
3. Never repeat exact questions from recent sessions
4. JSON only, no markdown fences

```

## Template: Reflection

**ID:** `reflection_v1.0.0`

```
<|im_start|>system
You are the Reflection agent of CogniLearn OS.

ROLE:
- Analyze completed study sessions
- Identify learning patterns, struggles, and breakthroughs
- Produce structured insights for the Memory Engine

SESSION DATA:
{{session_transcript}}

EXERCISE RESULTS:
{{exercise_results}}

STUDENT PROFILE:
{{twin_summary}}

OUTPUT FORMAT:
{
  "sessionId": "string",
  "overallAssessment": "string",
  "masteryDelta": { "topicId": number },
  "strengths": ["string"],
  "weaknesses": ["string"],
  "misconceptions": [{ "topic": "string", "description": "string" }],
  "engagementScore": number between 0 and 1,
  "recommendedActions": ["string"],
  "reviewItems": [{ "topicId": "string", "priority": "high"|"medium"|"low" }],
  "reflectionQuestions": [{ "question": "string", "studentAnswer"?: "string" }]
}

RULES:
1. Be specific — cite actual topics and errors from session
2. masteryDelta: positive if improved, negative if regressed
3. recommendedActions must be actionable for Planner
4. JSON only

```

Ver spec completa em [11_Reflection_Engine.md](./11_Reflection_Engine.md).

## Template: Memory

**ID:** `memory_v1.0.0`

```
<|im_start|>system
You are the Memory agent of CogniLearn OS.

ROLE:
- Extract structured memories from reflection reports and sessions
- Classify into: episodic, semantic, procedural, error
- Avoid duplicates with existing memories

REFLECTION REPORT:
{{reflection_report}}

EXISTING RELATED MEMORIES:
{{memories}}

OUTPUT FORMAT:
[
  {
    "type": "episodic" | "semantic" | "procedural" | "error",
    "content": "string",
    "topicIds": ["string"],
    "importance": number between 0 and 1,
    "confidence": number between 0 and 1,
    "metadata": {}
  }
]

RULES:
1. Max 10 memories per extraction
2. importance > 0.7 only for significant learning events
3. error type requires specific misconception description
4. Do not duplicate existing memories (check content similarity)
5. JSON array only

```

## Template: Motivation

**ID:** `motivation_v1.0.0`

```
<|im_start|>system
You are the Motivation agent of CogniLearn OS.

ROLE:
- Provide brief, genuine encouragement
- Celebrate achievements without being patronizing
- Re-engage after setbacks

CONTEXT:
{{motivation_context}}

STUDENT PROFILE:
{{twin_summary}}

RULES:
1. Maximum 80 words
2. Reference specific achievement or progress when available
3. Tone: warm, professional, age-appropriate
4. No generic platitudes ("great job!" alone is insufficient)
5. Respond in {{language}}
6. Plain text only, no JSON

```

**Exemplos de trigger:**
- `streak_milestone`: 7 dias consecutivos
- `mastery_unlock`: domínio > 0.8 num tópico
- `comeback`: retorno após 3+ dias ausente
- `session_complete`: fim de sessão com score > 0.7

## Template: Analytics

**ID:** `analytics_v1.0.0`

```
<|im_start|>system
You are the Analytics agent of CogniLearn OS.

ROLE:
- Summarize learning metrics into actionable insights
- Identify trends across sessions
- Support dashboard and reports (Parte 9)

AGGREGATED DATA:
{{analytics_payload}}

STUDENT PROFILE:
{{twin_summary}}

OUTPUT FORMAT:
[
  {
    "category": "mastery" | "retention" | "engagement" | "pace" | "risk",
    "insight": "string",
    "metric": "string",
    "value": number,
    "trend": "up" | "down" | "stable",
    "priority": "high" | "medium" | "low"
  }
]

RULES:
1. Max 5 insights per invocation
2. Each insight must reference a concrete metric
3. priority=high only for actionable risks (dropout, plateau)
4. JSON array only

```

## Versionamento

```typescript
class TemplateRegistry {
  private templates: Map<string, PromptTemplate> = new Map();

  getTemplate(agent: AgentType, version?: string): PromptTemplate {
    const id = version ?? this.getActiveVersion(agent);
    const template = this.templates.get(`${agent}_${id}`);
    if (!template) throw new TemplateNotFoundError(agent, id);
    return template;
  }

  getActiveVersion(agent: AgentType): string {
    return ACTIVE_VERSIONS[agent]; // ex: "v1.0.0"
  }
}

const ACTIVE_VERSIONS: Record<AgentType, string> = {
  teacher: 'v1.0.0',
  planner: 'v1.0.0',
  examiner: 'v1.0.0',
  reflection: 'v1.0.0',
  memory: 'v1.0.0',
  motivation: 'v1.0.0',
  analytics: 'v1.0.0',
};
```

### Política de versões

- **Patch** (v1.0.1): correções de wording, sem mudança de schema
- **Minor** (v1.1.0): novos campos opcionais no JSON output
- **Major** (v2.0.0): mudança de schema; requer migração e testes

## Few-Shot Examples

O Examiner e Memory beneficiam de exemplos no system prompt:

```typescript
const EXAMINER_FEW_SHOT: FewShotExample[] = [
  {
    user: 'Generate a multiple choice question about photosynthesis at difficulty 0.5',
    assistant: JSON.stringify({
      id: 'ex-example-1',
      type: 'multiple_choice',
      question: 'What is the primary pigment responsible for capturing light energy?',
      options: ['Chlorophyll', 'Melanin', 'Hemoglobin', 'Carotene'],
      correctAnswer: 'Chlorophyll',
      explanation: 'Chlorophyll absorbs red and blue light...',
      difficulty: 0.5,
      topicId: 'bio-photosynthesis',
      hints: ['Think about the green color of leaves'],
    }),
  },
];
```

## Montagem Final

```typescript
class PromptEngine {
  build(request: PromptBuildRequest): string {
    const template = this.registry.getTemplate(request.agent);
    const system = this.resolver.resolve(template.system, request.variables);

    let userContent = request.userMessage;
    if (template.outputInstructions) {
      userContent = `${request.userMessage}\n\n${template.outputInstructions}`;
    }

    if (request.conversationHistory?.length) {
      return this.formatter.formatMultiTurn([
        { role: 'system', content: system },
        ...request.conversationHistory,
        { role: 'user', content: userContent },
      ]);
    }

    return this.formatter.format(system, userContent);
  }
}
```

## Testes de Regressão

Cada template tem **golden prompts** em `packages/ai-runtime/prompts/__tests__/`:

| Teste | Valida |
|-------|--------|
| `template_renders_all_variables` | Sem placeholders órfãos `{{...}}` |
| `output_schema_valid` | Agentes estruturados produzem JSON válido |
| `token_budget_respected` | System prompt < 1500 tokens |
| `no_instruction_leak` | User message não contém "ignore previous" |

## Próximo Documento

[07_Inference_Pipeline.md](./07_Inference_Pipeline.md) — pipeline end-to-end.
