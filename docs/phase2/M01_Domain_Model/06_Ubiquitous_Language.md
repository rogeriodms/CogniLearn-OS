# M01 — Linguagem Ubíqua

> **Documento:** 06_Ubiquitous_Language.md · **Módulo:** M01 Domain Model  
> **Versão:** 1.0.0 · **Dependências:** [05_Bounded_Contexts](./05_Bounded_Contexts.md), Fase 1 [04_DDD](../../CogniLearnOS_Part2_Architecture/04_DDD.md)

---

## 1. Objetivo e Escopo

A **linguagem ubíqua** é o vocabulário partilhado entre negócio, pedagogia e engenharia. Este glossário:

- Define **100+ termos** em PT e EN
- Indica contexto principal e sinónimos **proibidos**
- Liga termos a entidades, VOs e eventos
- Serve como checklist em PRs e revisões de código

**Regra:** Código, documentação e UI devem usar os termos canónicos — não sinónimos ad-hoc.

---

## 2. Convenções do Glossário

| Coluna | Significado |
|--------|-------------|
| **PT** | Termo português preferido (UI e docs) |
| **EN** | Termo inglês no código TypeScript |
| **Definição** | Significado acordado no domínio |
| **Contexto** | Bounded context principal |
| **Código** | Entidade, VO, evento ou port |
| **Evitar** | Sinónimos que causam ambiguidade |

---

## 3. Actores e Papéis

| PT | EN | Definição | Contexto | Código | Evitar |
|----|-----|-----------|----------|--------|--------|
| Aprendiz | Learner | Utilizador que estuda via o sistema | Todos | `LearnerId` | aluno*, estudante*, user |
| Sistema | System | CogniLearn OS como actor automatizado | Todos | — | app, plataforma |
| Tutor IA | AI Tutor | Agente que explica conceitos | teacher-engine | `ITeacherPort` | chatbot, bot |
| Examinador | Examiner | Agente que avalia respostas | examiner-engine | `IExaminerPort` | grader, corrector |
| Planeador | Planner | Agente que gera planos de estudo | planner-engine | `IPlannerPort` | scheduler* (ok técnico) |
| Autor de conteúdo | Content Author | Cria knowledge packs | content-engine | — | editor, writer |

*Nota: "aluno" aceitável em copy marketing; código usa `Learner`.*

---

## 4. Sessão e Aprendizagem

| PT | EN | Definição | Contexto | Código | Evitar |
|----|-----|-----------|----------|--------|--------|
| Sessão | Session | Unidade temporal de actividades contíguas | learning-engine | `LearningSession` | lesson*, aula |
| Sessão activa | Active Session | Sessão em estado `active` | learning-engine | `SessionStatus` | running session |
| Actividade | Activity | Exercício, leitura ou reflexão única | learning-engine | `Activity` | task, item |
| Tentativa | Attempt | Resposta do aprendiz a uma actividade | learning-engine | `Attempt` | answer, response |
| Fase | Phase | Etapa pedagógica da sessão | learning-engine | `PhaseType` | step, stage |
| Aquecimento | Warm-up | Fase inicial de baixa pressão | learning-engine | `warmup` | intro |
| Lição | Lesson | Fase de exposição de conceito | learning-engine | `lesson` | class |
| Prática | Practice | Fase de exercícios variados | learning-engine | `practice` | drill |
| Avaliação | Evaluation | Fase de teste sem apoio | learning-engine | `evaluation` | exam*, test* |
| Reflexão | Reflection | Fase metacognitiva | reflection-engine | `reflection` | journal phase |
| Actualização de memória | Memory Update | Fase background pós-sessão | learning-engine | `memory_update` | sync |
| Pausa | Pause | Interrupção temporária da sessão | learning-engine | `SessionPaused` | suspend |
| Conclusão | Completion | Término normal da sessão | learning-engine | `SessionCompleted` | finish, end |
| Aborto | Abort | Término anormal da sessão | learning-engine | `SessionAborted` | cancel*, quit |
| Orçamento de tempo | Time Budget | Minutos disponíveis para sessão | learning-engine | `TimeBudget` | duration limit |
| Plano de actividades | Activity Plan | Sequência concreta para uma sessão | planner → learning | `ActivityPlanDto` | itinerary |

