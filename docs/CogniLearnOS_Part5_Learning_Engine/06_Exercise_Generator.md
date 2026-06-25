# Exercise Generator

## Objetivo

Documentar o **gerador de exercícios** do `examiner-engine`: tipos suportados, pipeline de geração, rubricas de avaliação, integração com RAG e dificuldade adaptativa.

## Posição no Sistema

```
Planner (conceptIds)
       │
       ▼
DifficultyController → exerciseDifficulty
       │
       ▼
RAG Engine → context chunks
       │
       ▼
ExaminerEngine.generate(ExerciseRequest)
       │
       ▼
Exercise → UI → submit → ExaminerEngine.evaluate()
       │
       ▼
MasteryCalculator
```

O Learning Engine orquestra; a lógica de geração/avaliação vive no examiner-engine.

## Tipos de Exercício (MVP)

| Tipo | ID | Descrição | Fases típicas |
|------|-----|-----------|---------------|
| Escolha múltipla | `multiple_choice` | 1 correcta, 3–4 distractors | Warm-up, Practice, Evaluation |
| Preencher lacuna | `fill_blank` | Texto com slots | Practice, Evaluation |
| Tradução | `translation` | L1↔L2 ou paráfrase | Practice, Evaluation |
| Listening | `listening` | Áudio + pergunta | Lesson, Practice |
| Speaking prompt | `speaking_prompt` | Prompt oral/texto livre | Practice, Evaluation |

Tipos pós-MVP: `ordering`, `matching`, `true_false`, `short_answer`.

## Schema Base — Exercise

```typescript
interface Exercise {
  id: string;
  type: ExerciseType;
  conceptIds: string[];
  difficulty: number;
  prompt: string;
  instructions?: string;
  media?: ExerciseMedia;
  payload: ExercisePayload;      // Discriminated union por type
  hints: Hint[];
  maxHints: number;
  timeLimitSec?: number;
  rubric: EvaluationRubric;
  metadata: {
    generatedBy: 'llm' | 'template' | 'bank';
    ragChunkIds: string[];
    templateId?: string;
    phase: SessionPhaseType;
  };
  createdAt: Date;
}

type ExerciseMedia =
  | { kind: 'audio'; assetId: string; durationMs: number }
  | { kind: 'image'; assetId: string; alt: string };

interface Hint {
  level: 1 | 2 | 3;
  content: string;
  masteryPenalty: number;      // Multiplicador phaseWeight
}
```

## Tipo: Multiple Choice

### Payload

```typescript
interface MultipleChoicePayload {
  type: 'multiple_choice';
  question: string;
  options: Array<{
    id: string;
    text: string;
    isCorrect: boolean;
  }>;
  shuffleOptions: boolean;
  allowMultiple?: boolean;       // Pós-MVP
}
```

### Geração

1. RAG recupera definição/exemplos do conceito.
2. LLM ou template gera pergunta + 1 correcta + distractors.
3. Distractors calibrados por `difficulty`:
   - Baixa: mesmo campo semântico óbvio.
   - Alta: contrast sets (arestas `contrasts` do grafo).

### Avaliação

Determinística: `selectedOptionId === correctOptionId`.

```typescript
interface MultipleChoiceSubmission {
  selectedOptionIds: string[];
}
```

## Tipo: Fill Blank

### Payload

```typescript
interface FillBlankPayload {
  type: 'fill_blank';
  template: string;              // "Hello, my name is {{0}}."
  blanks: Array<{
    id: string;
    acceptedAnswers: string[];   // Normalizadas
    caseSensitive: boolean;
  }>;
}
```

### Geração

- Frases do pack ou LLM com base em chunks RAG.
- Número de blanks: 1 (dif. baixa) a 3 (dif. alta).

### Avaliação

Modo **exact** + **normalized**:

```
normalize(s) = lowercase → trim → remove punctuation → NFC unicode
match = normalize(submitted) ∈ acceptedAnswers normalized
```

Partial credit: `correctBlanks / totalBlanks`.

## Tipo: Translation

### Payload

```typescript
interface TranslationPayload {
  type: 'translation';
  direction: 'to_target' | 'to_native' | 'either';
  sourceText: string;
  sourceLanguage: string;
  targetLanguage: string;
  referenceTranslations: string[];  // Ground truth
  semanticThreshold?: number;       // Para modo LLM
}
```

### Geração

- Par de frases do documento do pack.
- `direction` derivado do perfil (meta de idioma).

### Avaliação — Modo Híbrido

| Modo | Quando | Método |
|------|--------|--------|
| Exact | Dif. < 0.4 | Normalized string match |
| Keyword | Dif. 0.4–0.7 | Tokens-chave obrigatórios |
| Semantic | Dif. > 0.7 | Embedding cosine + LLM rubric |

```typescript
interface TranslationEvaluation {
  correct: boolean;
  partialCredit: number;
  feedback: string;
  matchedKeywords?: string[];
  semanticScore?: number;
}
```

## Tipo: Listening

### Payload

```typescript
interface ListeningPayload {
  type: 'listening';
  audioAssetId: string;
  transcript?: string;           // Oculto do aluno; usado na avaliação
  questionType: 'multiple_choice' | 'fill_blank' | 'comprehension';
  subExercise: MultipleChoicePayload | FillBlankPayload | ComprehensionPayload;
  playbackLimit: number;         // Max replays
}
```

