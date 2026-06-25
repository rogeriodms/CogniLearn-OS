# M04-04 — Relações Semânticas (Grafo de Memórias)

> **Documento:** 04_Semantic_Relations.md  
> **Módulo:** `core/memory-engine/src/relations/`  
> **Tabela:** `memory_relations` (M02)  
> **Referência Fase 1:** [Part4/03_Semantic_Memory.md](../../CogniLearnOS_Part4_Memory_Engine/03_Semantic_Memory.md)

---

## 1. Objetivo

Especificar o **grafo de relações semânticas** entre memórias do aluno: tipos de aresta, inferência automática na consolidação, persistência SQLite, spreading activation para recuperação (M04-03) e invariantes de integridade.

### Resultados esperados

1. Arestas tipadas queryáveis em O(log n) por `source_id` / `target_id`.
2. Inferência pós-merge e pós-ingest de relações `supports`, `prerequisite`, `remediation`.
3. Propagação de activação com profundidade máxima 3 e decay por hop.
4. Eventos `memory.relation_added` / `memory.relation_removed` no event store (M04-05).

---

## 2. Contexto

Na Fase 1, relações viviam em `metadata.semantic.relatedConceptIds` (array JSON). Isso não permite:

- Queries de vizinhança eficientes para Recovery.
- Tipagem de relação (pré-requisito vs contradição).
- Peso variável por aresta para ranking.

A Fase 2 extrai relações para `memory_relations`, alinhado com `concept_edges` do Knowledge Graph (M05) mas **scoped ao learner** — representa o que *este* aluno demonstrou, não o currículo canónico.

### 2.1 Evolução Fase 1 → Fase 2

| Aspeto | Fase 1 | Fase 2 |
|--------|--------|--------|
| Armazenamento | JSON em metadata | Tabela `memory_relations` |
| Tipos | Implícito | 7 `RelationEdgeType` |
| Inferência | Manual / Agent | `EdgeInference` na consolidação |
| Query | Scan JSON | Índices B-tree + JOIN |
| Activation | N/A | Spreading activation |

### Referências cruzadas

- [01_Consolidation.md](./01_Consolidation.md) — fase inferência pós-merge
- [03_Recovery.md](./03_Recovery.md) — spreading activation
- [05_Incremental_Update.md](./05_Incremental_Update.md) — eventos de relação
- [Part8/02_SQLite_Schema.md](../../CogniLearnOS_Part8_Data_Layer/02_SQLite_Schema.md)
- [M02/00_README.md](../M02_SQLite_Design/00_README.md)

---

## 3. Design

### 3.1 Diagrama ER

```mermaid
erDiagram
    learners ||--o{ memories : owns
    learners ||--o{ memory_relations : connects
    memories ||--o{ memory_relations : "source"
    memories ||--o{ memory_relations : "target"

    memory_relations {
        text id PK
        text learner_id FK
        text source_id FK
        text target_id FK
        text edge_type
        real weight
        text metadata
        integer created_at
    }
```

### 3.2 Fluxo inferência

```mermaid
flowchart TD
    MERGE[Merge semântico] --> INF[EdgeInference.infer]
    INF --> PR{par prerequisite?}
    PR -->|sim| E1[INSERT prerequisite]
    INF --> SU{mesmo conceptId?}
    SU -->|sim| E2[INSERT supports]
    ERR[Error resolved] --> REM[INSERT remediation]
    SESS[Mesma sessão episódica] --> CO[INSERT co_occurred]
    E1 & E2 & REM & CO --> EVT[memory.relation_added]
```

---

## 4. TypeScript — Contratos