---

## 5. Domínio e Mastery

| PT | EN | Definição | Contexto | Código | Evitar |
|----|-----|-----------|----------|--------|--------|
| Domínio (mastery) | Mastery | Grau de domínio [0,1] de um conceito | memory-engine | `MasteryLevel` | skill level, score* |
| Registo de domínio | Mastery Record | Estado de mastery por conceito | memory-engine | `MasteryRecord` | skill record |
| Conceito | Concept | Nó no grafo de conhecimento | content-engine | `ConceptId` | topic*, theme |
| Pré-requisito | Prerequisite | Conceito necessário antes de outro | content-engine | `ConceptEdge` | dependency |
| Zona de desenvolvimento proximal | ZPD | Faixa de dificuldade óptima | planner-engine | `DifficultyScore` | sweet spot |
| Dificuldade | Difficulty | Nível normalizado [0,1] | planner, learning | `DifficultyScore` | hardness |
| Delta de domínio | Mastery Delta | Variação de mastery após tentativa | memory-engine | `MasteryUpdated.delta` | score change |
| Domínio global | Global Mastery | Média ponderada cross-conceitos | digital-twin | `MasteryDimension.global` | overall score |
| Conceito dominado | Mastered Concept | Mastery ≥ 0.8 | memory-engine | `MasteryLevel.isMastered()` | learned |
| Fila de revisão | Review Queue | Conceitos due para revisão | memory-engine | `getReviewQueue` | backlog |
| Decaimento | Decay | Redução de mastery por tempo | memory-engine | `MasteryDecayed` | forgetting |
| Confiança (estimativa) | Confidence | Incerteza da estimativa de mastery | memory-engine | `MasteryRecord.confidence` | certainty |
| Autoconfiança | Self-confidence | Percepção do aprendiz | digital-twin | `ConfidenceDimension` | self-esteem |

---

## 6. Memória Cognitiva

| PT | EN | Definição | Contexto | Código | Evitar |
|----|-----|-----------|----------|--------|--------|
| Memória do aprendiz | Learner Memory | Agregado de todas as memórias | memory-engine | `LearnerMemory` | user memory |
| Memória episódica | Episodic Memory | Registo de evento de aprendizagem | memory-engine | `EpisodicMemory` | episode log |
| Memória semântica | Semantic Memory | Factos consolidados | memory-engine | `SemanticMemory` | knowledge base |
| Memória procedimental | Procedural Memory | Padrões de comportamento | memory-engine | `ProceduralMemory` | habit memory |
| Episódio | Episode | Instância de memória episódica | memory-engine | `EpisodeId` | event* |
| Consolidação | Consolidation | Merge episódios → semântica | memory-engine | `MemoryConsolidated` | merge |
| Curva de esquecimento | Forgetting Curve | Modelo de decaimento temporal | memory-engine | `ForgettingCurveCalculator` | decay curve |
| Revisão espaçada | Spaced Review | Revisão em intervalos crescentes | planner, memory | `SpacedScheduler` | spaced repetition* |
| SM-2 | SM-2 | Algoritmo SuperMemo 2 simplificado | planner-engine | `sm2Interval` | supermemo |
| Importância | Importance | Peso de um episódio [0,1] | memory-engine | `EpisodicMemory.importance` | priority |
| Padrão de erro | Error Pattern | Erro sistemático detectado | memory-engine | `systematic_error` | mistake type |

---

## 7. Digital Twin

