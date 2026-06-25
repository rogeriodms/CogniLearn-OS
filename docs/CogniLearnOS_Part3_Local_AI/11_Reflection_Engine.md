# Reflection Engine

## Objetivo

Especificação completa do **Reflection Engine** do CogniLearn OS: componente pós-sessão que analisa a aprendizagem, gera insights estruturados e alimenta o Memory Engine e o Digital Twin.

## Posição na Arquitetura

```
Sessão concluída
       │
       ▼
┌──────────────────┐
│ Reflection Engine │  ← agente Reflection (Qwen3 4B)
└────────┬─────────┘
         │
    ┌────┴────┬────────────┬─────────────┐
    ▼         ▼            ▼             ▼
 Memory    Digital Twin  Planner      Analytics
 Agent     (update)      (next plan)  (insights)
```

O Reflection Engine **não é um módulo separado do runtime** — é o agente `reflection` com orquestração, schema de output e pipeline de pós-processamento dedicados.

## Trigger

| Evento | Condição | Prioridade |
|--------|----------|------------|
| `session.completed` | Sessão com ≥1 fase executada | Alta |
| `session.aborted` | Sessão > 5 min antes de abort | Normal |
| `manual.reflect` | Pedido explícito do utilizador | Normal |
| `weekly.review` | Batch domingo 22:00 | Baixa |

Não executar se:
- Sessão < 2 minutos (dados insuficientes)
- Inferência já em curso (enfileirar)
- Modo degradado L3 (usar fallback determinístico)

## Inputs

### 1. Session Transcript

Registo completo da sessão:

```typescript
interface SessionTranscript {
  sessionId: string;
  learnerId: string;
  startedAt: Date;
  endedAt: Date;
  phases: PhaseTranscript[];
}

interface PhaseTranscript {
  type: 'warmup' | 'lesson' | 'practice' | 'evaluation';
  startedAt: Date;
  endedAt: Date;
  turns: ConversationTurn[];
  exercises?: ExerciseAttempt[];
}

interface ConversationTurn {
  role: 'user' | 'assistant';
  agent: AgentType;
  content: string;
  timestamp: Date;
}

interface ExerciseAttempt {
  exerciseId: string;
  topicId: string;
  type: string;
  question: string;
  userAnswer: string;
  correctAnswer: string;
  score: number;        // 0.0–1.0
  timeSpentSec: number;
  hintsUsed: number;
}
```

### 2. Exercise Results (agregado)

```typescript
interface SessionResults {
  totalExercises: number;
  correctCount: number;
  averageScore: number;
  topicBreakdown: Record<string, { attempts: number; avgScore: number }>;
  totalTimeMin: number;
  plannedTimeMin: number;
}
```

### 3. Digital Twin Snapshot

Resumo do estado pré-sessão (para calcular delta).

### 4. Perguntas de Reflexão (opcional)

Se a UI apresentou perguntas ao aluno no fim da sessão, incluir respostas.

## Perguntas de Análise Pós-Sessão

O Reflection Engine responde internamente (via LLM) a este conjunto de **perguntas de análise**. As respostas alimentam o `ReflectionReport`.

### Bloco A — Desempenho

| ID | Pergunta de análise |
|----|---------------------|
| A1 | Quais tópicos o aluno dominou nesta sessão (score ≥ 0.8)? |
| A2 | Quais tópicos apresentaram dificuldade consistente (score < 0.5 em ≥2 tentativas)? |
| A3 | Houve melhoria visível comparando com o início vs fim da sessão? |
| A4 | O tempo gasto por exercício indica hesitação ou fluência? |
| A5 | Qual foi a taxa de acerto global e como se compara à média histórica do aluno? |

### Bloco B — Compreensão e Erros

| ID | Pergunta de análise |
|----|---------------------|
| B1 | Quais misconceptions específicas emergiram nas respostas erradas? |
| B2 | Os erros são conceituais ou por descuido/pressa? |
| B3 | O aluno pediu ajuda (hints) excessivamente em algum tópico? |
| B4 | As explicações do Teacher foram seguidas por melhoria nas respostas? |
| B5 | Existem padrões de erro recorrentes das sessões anteriores? |