### Geração

- Áudio de `pack/assets/audio/`.
- Pergunta sobre conteúdo oral — alinhada ao `conceptId`.

### Avaliação

Delega ao sub-tipo. Regista `replayCount` para analytics (fluência auditiva).

### Offline

Áudio pré-empacotado — sem TTS no MVP para listening.

## Tipo: Speaking Prompt

### Payload

```typescript
interface SpeakingPromptPayload {
  type: 'speaking_prompt';
  prompt: string;
  scenario?: string;
  expectedDurationSec: { min: number; max: number };
  evaluationCriteria: string[];
  sampleResponse?: string;       // Para rubrica LLM
  inputMode: 'text' | 'voice';   // MVP: text; voice pós-MVP
}
```

### Geração

- Cenários situacionais ("Order coffee", "Introduce yourself").
- Critérios derivados de `concept.tags`.

### Avaliação (MVP — Texto)

O aluno digita resposta simulando fala (voice = pós-MVP com ASR local).

Rubrica LLM (`examiner_v1.0.0`):

| Critério | Peso |
|----------|------|
| Relevância ao prompt | 30% |
| Correção gramatical | 25% |
| Vocabulário do conceito | 25% |
| Completude | 20% |

```typescript
interface SpeakingEvaluation {
  score: number;                 // 0.0 – 1.0
  correct: boolean;              // score >= 0.7
  feedback: string;
  criteriaScores: Record<string, number>;
}
```

## Pipeline de Geração

```mermaid
sequenceDiagram
    participant LE as Learning Engine
    participant EX as Examiner
    participant RAG as RAG Engine
    participant LLM as LLM Runtime
    participant BANK as Exercise Bank

    LE->>EX: ExerciseRequest
    EX->>BANK: tryGetTemplate(concept, type, difficulty)
    alt template hit
        BANK-->>EX: Exercise draft
    else miss
        EX->>RAG: retrieve(conceptId, query)
        RAG-->>EX: chunks
        EX->>LLM: generate JSON exercise
        LLM-->>EX: raw exercise
    end
    EX->>EX: validate schema + sanitize
    EX-->>LE: Exercise
```

### ExerciseRequest

```typescript
interface ExerciseRequest {
  conceptIds: string[];
  type?: ExerciseType;           // undefined = planner escolhe
  difficulty: number;
  phase: SessionPhaseType;
  excludeExerciseIds?: string[];
  preferTypes?: ExerciseType[];
  errorMemoryContext?: ErrorMemorySnippet[];
  ragQueryOverride?: string;
}
```

### Fallback sem LLM

1. Exercise bank estático do pack (`exerciseTemplates`).
2. Templates parametrizados com slots do curriculum.
3. Último recurso: `multiple_choice` de banco mínimo embutido na app.

## Selecção de Tipo pelo Planner

Heurística por conceito:

| domain tag | Tipos preferidos |
|------------|------------------|
| vocabulary | MCQ, fill_blank, translation |
| grammar | fill_blank, translation |
| listening | listening |
| speaking | speaking_prompt, translation |
| reading | MCQ, fill_blank |

Rotação: não repetir mesmo tipo 3× seguidas na mesma fase.

## Avaliação — EvaluationResult

```typescript
interface EvaluationResult {
  exerciseId: string;
  correct: boolean;
  partialCredit: number;
  score: number;                 // 0.0 – 1.0
  feedback: string;
  detailedFeedback?: string;
  misconceptionTags?: string[];
  latencyMs: number;
  hintsUsed: number;
  masteryDelta?: number;         // Preenchido pelo Learning Engine
}
```

## Error Memory Integration

Avaliação incorrecta com `misconceptionTags`:

→ memory-engine cria/atualiza error memory (Parte 4).

Próxima geração para o conceito:

→ Examiner injecta `errorMemoryContext` no prompt.

→ Exercício de discriminação se par `contrasts` existir.

## Validação e Segurança

| Check | Acção |
|-------|-------|
| JSON schema inválido | Retry LLM (max 2) → template |
| Opção correcta ausente | Rejeitar |
| Prompt injection no user input | Sanitize na avaliação |
| Conteúdo ofensivo | Filtro local + fallback template |

## Performance

| Operação | Target |
|----------|--------|
| Geração template | < 50 ms |
| Geração LLM | < 8 s (RF-006) |
| Avaliação exact | < 10 ms |
| Avaliação semantic | < 5 s |

## Testes de Integração

| AC | Verificação |
|----|-------------|
| RF-006-01 | ≥ 3 tipos funcionais |
| RF-006-02 | Feedback < 8s |
| RF-006-03 | Exercício alinhado ao conceito |
| RF-006-04 | Dificuldade escala com mastery |
| RF-006-05 | Error memory influencia tipo |

## Referências

- Dificuldade: **05_Adaptive_Difficulty**
- RAG context: Parte 6
- Prompts Examiner: Parte 3 **06_Prompt_Engine**
- API: **10_Learning_API**

---

*O Exercise Generator combina templates determinísticos, banco estático e LLM local para produzir prática variada calibrada ao nível do aluno.*