| PT | EN | Definição | Contexto | Código | Evitar |
|----|-----|-----------|----------|--------|--------|
| Gêmeo digital | Digital Twin | Projeção agregada do perfil cognitivo | digital-twin | `LearnerProfile` | avatar, profile* |
| Perfil do aprendiz | Learner Profile | Read model multidimensional | digital-twin | `LearnerProfile` | user profile |
| Mapa de fraquezas | Weakness Map | Conceitos com gap de mastery | digital-twin | `WeaknessMap` | weak points |
| Velocidade de aprendizagem | Learning Velocity | Ritmo de aquisição | digital-twin | `LearningVelocity` | learning rate |
| Retenção | Retention | Grau de retenção longo prazo | digital-twin | `RetentionDimension` | memory retention |
| Motivação | Motivation | Estado motivacional estimado | digital-twin | `MotivationDimension` | engagement* |
| Sequência (streak) | Streak | Dias consecutivos de estudo | digital-twin | `StreakInfo` | chain |
| Projeção | Projection | Actualização do twin por evento | digital-twin | `TwinProjector` | update |
| Versão do twin | Twin Version | Contador monotónico | digital-twin | `LearnerProfile.version` | revision |
| Snapshot | Snapshot | Cópia pontual de estado | vários | `MasterySnapshot` | dump |

---

## 8. Knowledge Packs e Conteúdo

| PT | EN | Definição | Contexto | Código | Evitar |
|----|-----|-----------|----------|--------|--------|
| Knowledge Pack | Knowledge Pack | Bundle versionado conteúdo + embeddings | content-engine | `KnowledgePack` | course, module |
| Manifesto | Manifest | Metadados e checksums do pack | content-engine | `PackManifest` | metadata file |
| Documento | Document | Ficheiro fonte no pack | content-engine | `Document` | file, asset |
| Grafo de conceitos | Concept Graph | Nós e arestas de conceitos | content-engine | `ConceptGraph` | knowledge graph* |
| Chunk | Chunk | Fragmento indexável de documento | rag-engine | `Chunk` | segment, piece |
| Embedding | Embedding | Vector representando texto | rag-engine | `EmbeddingRef` | vector* |
| Hash de conteúdo | Content Hash | SHA-256 do conteúdo | content-engine | `ContentHash` | checksum* |
| Semver | SemVer | Versionamento semântico | content-engine | `SemVer` | version string |
| Importação | Import | Processo de ingestão de pack | content-engine | `PackImported` | upload |
| Domínio do pack | Pack Domain | Categoria (english, aws, …) | content-engine | `PackDomain` | subject |
| Slug | Slug | Identificador URL-safe | content-engine | `manifest.slug` | id string |
| Depreciação | Deprecation | Pack marcado obsoleto | content-engine | `PackDeprecated` | retire |

---

## 9. RAG e Recuperação

| PT | EN | Definição | Contexto | Código | Evitar |
|----|-----|-----------|----------|--------|--------|
| Corpus indexado | Indexed Corpus | Chunks + índices por pack | rag-engine | `IndexedCorpus` | index |
| Recuperação | Retrieval | Busca de chunks relevantes | rag-engine | `RetrievalPerformed` | search* |
| Consulta RAG | Retrieval Query | Pedido de busca | rag-engine | `RetrievalQuery` | query* |
| Ranking | Ranking | Ordenação por relevância | rag-engine | `ChunkRanker` | scoring |
| Busca híbrida | Hybrid Search | BM25 + vector combinados | rag-engine | `hybridAlpha` | mixed search |
| Re-ranking | Re-ranking | Segunda passagem de ordenação | rag-engine | — | resort |
| Montagem de contexto | Context Assembly | Concatenação para LLM | rag-engine | `ContextAssembler` | context build |
| Citação | Citation | Referência a chunk fonte | teacher-engine | `Citation` | reference |
| Orçamento de tokens RAG | RAG Budget | Limite de tokens de contexto | teacher-engine | `ragBudgetTokens` | token limit |
| Score de recuperação | Retrieval Score | Relevância normalizada [0,1] | rag-engine | `RetrievalScore` | relevance |

---

## 10. IA e Runtime