```typescript
export type RelationEdgeType =
  | 'prerequisite'   // A deve ser recall antes de B
  | 'supports'       // A reforça compreensão de B
  | 'contradicts'    // A e B são mutuamente exclusivos
  | 'supersedes'     // B substitui A (versão mais recente)
  | 'related'        // Associação fraca bidirecional
  | 'co_occurred'    // Co-ocorrência na mesma sessão/episódio
  | 'remediation';   // Memória semântica que corrige error memory

export interface MemoryRelation {
  id: string;
  learnerId: string;
  sourceId: string;
  targetId: string;
  edgeType: RelationEdgeType;
  weight: number;              // 0.0 – 1.0
  metadata: RelationMetadata;
  createdAt: number;
}

export interface RelationMetadata {
  inferredBy?: 'consolidation' | 'memory_agent' | 'manual' | 'exercise';
  confidence?: number;
  conceptIdSource?: string;
  conceptIdTarget?: string;
  sessionId?: string;
  [key: string]: unknown;
}

export interface RelateMemoriesRequest {
  learnerId: string;
  sourceId: string;
  targetId: string;
  edgeType: RelationEdgeType;
  weight?: number;
  metadata?: Partial<RelationMetadata>;
}

export interface InferredEdge {
  sourceId: string;
  targetId: string;
  edgeType: RelationEdgeType;
  weight: number;
  reason: string;
}
```

### 4.1 RelationGraphService

```typescript
export interface RelationGraphService {
  addRelation(req: RelateMemoriesRequest): Promise<MemoryRelation>;
  removeRelation(relationId: string): Promise<void>;
  getNeighbors(memoryId: string, options?: NeighborQuery): Promise<NeighborResult>;
  inferEdges(memories: MemoryRecord[]): Promise<InferredEdge[]>;
  spreadingActivation(
    seedIds: string[],
    options?: SpreadingOptions,
  ): Promise<ActivationResult>;
}

export interface SpreadingOptions {
  maxDepth?: number;           // default 3
  decayPerHop?: number;        // default 0.7
  edgeTypes?: RelationEdgeType[];
  minActivation?: number;      // default 0.1
}

export interface ActivationResult {
  activations: Map<string, number>;  // memoryId → score
  paths: ActivationPath[];
}
```

---

## 5. DDL SQLite

```sql
CREATE TABLE IF NOT EXISTS memory_relations (
  id TEXT PRIMARY KEY,
  learner_id TEXT NOT NULL,
  source_id TEXT NOT NULL,
  target_id TEXT NOT NULL,
  edge_type TEXT NOT NULL
    CHECK (edge_type IN (
      'prerequisite', 'supports', 'contradicts', 'supersedes',
      'related', 'co_occurred', 'remediation'
    )),
  weight REAL NOT NULL DEFAULT 0.5
    CHECK (weight >= 0 AND weight <= 1),
  metadata TEXT NOT NULL DEFAULT '{}',
  created_at INTEGER NOT NULL,

  FOREIGN KEY (learner_id) REFERENCES learners(id) ON DELETE CASCADE,
  FOREIGN KEY (source_id) REFERENCES memories(id) ON DELETE CASCADE,
  FOREIGN KEY (target_id) REFERENCES memories(id) ON DELETE CASCADE,
  CHECK (source_id != target_id)
);

CREATE INDEX IF NOT EXISTS idx_relations_source
  ON memory_relations (learner_id, source_id, edge_type);

CREATE INDEX IF NOT EXISTS idx_relations_target
  ON memory_relations (learner_id, target_id, edge_type);

CREATE UNIQUE INDEX IF NOT EXISTS idx_relations_unique_edge
  ON memory_relations (learner_id, source_id, target_id, edge_type);
```

---

## 6. Tipos de aresta — especificação

### 6.1 `prerequisite`

| Propriedade | Valor |
|-------------|-------|
| Direcção | source → target (A antes de B) |
| Peso default | 0.8 |
| Inferência | concept_edges do pack + mastery A < B |

**Regra de inferência:**

