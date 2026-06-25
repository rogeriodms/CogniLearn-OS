# Knowledge Graph

## Objetivo

Especificar o **grafo de conhecimento curricular** embutido em cada Knowledge Pack: estrutura de nós e arestas, regras de pré-requisitos, lógica de desbloqueio e integração com mastery e planeamento.

## Origem dos Dados

O grafo vive em `content/curriculum.json` dentro do pack (ADR-010). O `content-engine` valida na importação; o `planner-engine` e `learning-engine` consomem via `CurriculumPort`.

```
english-pack-1.0.0/
└── content/
    └── curriculum.json    ← Knowledge Graph
```

## Modelo Conceptual

```mermaid
graph TD
    A[alphabet-basics] --> B[greet-hello]
    A --> C[greet-goodbye]
    B --> D[intro-name]
    C --> D
    D --> E[small-talk-weather]
    B --> F[formal-greetings]
```

- **Nós** = conceitos aprendíveis (lições, competências, vocabulário temático).
- **Arestas** = relações dirigidas, tipicamente `requires` (pré-requisito).
- O grafo é **DAG** (Directed Acyclic Graph) — ciclos são rejeitados na validação.

## Schema do Nó (ConceptNode)

```typescript
interface ConceptNode {
  id: string;                    // slug único no pack, ex: "greet-hello"
  title: string;                 // Título humano
  description?: string;
  domain: string;                // ex: "grammar", "vocabulary", "listening"
  level: string;                 // CEFR ou escala interna: "A1", "A2"...
  importance: number;            // 0.0 – 1.0 para agregação de mastery global
  estimatedMinutes: number;      // Tempo médio de domínio inicial
  tags: string[];
  documentRefs: string[];        // IDs de documentos RAG associados
  exerciseTemplates?: string[];  // IDs de templates estáticos (fallback)
  unlockPolicy: UnlockPolicy;
  metadata?: Record<string, unknown>;
}

type UnlockPolicy =
  | { type: 'root' }                                    // Sempre disponível
  | { type: 'all_prerequisites'; minMastery: number } // Default MVP
  | { type: 'any_prerequisite'; minMastery: number }
  | { type: 'manual'; reason: string };                // Bloqueado até flag externa
```

## Schema da Aresta (ConceptEdge)

```typescript
interface ConceptEdge {
  from: string;          // prerequisite conceptId
  to: string;            // dependent conceptId
  type: EdgeType;
  weight?: number;       // 0.0 – 1.0; default 1.0
  metadata?: {
    rationale?: string;
    optional?: boolean;  // Se true, não bloqueia unlock de `to`
  };
}

type EdgeType =
  | 'requires'           // Pré-requisito duro (default)
  | 'recommends'         // Sugestão soft — planner prioriza mas não bloqueia
  | 'extends'            // Aprofundamento — desbloqueia após domínio
  | 'contrasts';         // Par confusável — usado em error memory
```

## curriculum.json — Exemplo

```json
{
  "schemaVersion": 1,
  "packId": "english",
  "concepts": [
    {
      "id": "greet-hello",
      "title": "Saying Hello",
      "domain": "vocabulary",
      "level": "A1",
      "importance": 0.9,
      "estimatedMinutes": 15,
      "tags": ["greetings", "speaking"],
      "documentRefs": ["doc-greetings-01"],
      "unlockPolicy": { "type": "all_prerequisites", "minMastery": 70 }
    }
  ],
  "edges": [
    {
      "from": "alphabet-basics",
      "to": "greet-hello",
      "type": "requires",
      "weight": 1.0
    }
  ]
}
```

## Lógica de Desbloqueio (Unlock)

Um conceito `C` está **desbloqueado** para o aluno quando:

### Política `root`

Sempre desbloqueado — tipicamente nós sem arestas incoming `requires`.

### Política `all_prerequisites` (default)

```
unlocked(C) =
  ∀ p ∈ prerequisites(C) where edge(p,C).type = 'requires' AND NOT optional:
    mastery(p) >= unlockPolicy.minMastery
```

**Default `minMastery`:** 70 (configurável por nó).

### Política `any_prerequisite`

```
unlocked(C) =
  ∃ p ∈ prerequisites(C): mastery(p) >= minMastery
```

Útil para ramificações alternativas (ex: "vocabulário de comida" OU "vocabulário de viagem").

### Arestas `recommends`

Não participam do unlock. O planner usa-as para **ordenar** conceitos desbloqueados:

```
recommendationBoost(C) = sum(weight(e) for e in incoming recommends)
```

### Arestas `optional` em `requires`

Ignoradas na verificação de unlock. Documentadas para autores de conteúdo.

## Propagação de Mastery no Grafo

Quando mastery de um pré-requisito muda, o Learning Engine executa:

