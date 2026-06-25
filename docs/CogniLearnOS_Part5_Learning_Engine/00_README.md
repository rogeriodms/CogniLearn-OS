# Parte 5 — Learning Engine

## Visão Geral

A **Parte 5** documenta o **Learning Engine** do CogniLearn OS: o subsistema que orquestra sessões de aprendizagem personalizadas, desde o planeamento da lição até à actualização da memória do aluno. É a **facade de aplicação** principal consumida pela UI mobile e coordena planner, teacher, examiner, reflection, memory e analytics.

### Papel no Ecossistema

O Learning Engine não gera texto nem embeddings directamente. Ele **compõe** capacidades de outros pacotes do monorepo num fluxo pedagógico coerente:

```
┌──────────────────────────────────────────────────────────────────┐
│                        apps/mobile (UI)                          │
└────────────────────────────┬─────────────────────────────────────┘
                             │ Learning API
┌────────────────────────────▼─────────────────────────────────────┐
│                     packages/learning-engine                      │
│  Session orchestrator · State machine · Event bus · Gamification   │
└─┬──────────┬──────────┬──────────┬──────────┬──────────┬────────┘
  │          │          │          │          │          │
  ▼          ▼          ▼          ▼          ▼          ▼
planner   teacher   examiner  reflection memory  analytics
-engine   -engine   -engine   -engine   -engine  -engine
```

### Princípios de Design

| Princípio | Descrição |
|-----------|-----------|
| **Sessão como unidade atómica** | Toda interação pedagógica ocorre dentro de uma `LearningSession` com fases bem definidas |
| **Adaptação contínua** | Mastery, dificuldade e conteúdo ajustam-se após cada exercício avaliado |
| **Grafo como fonte de verdade curricular** | Conceitos, pré-requisitos e desbloqueios vêm do Knowledge Graph do pack activo |
| **Offline-first** | Planeamento, exercícios e gamificação funcionam sem rede após import do pack |
| **Determinismo onde possível** | Fórmulas de mastery e unlock são reproduzíveis; LLM só onde necessário |
| **Gamificação local** | Streaks, XP e badges persistem apenas no dispositivo — sem leaderboard cloud no MVP |

### Stack e Dependências

| Pacote | Responsabilidade no fluxo |
|--------|---------------------------|
| `learning-engine` | Orquestração, máquina de estados, API pública |
| `planner-engine` | Algoritmo de planeamento, fila de revisão, time budget |
| `teacher-engine` | Explicações, hints, modo socrático na fase Lesson |
| `examiner-engine` | Geração e avaliação de exercícios |
| `reflection-engine` | Prompts metacognitivos pós-sessão |
| `memory-engine` | Mastery, episódica, twin — ver Parte 4 |
| `rag-engine` | Contexto para teacher/examiner — ver Parte 6 |
| `content-engine` | Knowledge Packs e curriculum graph |

### Índice de Documentos

| # | Documento | Conteúdo |
|---|-----------|----------|
| 01 | [Learning Overview](./01_Learning_Overview.md) | Arquitectura, componentes, eventos |
| 02 | [Lesson Planner](./02_Lesson_Planner.md) | Algoritmo de planeamento, inputs/outputs |
| 03 | [Knowledge Graph](./03_Knowledge_Graph.md) | Nós, arestas, pré-requisitos, unlock |
| 04 | [Mastery Score](./04_Mastery_Score.md) | Fórmula 0–100, pesos, decay |
| 05 | [Adaptive Difficulty](./05_Adaptive_Difficulty.md) | Zona de desenvolvimento proximal |
| 06 | [Exercise Generator](./06_Exercise_Generator.md) | Tipos de exercício e rubricas |
| 07 | [Gamification](./07_Gamification.md) | Streaks, XP, badges (local) |
| 08 | [Goal Management](./08_Goal_Management.md) | Metas, progresso, priorização |
| 09 | [Session Flow](./09_Session_Flow.md) | Fases da sessão com diagrama mermaid |
| 10 | [Learning API](./10_Learning_API.md) | Interfaces TypeScript completas |