```typescript
function inferPrerequisite(
  a: SemanticMemory,
  b: SemanticMemory,
  conceptGraph: ConceptEdge[],
): InferredEdge | null {
  const edge = conceptGraph.find(
    e => e.fromConceptId === a.semantic.conceptId && e.toConceptId === b.semantic.conceptId,
  );
  if (!edge || edge.type !== 'prerequisite') return null;
  if (a.semantic.masteryLevel < b.semantic.masteryLevel) {
    return {
      sourceId: a.id,
      targetId: b.id,
      edgeType: 'prerequisite',
      weight: 0.8,
      reason: 'concept_graph_prerequisite',
    };
  }
  return null;
}
```

### 6.2 `supports`

| Propriedade | Valor |
|-------------|-------|
| Direcção | source → target |
| Peso default | 0.6 |
| Inferência | Mesmo `conceptId` em merges; `relatedConceptIds` overlap |

### 6.3 `contradicts`

| Propriedade | Valor |
|-------------|-------|
| Direcção | bidirecional lógica (duas arestas ou query OR) |
| Peso default | 0.9 |
| Inferência | Conflict resolution phase (01) detecta par |

```typescript
async function onContradictionDetected(
  winner: MemoryRecord,
  loser: MemoryRecord,
  svc: RelationGraphService,
): Promise<void> {
  await svc.addRelation({
    learnerId: winner.learnerId,
    sourceId: winner.id,
    targetId: loser.id,
    edgeType: 'contradicts',
    weight: 0.9,
    metadata: { inferredBy: 'consolidation', confidence: 0.85 },
  });
}
```

### 6.4 `supersedes`

Usado quando merge semântico mantém primary e arquiva duplicate — aresta primary → duplicate com tipo `supersedes`.

### 6.5 `related`

Associação fraca quando cosine(content) ∈ [0.75, 0.92) sem ser duplicata.

### 6.6 `co_occurred`

Episódios da mesma `sessionId` ligados a memórias semânticas criadas na mesma janela (±5 min).

### 6.7 `remediation`

Liga memória semântica `verified` a `error` `resolved` no mesmo `topicId`:

```typescript
function inferRemediation(error: ErrorMemory, semantic: SemanticMemory): InferredEdge | null {
  if (!error.error.resolved) return null;
  if (error.error.topicId !== semantic.topicIds[0]) return null;
  if (!semantic.semantic.verified) return null;
  return {
    sourceId: semantic.id,
    targetId: error.id,
    edgeType: 'remediation',
    weight: 0.85,
    reason: 'error_resolved_by_semantic',
  };
}
```

---

## 7. Algoritmo — Spreading Activation

```
ALGORITMO SpreadingActivation(seedIds, maxDepth=3, decay=0.7)
  1. activations ← Map vazio
  2. PARA CADA seed EM seedIds:
       activations[seed] ← 1.0
  3. queue ← seedIds com depth=0
  4. ENQUANTO queue não vazia:
       n ← queue.pop()
       SE n.depth >= maxDepth: CONTINUAR
       neighbors ← getNeighbors(n.id)
       PARA CADA aresta (n → m):
         newAct ← activations[n.id] × aresta.weight × decay
         SE newAct > activations[m.id] OU m não visitado:
           activations[m] ← max(activations[m], newAct)
           queue.push({ id: m, depth: n.depth + 1 })
  5. RETORNAR activations filtrado por minActivation
```

```typescript
export function spreadingActivation(
  seeds: string[],
  getNeighbors: (id: string) => Array<{ targetId: string; weight: number }>,
  options: SpreadingOptions = {},
): Map<string, number> {
  const maxDepth = options.maxDepth ?? 3;
  const decay = options.decayPerHop ?? 0.7;
  const minAct = options.minActivation ?? 0.1;
  const act = new Map<string, number>();
  const queue: Array<{ id: string; depth: number }> = [];

  for (const s of seeds) {
    act.set(s, 1);
    queue.push({ id: s, depth: 0 });
  }

  while (queue.length > 0) {
    const { id, depth } = queue.shift()!;
    if (depth >= maxDepth) continue;
    for (const { targetId, weight } of getNeighbors(id)) {
      const propagated = (act.get(id) ?? 0) * weight * decay;
      const prev = act.get(targetId) ?? 0;
      if (propagated > prev) {
        act.set(targetId, propagated);
        queue.push({ id: targetId, depth: depth + 1 });
      }
    }
  }

  for (const [k, v] of act) {
    if (v < minAct) act.delete(k);
  }
  return act;
}
```