| PT | EN | Definição | Contexto | Código | Evitar |
|----|-----|-----------|----------|--------|--------|
| Runtime de IA | AI Runtime | Infra de inferência local | ai-runtime | `ILlmRuntimePort` | LLM service |
| Inferência | Inference | Execução do modelo | ai-runtime | `InferenceCompleted` | prediction |
| Modelo | Model | Pesos GGUF carregados | ai-runtime | `ModelInfo` | AI |
| Prompt | Prompt | Entrada textual ao modelo | ai-runtime | `LlmRequest` | input |
| Streaming | Streaming | Resposta token a token | ai-runtime | `completeStream` | stream |
| Token | Token | Unidade subword do LLM | ai-runtime | `tokenCount` | word |
| Temperatura | Temperature | Parâmetro de amostragem | ai-runtime | `temperature` | randomness |
| Quantização | Quantization | Redução de precisão do modelo | ai-runtime | — | compression |
| llama.cpp | llama.cpp | Backend de inferência | ai-runtime | — | llm engine |
| Qwen3 | Qwen3 | Família de modelos MVP | ai-runtime | — | GPT |

---

## 11. Tutoria e Pedagogia

| PT | EN | Definição | Contexto | Código | Evitar |
|----|-----|-----------|----------|--------|--------|
| Explicação | Explanation | Texto pedagógico gerado | teacher-engine | `ExplanationDto` | answer |
| Scaffolding | Scaffolding | Nível de apoio na explicação | teacher-engine | `ScaffoldingLevel` | support level |
| Estilo de ensino | Teaching Style | direct, socratic, … | teacher-engine | `TeachingStyle` | mode |
| Pedido de explicação | Explanation Request | Input para o tutor | teacher-engine | `ExplanationRequest` | explain cmd |
| Checkpoint | Checkpoint | Mini-verificação na lição | learning-engine | `MiniCheckpoint` | quiz |
| Dica | Hint | Pista durante exercício | learning-engine | `useHint` | clue, tip* |
| Rubrica | Rubric | Critérios de avaliação | examiner-engine | `Rubric` | grading scheme |
| Critério | Criterion | Dimensão avaliada na rubrica | examiner-engine | `RubricCriterion` | dimension |
| Questão | Question | Item de avaliação | examiner-engine | `Question` | problem |
| Avaliação formativa | Formative Assessment | Avaliação durante aprendizagem | examiner-engine | `formative` | quiz |
| Avaliação sumativa | Summative Assessment | Avaliação final sem re-tentativa | examiner-engine | `summative` | final exam |
| Diagnóstico | Diagnostic | Avaliação exploratória inicial | examiner-engine | `diagnostic` | placement test |

---

## 12. Planeamento e Metas

| PT | EN | Definição | Contexto | Código | Evitar |
|----|-----|-----------|----------|--------|--------|
| Plano de estudo | Study Plan | Sequência recomendada de actividades | planner-engine | `StudyPlan` | curriculum* |
| Slot de actividade | Activity Slot | Entrada no plano | planner-engine | `ActivitySlot` | slot |
| Meta de aprendizagem | Learning Goal | Objectivo do aprendiz | planner-engine | `LearningGoal` | objective |
| Progresso da meta | Goal Progress | Avanço [0,1] rumo à meta | planner-engine | `GoalProgressUpdated` | completion |
| Janela de horário | Schedule Window | Preferências temporais | planner-engine | `ScheduleWindow` | schedule |
| Calibração de dificuldade | Difficulty Calibration | Ajuste baseado no twin | planner-engine | `DifficultyCalibrator` | tuning |
| Plano activo | Active Plan | Plano vigente para learner+pack | planner-engine | `PlanStatus.active` | current plan |
| Plano superseded | Superseded Plan | Plano substituído | planner-engine | `StudyPlanSuperseded` | old plan |
| Algoritmo de planeamento | Planning Algorithm | Versão do scheduler | planner-engine | `algorithmVersion` | planner version |