### Bloco C — Engajamento

| ID | Pergunta de análise |
|----|---------------------|
| C1 | O aluno completou todas as fases planeadas? |
| C2 | A duração real vs planeada indica engajamento ou abandono? |
| C3 | O tom das mensagens do aluno sugere frustração, curiosidade ou neutralidade? |
| C4 | Houve momentos de breakthrough (pergunta insight seguida de acertos)? |
| C5 | Score de engajamento 0.0–1.0 justificado |

### Bloco D — Próximos Passos

| ID | Pergunta de análise |
|----|---------------------|
| D1 | Que tópicos devem entrar na fila de revisão espaçada (SM-2)? |
| D2 | A dificuldade da próxima sessão deve subir, manter ou descer? |
| D3 | Que estilo de ensino funcionou melhor (socrático, direto, exemplos)? |
| D4 | Existe objetivo do aluno que esta sessão aproximou ou afastou? |
| D5 | Ações concretas recomendadas para o Planner |

### Perguntas ao Aluno (UI pós-sessão)

Apresentadas na UI; respostas opcionais incluídas no input:

| ID | Pergunta ao aluno |
|----|-------------------|
| U1 | O que foi mais difícil nesta sessão? |
| U2 | O que aprendeste de novo hoje? |
| U3 | Como te sentiste durante o estudo? (1–5) |
| U4 | Há algo que gostarias de rever na próxima sessão? |

```typescript
interface StudentReflectionAnswers {
  hardestPart?: string;
  newLearning?: string;
  feelingScore?: 1 | 2 | 3 | 4 | 5;
  reviewRequest?: string;
}
```

## Output: ReflectionReport

Schema completo do output estruturado:

```typescript
interface ReflectionReport {
  sessionId: string;
  learnerId: string;
  generatedAt: Date;

  // Bloco A
  overallAssessment: string;
  masteryDelta: Record<string, number>;  // topicId → delta -1.0 a +1.0
  topicPerformance: TopicPerformance[];

  // Bloco B
  strengths: string[];
  weaknesses: string[];
  misconceptions: Misconception[];

  // Bloco C
  engagementScore: number;               // 0.0–1.0
  engagementFactors: EngagementFactor[];
  completedAllPhases: boolean;

  // Bloco D
  recommendedActions: string[];
  reviewItems: ReviewItem[];
  suggestedDifficultyDelta: number;      // -0.2 a +0.2
  effectiveTeachingStyle: 'socratic' | 'direct' | 'interactive' | 'mixed';

  // Perguntas
  reflectionQuestions: ReflectionQA[];
  analysisAnswers: AnalysisAnswer[];     // respostas internas A1–D5

  // Metadados
  confidence: number;                    // 0.0–1.0 confiança do relatório
  processingDurationMs: number;
}

interface TopicPerformance {
  topicId: string;
  topicName: string;
  preMastery: number;
  postMastery: number;
  attempts: number;
  avgScore: number;
}

interface Misconception {
  topicId: string;
  description: string;
  evidence: string;          // citação do erro do aluno
  severity: 'low' | 'medium' | 'high';
  isRecurring: boolean;
}

interface EngagementFactor {
  factor: string;
  impact: 'positive' | 'negative' | 'neutral';
  weight: number;
}

interface ReviewItem {
  topicId: string;
  priority: 'high' | 'medium' | 'low';
  reason: string;
  suggestedIntervalDays: number;  // input para SM-2
}

interface ReflectionQA {
  questionId: string;
  question: string;
  studentAnswer?: string;
  analysisNote?: string;
}

interface AnalysisAnswer {
  questionId: string;          // A1–D5
  answer: string;
}
```

## Pipeline do Reflection Engine