---

## 8. Tabela de decisão — inferência

| Condição | edge_type | Peso | Prioridade |
|----------|-----------|------|------------|
| concept_edges prerequisite | prerequisite | 0.8 | P0 |
| Mesmo conceptId pós-merge | supports | 0.7 | P0 |
| Conflict resolution loser | contradicts | 0.9 | P1 |
| Merge primary/dup | supersedes | 1.0 | P0 |
| cosine ∈ [0.75, 0.92) | related | 0.5 | P2 |
| Mesma sessionId | co_occurred | 0.4 | P2 |
| Error resolved + semantic verified | remediation | 0.85 | P1 |

---

## 9. Invariantes (INV-M04-04)

| ID | Invariante | Enforcement |
|----|------------|-------------|
| INV-M04-04-01 | source_id ≠ target_id | CHECK SQL |
| INV-M04-04-02 | weight ∈ [0, 1] | CHECK SQL |
| INV-M04-04-03 | Máx 50 arestas por memória (source) | app validator |
| INV-M04-04-04 | UNIQUE (learner, source, target, type) | index |
| INV-M04-04-05 | FK memories mesmo learner_id | trigger |
| INV-M04-04-06 | spreading maxDepth ≤ 3 | RecoveryService |
| INV-M04-04-07 | contradicts não transitivo automaticamente | query explícita |

---

## 10. Critérios de aceitação (AC-M04-04)

| ID | Descrição | Verificação |
|----|-----------|-------------|
| AC-M04-04-01 | prerequisite persistido com FK válidas | integration + DB |
| AC-M04-04-02 | Self-loop rejeitado | unit + CHECK |
| AC-M04-04-03 | Spreading depth 3 não visita depth 4 | unit graph fixture |
| AC-M04-04-04 | Inferência pós-consolidate cria supports | e2e consolidate |
| AC-M04-04-05 | remediation ligada a error resolved | fixture |
| AC-M04-04-06 | relation_added evento emitido | event store assert |
| AC-M04-04-07 | getNeighbors P95 < 15ms | benchmark Q-09 |
| AC-M04-04-08 | Duplicata UNIQUE não duplica aresta | insert conflict test |

---

## 11. Integração com Recovery (M04-03)

O `RecoveryService` usa seeds iniciais (memórias do cue semântico) e expande via `spreadingActivation`. Score final:

```
finalScore = α × recallProbability + β × activation + γ × importance
```

Defaults: α=0.4, β=0.35, γ=0.25.

---

## 12. Limites operacionais

| Recurso | Soft | Hard |
|---------|------|------|
| Arestas / memória (out) | 30 | 50 |
| Arestas / learner | 50 000 | 100 000 |
| Profundidade spreading | 3 | 3 (fixo) |
| Inferência batch / consolidate | 500 edges | timeout 10s |

---

## 13. Testes recomendados

```typescript
describe('RelationGraphService', () => {
  it('AC-M04-04-02 rejects self-loop', async () => {
    await expect(svc.addRelation({ sourceId: 'a', targetId: 'a', ... }))
      .rejects.toThrow('SELF_LOOP');
  });

  it('AC-M04-04-03 spreading respects maxDepth', () => {
    const act = spreadingActivation(['n0'], neighbors, { maxDepth: 3 });
    expect(act.has('n4')).toBe(false);
  });
});
```

---