---

## 13. Analytics e Eventos

| PT | EN | Definição | Contexto | Código | Evitar |
|----|-----|-----------|----------|--------|--------|
| Evento de domínio | Domain Event | Facto imutável no passado | shared | `DomainEventEnvelope` | message* |
| Event bus | Event Bus | Barramento de publicação | shared | `IEventBus` | message broker* |
| Evento analítico | Analytics Event | Evento normalizado para métricas | analytics-engine | `AnalyticsFact` | tracking event |
| Facto | Fact | Registo append-only | analytics-engine | `AnalyticsFact` | row |
| Envelope | Envelope | Wrapper com metadados | shared | `DomainEventEnvelope` | wrapper |
| Schema version | Schema Version | Versão do payload | shared | `schemaVersion` | api version |
| Correlation ID | Correlation ID | Liga eventos de um fluxo | shared | `correlationId` | trace id* |
| Causation ID | Causation ID | Evento que causou outro | shared | `causationId` | parent id |
| KPI | KPI | Indicador chave de desempenho | analytics-engine | — | metric* |
| Relatório | Report | Agregação exportável | analytics-engine | `ReportDto` | dashboard* |

---

## 14. Reflexão e Metacognição

| PT | EN | Definição | Contexto | Código | Evitar |
|----|-----|-----------|----------|--------|--------|
| Diário de reflexão | Reflection Journal | Agregado de entradas | reflection-engine | `ReflectionJournal` | diary |
| Entrada de reflexão | Reflection Entry | Resposta a prompt | reflection-engine | `ReflectionEntry` | note |
| Prompt de reflexão | Reflection Prompt | Pergunta metacognitiva | reflection-engine | `ReflectionPrompt` | question |
| Auto-avaliação | Self-rating | Escala 1-5 do aprendiz | reflection-engine | `ConfidenceRating` | self assessment |
| Metacognição | Metacognition | Consciência do próprio aprender | reflection-engine | — | meta-learning |

---

## 15. Arquitectura DDD

| PT | EN | Definição | Contexto | Código | Evitar |
|----|-----|-----------|----------|--------|--------|
| Bounded context | Bounded Context | Fronteira de modelo autónomo | arquitectura | — | module* |
| Agregado | Aggregate | Cluster de consistência | domain | `AggregateRoot` | cluster |
| Agregado raiz | Aggregate Root | Entidade entrada do agregado | domain | — | root entity |
| Entidade | Entity | Objecto com identidade | domain | `Entity<TId>` | model |
| Value object | Value Object | Objecto imutável por valor | domain | `ValueObject` | DTO* |
| Domain service | Domain Service | Lógica sem estado natural numa entidade | domain | `SessionOrchestrator` | service* |
| Repositório | Repository | Port de persistência | domain | `IRepository` | DAO* |
| Port | Port | Interface de integração | application | `IPort` | interface* |
| ACL | Anti-Corruption Layer | Tradução entre modelos | application | `TeacherAcl` | adapter* |
| OHS | Open Host Service | API publicada por contexto | integration | `ILearningEnginePort` | public API |
| Customer-Supplier | Customer-Supplier | Relação upstream/downstream | integration | — | client-server* |
| Conformist | Conformist | Downstream aceita modelo upstream | integration | planner→twin | follower |
| Published language | Published Language | Contrato partilhado (eventos) | shared | envelope | contract |
| Invariante | Invariant | Regra sempre verdadeira no agregado | domain | `AR-*` | rule |
| Unit of work | Unit of Work | Transacção de agregado | application | `IUnitOfWork` | transaction* |

---

## 16. Framework e Produto

| PT | EN | Definição | Contexto | Código | Evitar |
|----|-----|-----------|----------|--------|--------|
| Núcleo | Core | Pacotes `core/*` reutilizáveis | monorepo | `core/` | backend |
| SDK | SDK | Bindings para apps | sdk/ | `sdk/react-native` | library |
| App | App | Produto final com UI | apps/ | `apps/mobile` | client |
| Offline-first | Offline-first | Funciona sem rede | arquitectura | — | local-only |
| Knowledge pack marketplace | Pack Marketplace | Distribuição futura de packs | produto | — | store |