```mermaid
flowchart TD
    A[session.completed event] --> B{Validar inputs}
    B -->|inválido| C[Fallback determinístico]
    B -->|OK| D[Montar contexto Reflection]
    D --> E[Context Manager - budget 14K]
    E --> F[Prompt Engine - reflection_v1]
    F --> G[llama.cpp inferência]
    G --> H{JSON válido?}
    H -->|Não| I[Repair retry max 2]
    I --> G
    H -->|Sim| J[Validar ReflectionReport schema]
    J --> K[Calcular masteryDelta determinístico]
    K --> L[Merge LLM + determinístico]
    L --> M[Emitir para Memory Agent]
    M --> N[Atualizar Digital Twin]
    N --> O[Notificar Planner]
    O --> P[Buffer Analytics]
    C --> N
```

## Orquestrador

```typescript
class ReflectionEngine {
  constructor(
    private agentRouter: AgentRouter,
    private twinService: DigitalTwinService,
    private memoryOrchestrator: MemoryOrchestrator,
    private eventBus: EventBus,
  ) {}

  async analyze(session: CompletedSession): Promise<ReflectionReport> {
    const transcript = await this.loadTranscript(session.id);
    const results = this.aggregateResults(transcript);
    const twinBefore = await this.twinService.getSnapshot(session.learnerId);
    const studentAnswers = session.studentReflection;

    try {
      const response = await this.agentRouter.invoke({
        agent: 'reflection',
        learnerId: session.learnerId,
        sessionId: session.id,
        context: {
          digitalTwin: twinBefore,
          sessionData: { transcript, results, studentAnswers },
        },
      });

      const report = this.enrichReport(
        response.structured as ReflectionReport,
        results,
        twinBefore,
      );

      await this.dispatchOutputs(report);
      return report;
    } catch (error) {
      const fallback = this.buildDeterministicReport(session, results, twinBefore);
      await this.dispatchOutputs(fallback);
      return fallback;
    }
  }

  private async dispatchOutputs(report: ReflectionReport): Promise<void> {
    // 1. Memory Agent
    await this.memoryOrchestrator.extractFromReflection(report);

    // 2. Digital Twin
    await this.twinService.applyReflection(report);

    // 3. Planner hint
    this.eventBus.emit('reflection.complete', {
      sessionId: report.sessionId,
      reviewItems: report.reviewItems,
      difficultyDelta: report.suggestedDifficultyDelta,
    });

    // 4. Analytics
    this.eventBus.emit('analytics.insight', {
      source: 'reflection',
      report: this.sanitizeForAnalytics(report),
    });
  }
}
```

## Outputs para Memory Engine

O Reflection Engine não escreve memórias diretamente — delega ao **Memory Agent**:

### Mapeamento Report → Memory Types

| Campo do Report | Tipo de Memória | Exemplo |
|-----------------|-----------------|---------|
| `misconceptions` | `error` | "Confunde mitose com meiose" |
| `strengths` + topic | `semantic` | "Domina equações lineares" |
| `overallAssessment` | `episodic` | "Sessão de álgebra com 80% acertos" |
| `effectiveTeachingStyle` | `procedural` | "Responde melhor a método socrático" |
| `reviewItems` | metadata → SM-2 queue | Não é memória; vai para `reviews` table |

```typescript
interface ReflectionToMemoryMapping {
  misconceptions: { target: 'error'; priority: 'high' };
  strengths: { target: 'semantic'; minImportance: 0.6 };
  weaknesses: { target: 'semantic'; minImportance: 0.5 };
  overallAssessment: { target: 'episodic'; minImportance: 0.4 };
  effectiveTeachingStyle: { target: 'procedural'; minImportance: 0.5 };
  engagementFactors: { target: 'episodic'; minImportance: 0.3 };
}
```

### Fluxo Memory Agent pós-Reflection

```mermaid
sequenceDiagram
    participant RE as Reflection Engine
    participant AR as Agent Router
    participant MA as Memory Agent
    participant ME as Memory Engine
    participant DB as SQLite

    RE->>AR: invoke(memory, reflectionReport)
    AR->>MA: MemoryExtraction[]
    MA->>ME: validate + deduplicate
    ME->>ME: consolidate
    ME->>DB: persist memories
    ME->>ME: update embeddings
    ME-->>RE: MemoryWriteResult
```