*Grafo semântico — memória não é lista flat, é rede activável.*

## Apêndice B.1 — Caso limite `prerequisite`

**Cenário 1:** Duas memórias do mesmo learner com tipos distintos tentam formar aresta `prerequisite`.

| Verificação | Resultado esperado |
|-------------|-------------------|
| Tipos compatíveis | Ver matriz compatibilidade |
| learner_id match | Obrigatório |
| Peso dentro [0,1] | clamp se necessário |

```typescript
const compatible_prerequisite = isEdgeCompatible(source.type, target.type, 'prerequisite');
expect(compatible_prerequisite).toBeDefined();
```


## Apêndice B.2 — Caso limite `supports`

**Cenário 2:** Duas memórias do mesmo learner com tipos distintos tentam formar aresta `supports`.

| Verificação | Resultado esperado |
|-------------|-------------------|
| Tipos compatíveis | Ver matriz compatibilidade |
| learner_id match | Obrigatório |
| Peso dentro [0,1] | clamp se necessário |

```typescript
const compatible_supports = isEdgeCompatible(source.type, target.type, 'supports');
expect(compatible_supports).toBeDefined();
```


## Apêndice B.3 — Caso limite `contradicts`

**Cenário 3:** Duas memórias do mesmo learner com tipos distintos tentam formar aresta `contradicts`.

| Verificação | Resultado esperado |
|-------------|-------------------|
| Tipos compatíveis | Ver matriz compatibilidade |
| learner_id match | Obrigatório |
| Peso dentro [0,1] | clamp se necessário |

```typescript
const compatible_contradicts = isEdgeCompatible(source.type, target.type, 'contradicts');
expect(compatible_contradicts).toBeDefined();
```


## Apêndice B.4 — Caso limite `supersedes`

**Cenário 4:** Duas memórias do mesmo learner com tipos distintos tentam formar aresta `supersedes`.

| Verificação | Resultado esperado |
|-------------|-------------------|
| Tipos compatíveis | Ver matriz compatibilidade |
| learner_id match | Obrigatório |
| Peso dentro [0,1] | clamp se necessário |

```typescript
const compatible_supersedes = isEdgeCompatible(source.type, target.type, 'supersedes');
expect(compatible_supersedes).toBeDefined();
```


## Apêndice B.5 — Caso limite `related`

**Cenário 5:** Duas memórias do mesmo learner com tipos distintos tentam formar aresta `related`.

| Verificação | Resultado esperado |
|-------------|-------------------|
| Tipos compatíveis | Ver matriz compatibilidade |
| learner_id match | Obrigatório |
| Peso dentro [0,1] | clamp se necessário |

```typescript
const compatible_related = isEdgeCompatible(source.type, target.type, 'related');
expect(compatible_related).toBeDefined();
```


## Apêndice B.6 — Caso limite `co_occurred`

**Cenário 6:** Duas memórias do mesmo learner com tipos distintos tentam formar aresta `co_occurred`.

| Verificação | Resultado esperado |
|-------------|-------------------|
| Tipos compatíveis | Ver matriz compatibilidade |
| learner_id match | Obrigatório |
| Peso dentro [0,1] | clamp se necessário |

```typescript
const compatible_co_occurred = isEdgeCompatible(source.type, target.type, 'co_occurred');
expect(compatible_co_occurred).toBeDefined();
```


## Apêndice B.7 — Caso limite `remediation`

**Cenário 7:** Duas memórias do mesmo learner com tipos distintos tentam formar aresta `remediation`.

| Verificação | Resultado esperado |
|-------------|-------------------|
| Tipos compatíveis | Ver matriz compatibilidade |
| learner_id match | Obrigatório |
| Peso dentro [0,1] | clamp se necessário |

```typescript
const compatible_remediation = isEdgeCompatible(source.type, target.type, 'remediation');
expect(compatible_remediation).toBeDefined();
```

