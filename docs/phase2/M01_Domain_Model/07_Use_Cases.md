# M01 — Casos de Uso

> **Documento:** 07_Use_Cases.md · **Módulo:** M01 Domain Model  
> **Versão:** 1.0.0 · **Dependências:** [03_Aggregates](./03_Aggregates.md), [05_Bounded_Contexts](./05_Bounded_Contexts.md)

---

## 1. Objetivo e Escopo

Este documento especifica **35 casos de uso** de aplicação do CogniLearn OS:

- Actores primários e secundários
- Pré-condições e pós-condições
- Fluxo principal e alternativas
- Comandos/queries e eventos emitidos
- Critérios de aceite `AC-M01-07-xx`

**Notação:** UC-M01-XX — identificador estável para testes E2E e M11.

---

## 2. Actores

| Actor | Descrição | Interface |
|-------|-----------|-----------|
| **Aprendiz (Learner)** | Utilizador humano | apps/mobile UI |
| **Sistema (System)** | Orquestração automática | core/* handlers |
| **Autor de Pack** | Importa conteúdo | CLI / desktop futuro |
| **AI Tutor** | teacher-engine | interno |
| **AI Examiner** | examiner-engine | interno |
| **Planner** | planner-engine | interno |

---

## 3. Mapa de Casos de Uso

```mermaid
flowchart TB
    L[Aprendiz]

    subgraph session [Sessão]
        UC01[UC-01 Iniciar Sessão]
        UC02[UC-02 Submeter Tentativa]
        UC03[UC-03 Pausar/Retomar]
        UC04[UC-04 Concluir Sessão]
        UC05[UC-05 Abortar Sessão]
    end

    subgraph plan [Planeamento]
        UC10[UC-10 Gerar Plano]
        UC11[UC-11 Actualizar Meta]
    end

    subgraph memory [Memória]
        UC20[UC-20 Actualizar Mastery]
        UC21[UC-21 Consolidar Memória]
    end

    subgraph content [Conteúdo]
        UC30[UC-30 Importar Pack]
        UC31[UC-31 Indexar Corpus]
    end

    subgraph ai [IA]
        UC40[UC-40 Explicar Conceito]
        UC41[UC-41 Recuperar Contexto RAG]
        UC42[UC-42 Inferência LLM]
    end

    L --> UC01
    L --> UC02
    UC01 --> UC10
    UC02 --> UC20
```

---

## 4. Sessão de Aprendizagem

### UC-M01-01 — Iniciar Sessão de Aprendizagem

| Campo | Valor |
|-------|-------|
| **Actor primário** | Aprendiz |
| **Actores secundários** | Planner, Digital Twin, Sistema |
| **Comando** | `StartSessionCommand` |

**Pré-condições:**
- P1: Aprendiz autenticado/local identificado (`LearnerId`)
- P2: Knowledge Pack instalado e `status = indexed`
- P3: Não existe sessão `active` para o aprendiz (ou política permite substituir)

**Fluxo principal:**
1. Aprendiz selecciona pack e `timeBudgetMin`
2. Sistema carrega twin summary e mastery snapshot
3. Planner gera `StudyPlan` / `ActivityPlanDto`
4. Sistema cria `LearningSession` em estado `idle`
5. Sistema transiciona para `active`, fase `warmup`
6. Sistema emite `SessionStarted`
7. UI apresenta primeira actividade

**Pós-condições:**
- Q1: Sessão `active` persistida
- Q2: Evento `SessionStarted` no bus e analytics
- Q3: `startedAt` definido

**Alternativas:**
- **3a:** Planner falha → sessão com plano mínimo default (curriculum linear)
- **5a:** Pack inválido → erro `PACK_NOT_READY`

**Eventos:** `SessionStarted`, `StudyPlanGenerated` (se novo plano)

**AC:** AC-M01-07-01

---

### UC-M01-02 — Submeter Tentativa

| Campo | Valor |
|-------|-------|
| **Actor** | Aprendiz |
| **Comando** | `SubmitAttemptCommand` |

**Pré-condições:**
- P1: Sessão `active`
- P2: Actividade `in_progress`
- P3: Resposta não vazia (excepto `skipped`)

**Fluxo principal:**
1. Aprendiz submete resposta
2. Examiner avalia via ACL (`rule` ou `fuzzy`)
3. Agregado regista `Attempt` (append-only)
4. Sistema emite `AttemptRecorded`
5. Memory handler actualiza mastery
6. Sistema emite `MasteryUpdated`
7. Twin projector actualiza perfil
8. UI mostra feedback

**Pós-condições:**
- Q1: Attempt persistido, imutável
- Q2: Mastery actualizado para `conceptId`
- Q3: Analytics fact append

**Alternativas:**
- **2a:** Modo LLM-assisted → `ExaminerAcl` + `LlmAcl`
- **4a:** Handler idempotente ignora `attemptId` duplicado

**AC:** AC-M01-07-02

---

### UC-M01-03 — Pausar Sessão

**Pré-condições:** Sessão `active`  
**Fluxo:** `pause()` → `SessionPaused` → UI estado pausado  
**Pós-condições:** `pausedAt` definido, relógio activo parado  
**AC:** AC-M01-07-03

---

### UC-M01-04 — Retomar Sessão

**Pré-condições:** Sessão `paused`  
**Fluxo:** `resume()` → `SessionResumed`  
**Pós-condições:** Sessão `active`, duração activa continua  
**AC:** AC-M01-07-04

---

### UC-M01-05 — Concluir Sessão

| Campo | Valor |
|-------|-------|
| **Actor** | Aprendiz / Sistema (auto ao fim das fases) |

**Pré-condições:**
- P1: Sessão `active` ou `paused`
- P2: Fase `reflection` completa ou skipped
- P3: Mínimo 1 attempt registado

**Fluxo principal:**
1. Sistema executa fase `memory_update`
2. `complete()` no agregado
3. `SessionCompleted` emitido
4. Memory cria episódio consolidável
5. Analytics regista métricas de sessão
6. UI mostra resumo

**Pós-condições:**
- Q1: Estado terminal `completed`
- Q2: `sessionScore` calculado
- Q3: Episódio pendente de consolidação

**AC:** AC-M01-07-05

---

### UC-M01-06 — Abortar Sessão

**Pré-condições:** Sessão `active` ou `paused`  
**Fluxo:** Aprendiz confirma saída → `abort(reason)` → `SessionAborted`  
**Pós-condições:** Tentativas mantidas; mastery das tentativas já aplicado  
**AC:** AC-M01-07-06

---

### UC-M01-07 — Avançar Fase da Sessão

**Actor:** Sistema (`SessionOrchestrator`)  
**Pré-condições:** Quota da fase actual cumprida ou timeout  
**Fluxo:** `advancePhase` → `SessionPhaseChanged` → carregar actividades da nova fase  
**AC:** AC-M01-07-07

---

### UC-M01-08 — Solicitar Dica

**Pré-condições:** Actividade permite hints; `hintsUsed < maxHints`  
**Fluxo:** `useHint()` → decrementa disponibilidade → UI revela dica  
**Pós-condições:** `hintsUsed++`; penalty opcional no score  
**AC:** AC-M01-07-08

---

## 5. Planeamento

### UC-M01-10 — Gerar Plano de Estudo

| Campo | Valor |
|-------|-------|
| **Actor** | Sistema (trigger: início sessão ou refresh) |
| **Serviços** | `SpacedScheduler`, `DifficultyCalibrator` |

**Pré-condições:**
- P1: Mastery snapshot disponível
- P2: Twin summary disponível (pode estar stale ≤5s)

**Fluxo principal:**
1. Carregar review queue (conceitos due)
2. Identificar fraquezas via twin
3. Alinhar com metas activas
4. Construir `ActivitySlot[]` respeitando `timeBudgetMin`
5. Criar `StudyPlan`, status `active`
6. Superseder plano anterior se existir
7. Emitir `StudyPlanGenerated`

**Pós-condições:**
- Q1: Um plano `active` por (learner, pack)
- Q2: AR-SP-01..04 satisfeitas

**AC:** AC-M01-07-10

---

### UC-M01-11 — Definir Meta de Aprendizagem

**Actor:** Aprendiz  
**Fluxo:** Criar `LearningGoal` com `targetConceptIds`, `targetMastery`, `deadline`  
**Pós-condições:** Meta `active` no twin e planner  
**AC:** AC-M01-07-11

---

### UC-M01-12 — Actualizar Progresso de Meta

**Actor:** Sistema (após `MasteryUpdated`)  
**Fluxo:** Recalcular `progress` → `GoalProgressUpdated` se delta significativo  
**AC:** AC-M01-07-12

---

### UC-M01-13 — Refresh de Plano Mid-Session

**Pré-condições:** Sessão `active`; desvio de performance > threshold  
**Fluxo:** Planner gera slots adicionais para fase `practice`  
**AC:** AC-M01-07-13

---

## 6. Memória e Mastery

### UC-M01-20 — Actualizar Mastery por Tentativa

**Actor:** Sistema (handler `AttemptRecorded`)  
**Fluxo:**
1. Idempotência por `attemptId`
2. `MasteryRecord.applyDelta` com `AttemptOutcome.toMasteryDelta(phaseWeight)`
3. Actualizar `nextReviewAt` via SM-2
4. Emitir `MasteryUpdated`

**Pós-condições:** AR-LM-01, AR-LM-05  
**AC:** AC-M01-07-20

---

### UC-M01-21 — Consolidar Memória

**Actor:** Sistema (pós-`SessionCompleted` ou job periódico)  
**Fluxo:** `ConsolidationService.consolidate()` → episódios → factos semânticos → `MemoryConsolidated`  
**Pós-condições:** Episódios < 30 dias preservados (AR-LM-02)  
**AC:** AC-M01-07-21

---

### UC-M01-22 — Aplicar Decaimento de Mastery

**Actor:** Sistema (job diário offline)  
**Fluxo:** `ForgettingCurveCalculator` → `MasteryDecayed` por conceito due  
**AC:** AC-M01-07-22

---

### UC-M01-23 — Detectar Padrão Procedimental

**Actor:** Sistema  
**Fluxo:** Análise de attempts → `ProceduralPatternDetected`  
**AC:** AC-M01-07-23

---

### UC-M01-24 — Consultar Fila de Revisão

**Actor:** Aprendiz / Planner  
**Query:** `getReviewQueue(learnerId, packId)`  
**AC:** AC-M01-07-24

---

## 7. Digital Twin

### UC-M01-30 — Projectar Perfil do Aprendiz

**Actor:** Sistema (`TwinProjector`)  
**Trigger:** `MasteryUpdated`, `SessionCompleted`, `MemoryConsolidated`  
**Fluxo:** Carregar projeção → aplicar evento → `version++` → persistir  
**Pós-condições:** AR-DT-02  
**AC:** AC-M01-07-30

---

### UC-M01-31 — Consultar Mapa de Fraquezas

**Actor:** Aprendiz, Planner  
**Query:** `getWeaknessMap(learnerId, packId)`  
**AC:** AC-M01-07-31

---

### UC-M01-32 — Rebuild Completo do Twin

**Actor:** Sistema / Dev (recovery)  
**Fluxo:** Replay eventos analytics → reconstruir `LearnerProfile`  
**Pós-condições:** AR-DT-03 idempotente  
**AC:** AC-M01-07-32

---

## 8. Knowledge Packs e RAG

### UC-M01-40 — Importar Knowledge Pack

| Campo | Valor |
|-------|-------|
| **Actor** | Autor de Pack / Sistema |
| **Comando** | `ImportPackCommand` |

**Pré-condições:**
- P1: Ficheiros manifest + documentos + embeddings presentes
- P2: Espaço em disco suficiente

**Fluxo principal:**
1. Validar `PackManifest` (semver, hashes)
2. Validar grafo acíclico (AR-KP-04)
3. Transacção SQLite: insert pack, docs, concepts
4. `PackImported` emitido
5. RAG handler inicia indexação

**Pós-condições:**
- Q1: Pack `ready` ou `indexed`
- Q2: Rollback total em falha (AR-KP-03)

**AC:** AC-M01-07-40

---

### UC-M01-41 — Indexar Corpus RAG

**Actor:** Sistema (handler `PackImported`)  
**Fluxo:** Chunk load → BM25 + vector index → `CorpusIndexed`  
**AC:** AC-M01-07-41

---

### UC-M01-42 — Recuperar Contexto RAG

**Actor:** AI Tutor  
**Fluxo:** `retrieve(query)` → hybrid search → `ChunkRanker` → `RetrievalPerformed`  
**AC:** AC-M01-07-42

---

### UC-M01-43 — Depreciar Pack

**Actor:** Autor / Sistema  
**Fluxo:** `PackDeprecated` → corpus `stale`  
**AC:** AC-M01-07-43

---

## 9. Tutoria e Avaliação

### UC-M01-50 — Explicar Conceito (Tutoria)

| Campo | Valor |
|-------|-------|
| **Actor** | Aprendiz (via sessão lesson) |
| **Port** | `ITeacherPort` |

**Fluxo principal:**
1. Learning monta `ExplainRequestDto`
2. TeacherAcl traduz para `TeacherExplainRequest`
3. RAG recupera contexto (UC-42)
4. `ScaffoldingLevel` derivado de mastery
5. LlmAcl gera explicação
6. Resposta com `Citation[]` à UI

**Pós-condições:** `InferenceCompleted` em analytics  
**AC:** AC-M01-07-50

---

### UC-M01-51 — Avaliar Resposta (Formative)

**Actor:** AI Examiner  
**Fluxo:** `quickEvaluate` → rule/fuzzy → `EvaluationResult`  
**AC:** AC-M01-07-51

---

### UC-M01-52 — Avaliação Sumativa

**Pré-condições:** Fase `evaluation`  
**Fluxo:** Criar `Assessment` summative → N questions → evaluate → `AssessmentEvaluated`  
**Pós-condições:** AR-AS-01; sem re-tentativa  
**AC:** AC-M01-07-52

---

## 10. Reflexão

### UC-M01-60 — Submeter Entrada de Reflexão

**Actor:** Aprendiz  
**Fluxo:** Prompt → resposta → `ReflectionEntryAdded` → port memory (opcional)  
**AC:** AC-M01-07-60

---

### UC-M01-61 — Omitir Reflexão

**Fluxo:** Skip fase → directo `memory_update`  
**AC:** AC-M01-07-61

---

## 11. Analytics

### UC-M01-70 — Registar Evento Analítico

**Actor:** Sistema (handler global)  
**Fluxo:** Qualquer `DomainEventEnvelope` → `AnalyticsStream.append`  
**Pós-condições:** AR-AN-01, AR-AN-02  
**AC:** AC-M01-07-70

---

### UC-M01-71 — Gerar Relatório de Progresso

**Actor:** Aprendiz  
**Query:** `exportReport(learnerId, dateRange)`  
**AC:** AC-M01-07-71

---

## 12. AI Runtime

### UC-M01-80 — Executar Inferência LLM

**Actor:** Teacher / Examiner  
**Fluxo:** `LlmRequest` → llama.cpp → `InferenceCompleted`  
**Alternativa:** **80a** timeout → `InferenceFailed`  
**AC:** AC-M01-07-80

---

### UC-M01-81 — Warmup do Modelo

**Actor:** Sistema (startup app)  
**Fluxo:** `warmup()` carrega GGUF em memória  
**AC:** AC-M01-07-81

---

## 13. SDK e Apps

### UC-M01-90 — Binding React Native — Iniciar Sessão

**Actor:** App mobile via `sdk/react-native`  
**Fluxo:** `CogniLearnSDK.learning.startSession()` → `ILearningEnginePort`  
**AC:** AC-M01-07-90

---

### UC-M01-91 — Consultar Twin na UI

**Fluxo:** `CogniLearnSDK.twin.getProfile()` → dashboard  
**AC:** AC-M01-07-91

---

## 14. Diagrama de Sequência — Fluxo Completo MVP

```mermaid
sequenceDiagram
    actor A as Aprendiz
    participant UI as apps/mobile
    participant LE as learning-engine
    participant PL as planner
    participant EX as examiner
    participant MEM as memory-engine
    participant DT as digital-twin

    A->>UI: Iniciar sessão 25min
    UI->>LE: StartSessionCommand
    LE->>PL: generatePlan
    PL->>DT: getSummary
    PL-->>LE: ActivityPlanDto
    LE-->>UI: SessionStarted

    loop Prática
        A->>UI: Resposta
        UI->>LE: SubmitAttemptCommand
        LE->>EX: quickEvaluate
        EX-->>LE: EvaluationDto
        LE->>MEM: AttemptRecorded
        MEM->>DT: MasteryUpdated
        LE-->>UI: Feedback
    end

    A->>UI: Concluir
    UI->>LE: CompleteSessionCommand
    LE-->>UI: SessionSummary
```

---

## 15. Matriz UC × Comando/Evento

| UC | Comando / Query | Eventos principais |
|----|-----------------|-------------------|
| UC-01 | `StartSessionCommand` | SessionStarted |
| UC-02 | `SubmitAttemptCommand` | AttemptRecorded, MasteryUpdated |
| UC-05 | `CompleteSessionCommand` | SessionCompleted |
| UC-10 | `CreatePlanCommand` | StudyPlanGenerated |
| UC-20 | (handler) | MasteryUpdated |
| UC-30 | `ImportPackCommand` | PackImported |
| UC-40 | `ExplainRequest` | InferenceCompleted, RetrievalPerformed |
| UC-60 | `SubmitReflectionCommand` | ReflectionEntryAdded |

---

## 16. Critérios de Aceite do Documento

| ID | Critério |
|----|----------|
| AC-M01-07-01 | UC-01 com pré/pós e alternativas |
| AC-M01-07-02 | UC-02 cobre cadeia mastery+twin |
| AC-M01-07-05 | UC-05 exige memory_update |
| AC-M01-07-10 | UC-10 usa SpacedScheduler |
| AC-M01-07-20 | UC-20 idempotente por attemptId |
| AC-M01-07-40 | UC-40 transacção atómica |
| AC-M01-07-50 | UC-50 integra RAG+LLM |
| AC-M01-07-35 | ≥35 casos de uso documentados |
| AC-M01-07-36 | Diagrama sequência MVP completo |
| AC-M01-07-37 | Matriz UC×evento |

---

## 17. Referências

- [03_Aggregates.md](./03_Aggregates.md)
- [04_Domain_Events.md](./04_Domain_Events.md)
- Part 5 [09_Session_Flow.md](../../CogniLearnOS_Part5_Learning_Engine/09_Session_Flow.md)
- M11 Testing — fixtures por UC

---

*Anterior:* [06_Ubiquitous_Language](./06_Ubiquitous_Language.md) · *Índice:* [00_README](./00_README.md)