### Fluxo de Alto Nível

```mermaid
flowchart TB
    subgraph Input
        G[Metas activas]
        M[Mastery snapshot]
        T[Digital Twin]
        P[Pack + Knowledge Graph]
        TB[Time budget]
    end

    subgraph LearningEngine
        PL[Lesson Planner]
        SF[Session Flow]
        AD[Adaptive Difficulty]
        MS[Mastery Score]
        GM[Gamification]
    end

    subgraph Output
        SE[Session events]
        MU[Memory update]
        AN[Analytics events]
    end

    G --> PL
    M --> PL
    T --> PL
    P --> PL
    TB --> PL
    PL --> SF
    SF --> AD
    SF --> MS
    SF --> GM
    SF --> SE
    SE --> MU
    SE --> AN
```

### Eventos de Domínio

O Learning Engine publica eventos consumidos por memory-engine e analytics-engine:

| Evento | Momento | Payload principal |
|--------|---------|-------------------|
| `SessionStarted` | Início da sessão | `sessionId`, `plan`, `goalIds` |
| `PhaseCompleted` | Fim de cada fase | `phase`, `durationMs`, `metrics` |
| `ExerciseSubmitted` | Resposta do aluno | `exerciseId`, `result`, `latencyMs` |
| `MasteryUpdated` | Após avaliação | `conceptId`, `oldScore`, `newScore` |
| `ConceptUnlocked` | Pré-requisitos satisfeitos | `conceptId`, `unlockedBy` |
| `SessionCompleted` | Fim da sessão | `summary`, `xpEarned`, `streakDelta` |
| `GoalProgressUpdated` | Meta avançou | `goalId`, `progressPct` |

### Relação com Outras Partes

| Parte | Ligação |
|-------|---------|
| **Parte 1** | RF-005 (planeamento), RF-006 (exercícios), RF-007 (mastery) |
| **Parte 2** | ADR-008 (eventos), ADR-010 (packs), C4 containers |
| **Parte 3** | Agentes Teacher, Examiner, Planner via prompts |
| **Parte 4** | Memory Engine recebe updates pós-sessão |
| **Parte 6** | RAG alimenta Lesson e Exercise Generator |
| **Parte 7** | UI consome Learning API |
| **Parte 9** | Analytics ingere eventos de sessão |

### Convenções

- **Identificadores**: `conceptId`, `sessionId`, `goalId` — strings UUID ou slug do pack
- **Scores**: `mastery` e `difficulty` em escalas normalizadas documentadas em cada ficheiro
- **Tempo**: todas as durações em milissegundos na API; minutos na UI
- **Idioma da documentação**: português; conteúdo pedagógico do pack pode ser `en`, `pt`, etc.

### Estado de Implementação (MVP)

| Capacidade | MVP | Pós-MVP |
|------------|-----|---------|
| Sessão 6 fases | Sim | Fases opcionais configuráveis |
| 5 tipos de exercício | Sim | Ordering, matching, drag-drop |
| Mastery composto | Sim (4 sinais) | Pesos personalizáveis por learner |
| Gamificação | Local only | Sync opcional cloud |
| Speaking prompts | Sim (texto) | ASR local |
| Listening | Sim (áudio do pack) | TTS gerado |

### Como Ler Esta Parte

1. Comece por **01_Learning_Overview** para o mapa mental.
2. Leia **09_Session_Flow** se o objectivo é entender o percurso do utilizador.
3. Consulte **10_Learning_API** ao implementar integrações.
4. Use **03** e **04** em conjunto para lógica curricular e avaliação.

---

*Parte 5 do CogniLearn OS — Learning Engine. Versão documental alinhada ao monorepo Cognify-X.*
