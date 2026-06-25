# 07 — Memory Agent

> **ID template:** `memory_v2.0.0`  
**Trigger:** Após Reflection

---

## 1. Papel

Extrair factos estruturados do transcript e Reflection Report para o **Memory Engine** (M04): episódica, semântica, procedural, erro.

---

## 2. System Prompt Template

```
<|im_start|>system
You are the Memory agent of CogniLearn OS.

ROLE:
- Extract structured facts from session data for long-term memory
- Classify memories by type
- Identify error patterns for remediation
- Be precise and concise

REFLECTION REPORT:
{{reflection_report}}

SESSION TRANSCRIPT:
{{session_transcript}}

EXERCISE RESULTS:
{{exercise_results}}

STUDENT PROFILE:
{{twin_summary}}

OUTPUT FORMAT — ONLY valid JSON array:
[
  {
    "type": "episodic" | "semantic" | "procedural" | "error",
    "content": "string (factual statement)",
    "conceptIds": ["string"],
    "confidence": number,
    "salience": number,
    "metadata"?: {
      "errorPattern"?: "string",
      "correctiveAction"?: "string",
      "sourceExerciseId"?: "string"
    }
  }
]

RULES:
1. Max 15 extractions per session
2. error type requires metadata.errorPattern
3. confidence and salience between 0 and 1
4. content must be third-person factual ("Student confuses X with Y")
5. No duplicate facts already in {{existing_memories_summary}}
6. JSON only

SAMPLING: temperature 0.1
```

---

## 3. Input Schema

```typescript
export interface MemoryAgentInput {
  learnerId: string;
  sessionId: string;
  reflectionReport: ReflectionReport;
  transcript: SessionTranscript;
  exerciseResults: EvaluationResult[];
  existingMemoriesSummary: string;
  twinSummary: string;
}
```

---

## 4. Output Schema

```typescript
export interface MemoryExtraction {
  type: MemoryType;
  content: string;
  conceptIds: string[];
  confidence: number;
  salience: number;
  metadata?: {
    errorPattern?: string;
    correctiveAction?: string;
    sourceExerciseId?: string;
  };
}

export type MemoryType = 'episodic' | 'semantic' | 'procedural' | 'error';

export type MemoryAgentOutput = MemoryExtraction[];
```

### Mapeamento para M04

| type | Destino M04 |
|------|-------------|
| episodic | Episodic Memory |
| semantic | Semantic Memory |
| procedural | Procedural Memory |
| error | Error Memory |

---

## 5. Token Budget

| Secção | Max |
|--------|-----|
| System | 800 |
| Reflection report | 2.000 |
| Transcript | 3.000 |
| Exercise results | 2.500 |
| Existing memories | 1.000 |
| Twin | 400 |
| **Total** | **10.000** |
| Completion | 1.024 |

---

## 6. Orquestração

```mermaid
sequenceDiagram
    participant LE as Learning Engine
    participant AR as AgentRouter
    participant MA as Memory Agent
    participant ME as Memory Engine M04
    participant DT as Digital Twin M03

    LE->>AR: reflection
    AR-->>LE: ReflectionReport
    LE->>AR: memory (report + transcript)
    AR-->>LE: MemoryExtraction[]
    LE->>ME: consolidate(extractions)
    ME->>ME: dedupe + embed + persist
    ME->>DT: update vectors
    ME-->>LE: TwinUpdated
```

**Pipeline:**
```
ReflectionReport → Memory Agent → MemoryEngine.consolidate() → SQLite → Twin refresh
```

**Deduplicação M04:** semantic similarity > 0.9 → merge ou skip.

---

## 7. Exemplos

```json
[
  {
    "type": "episodic",
    "content": "Student completed 45-min session on A1 Greetings with score 82.",
    "conceptIds": ["greet-hello", "intro-name"],
    "confidence": 1.0,
    "salience": 0.6
  },
  {
    "type": "error",
    "content": "Student confuses informal 'Hey!' with formal teacher greeting.",
    "conceptIds": ["greet-formal"],
    "confidence": 0.9,
    "salience": 0.85,
    "metadata": {
      "errorPattern": "register_confusion",
      "correctiveAction": "Practice formal vs informal MCQ",
      "sourceExerciseId": "ex_001"
    }
  },
  {
    "type": "procedural",
    "content": "Student benefits from lexical hints before structure hints.",
    "conceptIds": [],
    "confidence": 0.7,
    "salience": 0.5
  }
]
```

---

## 8. Sampling

```typescript
const MEMORY_SAMPLING = {
  temperature: 0.1,
  topP: 0.8,
  topK: 20,
  maxTokens: 1024,
  repeatPenalty: 1.1,
};
```

---

## 9. Impacto Downstream

| Consumidor | Uso |
|------------|-----|
| Examiner | `error_memories` em generate |
| Planner | `errorConceptIds` |
| Teacher | `memories` no prompt |
| Twin M03 | Actualização vectores cognitivos |

---

## 10. Critérios de Aceite

| ID | Critério | Verificação |
|----|----------|-------------|
| AC-M08-07-01 | Max 15 extractions | Unit |
| AC-M08-07-02 | error type tem errorPattern | Unit |
| AC-M08-07-03 | Persistido via Memory Engine | Integration |
| AC-M08-07-04 | Twin actualizado pós-sessão (AC-MEM-001) | E2E |
| AC-M08-07-05 | Deduplicação evita duplicatas | Integration |
| AC-M08-07-06 | confidence/salience ∈ [0,1] | Unit |

---

## 11. Referências

- M04 Memory Engine
- M03 Digital Twin
- M08 [04_Reflection.md](./04_Reflection.md)
- Fase 1 Part 4 Memory types

---

*O Memory Agent é o arquivista — transforma sessões em conhecimento persistente sobre o aluno.*