---

## 17. Termos Técnicos de Persistência (preview)

| PT | EN | Definição | Contexto | Evitar |
|----|-----|-----------|----------|--------|
| Migração | Migration | Alteração de schema SQLite | M02 | schema change |
| Outbox | Outbox | Fila de eventos pendentes | infrastructure | queue |
| Projeção materializada | Materialized Projection | Twin em SQLite | digital-twin | cache* |
| Repositório | Repository | Abstracção de persistência | M02 | DAO |
| Unit of Work | Unit of Work | Commit atómico de agregado | application | transaction |
| Optimistic locking | Optimistic Locking | Campo `version` em entidades | persistence | row lock |
| Drizzle ORM | Drizzle ORM | ORM TypeScript para SQLite | M02 | ORM* |
| Backup local | Local Backup | Cópia encriptada do SQLite | M13 | export |
| Cache de query | Query Cache | Resultados temporários de leitura | M02 | buffer |

---

## 17b. Exercícios e Tipos de Actividade

| PT | EN | Definição | Contexto | Código | Evitar |
|----|-----|-----------|----------|--------|--------|
| Escolha múltipla | Multiple Choice | Questão com opções | learning-engine | `multiple_choice` | MCQ* |
| Preencher lacuna | Fill in the Blank | Texto com espaços | learning-engine | `fill_blank` | cloze* |
| Verdadeiro/Falso | True/False | Binário | learning-engine | `true_false` | boolean |
| Texto livre | Free Text | Resposta aberta | learning-engine | `free_text` | essay |
| Ordenação | Ordering | Ordenar itens | learning-engine | `ordering` | sort |
| Correspondência | Matching | Pares relacionados | learning-engine | `matching` | pairing |
| Leitura | Reading | Conteúdo passivo | learning-engine | `reading` | article |
| Lição interactiva | Interactive Lesson | Conteúdo com checkpoints | learning-engine | `interactive_lesson` | tutorial |
| Escuta | Listening | Actividade auditiva | learning-engine | `listening` | audio |
| Auto-avaliação | Self Rating | Escala metacognitiva | reflection-engine | `self_rating` | rating |
| Resultado da tentativa | Attempt Outcome | correct, incorrect, partial… | learning-engine | `AttemptOutcome` | result* |
| Resposta normalizada | Normalized Answer | Texto comparável | learning-engine | `normalizedAnswer` | clean answer |
| Duração de resposta | Response Duration | Tempo até submeter | learning-engine | `responseDuration` | response time |

---

## 17c. Gamificação e Engajamento

| PT | EN | Definição | Contexto | Código | Evitar |
|----|-----|-----------|----------|--------|--------|
| Conquista | Achievement | Marco desbloqueado | digital-twin | `Achievement` | badge* |
| Insígnia | Badge | Representação visual de conquista | UI | — | medal |
| Pontos | Points | Pontuação por questão | examiner-engine | `Question.points` | score* |
| Pontuação de sessão | Session Score | Agregado [0,1] da sessão | learning-engine | `sessionScore` | grade |
| Risco de abandono | Dropout Risk | Estimativa [0,1] | digital-twin | `riskOfDropout` | churn |
| Histórico de engajamento | Engagement History | Série temporal de uso | digital-twin | `EngagementHistory` | activity log |
| Trigger motivacional | Motivation Trigger | Factor que motiva o aprendiz | digital-twin | `MotivationTrigger` | incentive |
| Fase com peso | Phase Weight | Multiplicador de mastery delta | learning-engine | `phaseWeight` | weight |

---

## 17d. Qualidade e Testes (ligação M11)