```mermaid
flowchart LR
    MU[Mastery updated on P] --> CHECK[Scan dependents of P]
    CHECK --> UNLOCK{Any newly unlocked?}
    UNLOCK -->|yes| EVT[Emit ConceptUnlocked]
    UNLOCK -->|no| DONE[Done]
    EVT --> PLAN[Invalidate planner cache]
```

### Agregação de Mastery Global

Mastery global do pack (Dashboard):

```
globalMastery = Σ (importance(c) × mastery(c)) / Σ importance(c)
```

Apenas conceitos **desbloqueados ou dominados** entram no numerador; bloqueados contam como 0.

## Estados de um Conceito (Vista do Aluno)

| Estado | Condição | UI |
|--------|----------|-----|
| `locked` | `!unlocked(C)` | Cinza, cadeado |
| `available` | `unlocked && mastery < 40` | Destaque "novo" |
| `in_progress` | `40 <= mastery < 80` | Barra parcial |
| `mastered` | `mastery >= 80` | Check / badge local |
| `review_due` | Na fila SM-2 | Indicador relógio |

Threshold `mastered = 80` alinhado com RF-007 (Parte 1).

## Consultas Frequentes

### `getPrerequisites(conceptId)`

Retorna lista ordenada topologicamente de pré-requisitos transitivos (apenas `requires`).

### `getDependents(conceptId)`

Filhos directos — usado após update de mastery.

### `getUnlockedConcepts(masteryMap)`

Filtra todos os nós com `unlocked(c) === true`.

### `getLearningPath(goalConceptId, masteryMap)`

Caminho mínimo de conceitos não dominados entre raízes e `goalConceptId`:

1. BFS/DFS reverso a partir do goal.
2. Filtra nós com mastery < 80.
3. Ordena topologicamente.
4. Usado pelo Goal Management (**08_Goal_Management**).

## Validação na Importação (content-engine)

| Regra | Erro |
|-------|------|
| IDs únicos | `DUPLICATE_CONCEPT_ID` |
| Arestas referem nós existentes | `ORPHAN_EDGE` |
| Sem ciclos em `requires` | `CYCLE_DETECTED` |
| `importance` ∈ [0, 1] | `INVALID_IMPORTANCE` |
| Pelo menos 1 nó `root` | `NO_ENTRY_POINT` |
| `documentRefs` existem no pack | `MISSING_DOCUMENT` |

## Cache e Performance

| Estrutura | Implementação |
|-----------|---------------|
| Grafo em memória | Adjacency list — carregado com pack |
| Índice `conceptById` | `Map<string, ConceptNode>` |
| Prerequisites transitivos | Pré-computado na importação |
| Invalidação | Ao trocar pack ou receber `MasteryUpdated` em nó com dependentes |

Packs MVP (~120 conceitos): todas as consultas < 5 ms.

## Integração com RAG

Cada nó pode referenciar `documentRefs[]`. Na fase Lesson, o rag-engine restringe retrieval:

```
filter: documentId IN concept.documentRefs
boost: conceptId match in chunk metadata
```

Chunks podem incluir `conceptIds[]` no metadata para ligação inversa.

## Integração com Error Memory

Arestas `contrasts` ligam pares de conceitos frequentemente confundidos:

- Examiner prioriza exercícios de discriminação.
- Error memory em `A` incrementa `recommendationBoost` para `B` se `(A,B)` é `contrasts`.

## Cenários de Borda

| Cenário | Comportamento |
|---------|---------------|
| Mastery desce abaixo de 70 | Conceito **permanece desbloqueado** — não re-bloqueia filhos no MVP |
| Pack actualizado com novos nós | Merge; novos nós locked até unlock rules satisfeitas |
| Pré-requisito removido em update | Dependentes recalculados na próxima sessão |
| Meta aponta para conceito locked | Planner inclui ancestrais no path |

## Diagrama de Unlock

```mermaid
flowchart TD
    subgraph Prerequisites
        P1[alphabet-basics mastery=85]
        P2[phonics-a mastery=65]
    end

    subgraph Target
        C[greet-hello minMastery=70]
    end

    P1 -->|requires| C
    P2 -->|requires optional| C

    P1 -->|85 >= 70| OK1[✓]
    P2 -->|ignored optional| OK2[✓]
    OK1 --> UNLOCK[unlocked greet-hello]
    OK2 --> UNLOCK
```

## Referências

- Formato do pack: Parte 6 **08_Knowledge_Packs**, ADR-010
- Mastery que alimenta unlock: **04_Mastery_Score**
- Planner usa grafo: **02_Lesson_Planner**
- API: **10_Learning_API** (`CurriculumPort`, `ConceptNode`)

---

*O Knowledge Graph é a espinha dorsal curricular — define o que pode ser aprendido, em que ordem, e como o progresso se propaga.*