## Atualização do Digital Twin

Campos atualizados a partir do ReflectionReport:

```typescript
interface TwinReflectionUpdate {
  mastery: Record<string, number>;       // apply masteryDelta
  confidence: Record<string, number>;     // +/- based on performance
  motivation: number;                     // weighted with engagementScore
  learningSpeed: number;                  // session pace vs planned
  preferences: {
    teachingStyle?: string;               // effectiveTeachingStyle
  };
  lastReflection: {
    sessionId: string;
    date: Date;
    engagementScore: number;
  };
}
```

## Cálculo Determinístico de masteryDelta

O LLM propõe delta; o sistema valida e recalcula:

```typescript
function computeMasteryDelta(
  results: SessionResults,
  twinBefore: DigitalTwinSnapshot,
): Record<string, number> {
  const delta: Record<string, number> = {};

  for (const [topicId, stats] of Object.entries(results.topicBreakdown)) {
    const expectedGain = (stats.avgScore - 0.5) * 0.1;  // max ±0.05 per session
    const current = twinBefore.mastery[topicId] ?? 0;
    const clamped = Math.max(-0.15, Math.min(0.15, expectedGain));
    delta[topicId] = clamped;
  }

  return delta;
}
```

LLM delta é usado apenas se `|llmDelta - deterministicDelta| < 0.1`; caso contrário, prevalece o determinístico.

## Configuração

```typescript
const REFLECTION_CONFIG = {
  minSessionDurationMin: 2,
  maxTranscriptTokens: 10000,
  analysisQuestionsEnabled: true,
  studentQuestionsEnabled: true,
  deterministicFallback: true,
  masteryDeltaClamp: 0.15,
  llmDeltaTolerance: 0.1,
};
```

## Métricas

| Métrica | Alvo |
|---------|------|
| `reflection_latency_p95` | < 15s |
| `reflection_json_valid_rate` | > 95% |
| `reflection_fallback_rate` | < 5% |
| `memory_extractions_per_session` | 3–8 |
| `misconception_detection_rate` | validar com golden sessions |

## Testes

| Caso | Input | Expected |
|------|-------|----------|
| `happy_path_algebra` | Sessão 45min, 5 exercícios | Report completo; ≥1 reviewItem |
| `short_session_skip` | 1 min | Não executa; log skip |
| `misconception_detected` | 3 erros mesmo conceito | misconceptions.length ≥ 1 |
| `student_answers_included` | U1–U4 preenchidas | reflectionQuestions com answers |
| `fallback_on_llm_fail` | Mock LLM error | Deterministic report; twin updated |
| `mastery_delta_clamped` | LLM propõe delta 0.5 | Clamped to 0.15 |

## Integração com Parte 4

Ver documentos:
- [02_Episodic_Memory.md](../CogniLearnOS_Part4_Memory_Engine/02_Episodic_Memory.md)
- [05_Error_Memory.md](../CogniLearnOS_Part4_Memory_Engine/05_Error_Memory.md)
- [07_Memory_Consolidation.md](../CogniLearnOS_Part4_Memory_Engine/07_Memory_Consolidation.md)
- [08_Review_Strategy.md](../CogniLearnOS_Part4_Memory_Engine/08_Review_Strategy.md)

## Integração com Parte 5

O Learning Engine emite `session.completed` e aguarda `reflection.complete` antes de sugerir próxima sessão:

```typescript
// Learning Engine
async onSessionEnd(sessionId: string) {
  const report = await reflectionEngine.analyze(session);
  const nextPlan = await plannerAgent.plan({
    reflection: report,
    reviewQueue: await reviewService.getDue(session.learnerId),
  });
  return { report, nextPlan };
}
```

## Conclusão

O Reflection Engine é o elo entre **experiência de estudo** e **memória de longo prazo**. Ao responder sistematicamente às perguntas de análise A1–D5 e opcionalmente U1–U4, produz um `ReflectionReport` estruturado que alimenta memórias tipadas, atualiza o Digital Twin e orienta o Planner — tudo offline, via Qwen3 4B.