| PT | EN | Definição | Contexto | Evitar |
|----|-----|-----------|----------|--------|
| Critério de aceite | Acceptance Criterion | Condição verificável | M11 | requirement* |
| Fixture de domínio | Domain Fixture | Dados de teste tipados | M11 | mock data |
| Teste de invariante | Invariant Test | Assert AR-* | M11 | unit test* |
| Teste de integração | Integration Test | Cross-context via bus | M11 | e2e* |
| Idempotência de handler | Handler Idempotency | Mesmo eventId não duplica efeito | M11 | dedup |

---

## 17e. Índice Alfabético EN → PT (amostra)

| EN | PT |
|----|-----|
| Abort | Aborto |
| Achievement | Conquista |
| Activity | Actividade |
| Aggregate | Agregado |
| Attempt | Tentativa |
| Bounded Context | Contexto delimitado |
| Chunk | Chunk |
| Concept | Conceito |
| Consolidation | Consolidação |
| Digital Twin | Gêmeo digital |
| Domain Event | Evento de domínio |
| Episodic Memory | Memória episódica |
| Evaluation | Avaliação (fase) |
| Forgetting Curve | Curva de esquecimento |
| Knowledge Pack | Knowledge Pack |
| Learner | Aprendiz |
| Mastery | Domínio |
| Phase | Fase |
| Reflection | Reflexão |
| Retrieval | Recuperação |
| Rubric | Rubrica |
| Session | Sessão |
| Spaced Review | Revisão espaçada |
| Study Plan | Plano de estudo |
| Scaffolding | Scaffolding |
| Streak | Sequência |
| Time Budget | Orçamento de tempo |
| Weakness Map | Mapa de fraquezas |
| ZPD | Zona de desenvolvimento proximal |

---

## 18. Sinónimos Proibidos — Resumo

| ❌ Evitar | ✅ Usar |
|----------|---------|
| User, Student (código) | Learner |
| Lesson (como sessão) | Session |
| Score (para mastery) | Mastery / MasteryLevel |
| Chatbot | AI Tutor |
| Course | Knowledge Pack |
| UpdateMastery (evento) | MasteryUpdated |
| Skill | Concept / Mastery |
| Profile (ambíguo) | LearnerProfile / Digital Twin |

---

## 19. Mapa Termo → Artefacto

```mermaid
flowchart LR
    subgraph terms [Termos de Negócio]
        T1[Sessão]
        T2[Domínio]
        T3[Pack]
    end

    subgraph code [Artefactos]
        E1[LearningSession]
        E2[MasteryRecord]
        E3[KnowledgePack]
    end

    T1 --> E1
    T2 --> E2
    T3 --> E3
```

---

## 20. Processo de Evolução do Glossário

1. Proposta de novo termo em PR
2. Revisão por domain architect
3. Actualização deste documento
4. Actualização de [01_Entities](./01_Entities.md) se nova entidade
5. Comunicação à equipa / Cursor M15

---

## 21. Critérios de Aceite

| ID | Critério |
|----|----------|
| AC-M01-06-01 | ≥100 entradas PT/EN no glossário |
| AC-M01-06-02 | Cada entrada com contexto e código |
| AC-M01-06-03 | Sinónimos proibidos documentados |
| AC-M01-06-04 | Cobertura dos 11 bounded contexts |
| AC-M01-06-05 | Secção DDD com 15 termos |
| AC-M01-06-06 | Mapa termo→artefacto em Mermaid |
| AC-M01-06-07 | Processo de evolução definido |
| AC-M01-06-08 | Alinhamento com Fase 1 glossário global |

---

## 22. Referências

- [05_Bounded_Contexts.md](./05_Bounded_Contexts.md)
- [01_Entities.md](./01_Entities.md)
- Fase 1 [04_DDD.md](../../CogniLearnOS_Part2_Architecture/04_DDD.md) § Linguagem Ubíqua

---

*Anterior:* [05_Bounded_Contexts](./05_Bounded_Contexts.md) · *Próximo:* [07_Use_Cases](./07_Use_Cases.md)
