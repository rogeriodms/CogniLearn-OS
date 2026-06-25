# Memória Semântica

## Objetivo

Especificar o tipo **semantic** do Memory Engine: factos, conceitos e relações de conhecimento que o aluno demonstrou possuir ou estar a aprender.

## Definição

Memória semântica armazena **conhecimento declarativo atemporal** — não quando aprendeu, mas o que sabe. É a base para personalização do Teacher e calibração do Examiner.

### Exemplos

| Facto semântico | Importance |
|-----------------|------------|
| "Compreende que fotossíntese converte luz em energia química" | 0.8 |
| "Domina resolução de equações lineares com uma incógnita" | 0.85 |
| "Conhece a fórmula da área do círculo (πr²)" | 0.7 |
| "Sabe que mitose produz células geneticamente idênticas" | 0.75 |
| "Está a aprender conjugação de verbos irregulares em inglês" | 0.6 |

## Schema TypeScript

```typescript
interface SemanticMemory extends MemoryRecordBase {
  type: 'semantic';

  semantic: {
    conceptId?: string;          // FK knowledge graph (Parte 5)
    factType: SemanticFactType;
    masteryLevel: number;        // 0.0–1.0 estimativa de domínio deste facto
    verified: boolean;           // confirmado por exercício vs inferido
    verificationCount: number;
    lastVerifiedAt?: Date;
    relatedConceptIds: string[];
    domain: string;              // ex: "mathematics", "biology"
  };

  metadata: SemanticMetadata;
}

type SemanticFactType =
  | 'definition'       // "X é Y"
  | 'relation'         // "X relação Y"
  | 'procedure_fact'   // "Para fazer X, usa-se Y" (declarativo, não hábito)
  | 'example'          // "Exemplo de X é Y"
  | 'rule'             // "Regra: quando X, então Y"
  | 'vocabulary'       // termo + significado
  | 'in_progress';     // aprendizagem parcial

interface SemanticMetadata {
  knowledgePackId?: string;
  exerciseIds?: string[];      // exercícios que confirmaram
  sourceQuote?: string;        // trecho RAG que suporta
  language?: string;
  [key: string]: unknown;
}
```

## Schema SQLite

Utiliza tabela `memories` com `type = 'semantic'`.

### metadata JSON

```json
{
  "semantic": {
    "conceptId": "bio-photosynthesis-energy",
    "factType": "definition",
    "masteryLevel": 0.8,
    "verified": true,
    "verificationCount": 3,
    "lastVerifiedAt": "2026-06-25T14:30:00Z",
    "relatedConceptIds": ["bio-chlorophyll", "bio-glucose"],
    "domain": "biology"
  },
  "knowledgePackId": "en-science-basics-v1"
}
```

### Índices adicionais

```sql
CREATE INDEX idx_memories_semantic_concept
  ON memories (learner_id, type, json_extract(metadata, '$.semantic.conceptId'))
  WHERE type = 'semantic';

CREATE INDEX idx_memories_semantic_domain
  ON memories (learner_id, type, json_extract(metadata, '$.semantic.domain'))
  WHERE type = 'semantic';

CREATE INDEX idx_memories_semantic_mastery
  ON memories (learner_id, type, json_extract(metadata, '$.semantic.masteryLevel'))
  WHERE type = 'semantic';
```

## Criação

### Fontes

| Fonte | factType típico | verified |
|-------|-----------------|----------|
| Exercise correct (score ≥ 0.8) | rule, definition | true |
| Reflection strengths | definition, relation | false |
| Memory Agent | any | false |
| Onboarding diagnostic | definition | true |
| Teacher explicit confirmation | any | false |

### Exemplo Memory Agent

```json
{
  "type": "semantic",
  "content": "Student understands that chlorophyll absorbs red and blue light wavelengths",
  "topicIds": ["bio-photosynthesis", "bio-chlorophyll"],
  "importance": 0.75,
  "confidence": 0.8,
  "metadata": {
    "semantic": {
      "factType": "definition",
      "masteryLevel": 0.75,
      "verified": false,
      "verificationCount": 0,
      "relatedConceptIds": ["bio-light-spectrum"],
      "domain": "biology"
    }
  }
}
```

## Mastery Level

Estimativa de domínio **deste facto específico** (distinto do mastery global do Twin por tópico):

```typescript
function updateSemanticMastery(
  memory: SemanticMemory,
  exerciseScore: number
): SemanticMemory {
  const alpha = 0.3;  // learning rate
  memory.semantic.masteryLevel =
    memory.semantic.masteryLevel * (1 - alpha) + exerciseScore * alpha;

  if (exerciseScore >= 0.8) {
    memory.semantic.verified = true;
    memory.semantic.verificationCount += 1;
    memory.semantic.lastVerifiedAt = new Date();
    memory.confidence = Math.min(0.98, memory.confidence + 0.05);
  }

  return memory;
}
```

## Importance

| Condição | Importance |
|----------|------------|
| verified + masteryLevel ≥ 0.8 | 0.8–0.9 |
| in_progress | 0.5–0.65 |
| inferred (não verified) | 0.4–0.6 |
| Pré-requisito de tópico ativo | +0.1 boost |

## Decay

| Parâmetro | Valor |
|-----------|-------|
| decayRate default | 0.01 / dia |
| Half-life | ~70 dias |
| Verified facts | decayRate × 0.5 |
| masteryLevel < 0.3 | decayRate × 1.5 (esquece mais rápido) |

## Consolidação

### Deduplicação semântica

Critérios para duplicata:
- Mesmo `conceptId` (se presente)
- OU cosine similarity content > 0.92
- OU mesmo `topicIds[0]` + `factType` + overlap lexical > 80%

### Merge de factos similares

```typescript
function mergeSemanticMemories(a: SemanticMemory, b: SemanticMemory): SemanticMemory {
  return {
    ...a,
    content: selectRicherContent(a.content, b.content),
    importance: Math.max(a.importance, b.importance),
    confidence: Math.max(a.confidence, b.confidence),
    semantic: {
      ...a.semantic,
      masteryLevel: Math.max(a.semantic.masteryLevel, b.semantic.masteryLevel),
      verified: a.semantic.verified || b.semantic.verified,
      verificationCount: a.semantic.verificationCount + b.semantic.verificationCount,
      relatedConceptIds: [...new Set([...a.semantic.relatedConceptIds, ...b.semantic.relatedConceptIds])],
    },
    updatedAt: new Date(),
  };
}
```

### Conflito de factos

Se dois factos semânticos sobre o mesmo conceito contradizem-se:
1. Preferir `verified: true`
2. Preferir maior `verificationCount`
3. Se empate: marcar ambos `confidence -= 0.2`; criar Error memory para investigação

## Consultas

### Por tópico

```typescript
async function getSemanticByTopic(
  learnerId: string,
  topicId: string,
  minMastery: number = 0.0
): Promise<SemanticMemory[]> {
  return memoryRepo.find({
    learnerId,
    type: 'semantic',
    topicIds: { contains: topicId },
    metadataFilter: { 'semantic.masteryLevel': { gte: minMastery } },
    status: 'active',
  });
}
```

### Gaps de conhecimento

```typescript
async function getKnowledgeGaps(
  learnerId: string,
  requiredConceptIds: string[]
): Promise<string[]> {
  const known = await memoryRepo.find({
    learnerId,
    type: 'semantic',
    metadataFilter: { 'semantic.masteryLevel': { gte: 0.7 } },
  });
  const knownIds = new Set(known.map(m => m.semantic.conceptId).filter(Boolean));
  return requiredConceptIds.filter(id => !knownIds.has(id));
}
```

### Similarity search

```typescript
async function searchSemantic(
  learnerId: string,
  queryEmbedding: Float32Array,
  topK: number = 10
): Promise<SemanticMemory[]> {
  const candidates = await memoryRepo.findActiveByLearner(learnerId, 'semantic');
  return rankByCosineSimilarity(candidates, queryEmbedding, topK);
}
```

## Uso em Prompts

```
KNOWN FACTS (semantic):
- [0.85] Masters linear equation solving (verified ×3)
- [0.60] Learning photosynthesis energy conversion (in progress)
- [0.75] Knows circle area formula πr² (verified)
```

Teacher adapta profundidade: não re-explicar factos com masteryLevel ≥ 0.8 verified.

## Relação com Knowledge Graph (Parte 5)

```
Knowledge Graph node (conceptId)
        │
        ▼
SemanticMemory (masteryLevel per learner)
        │
        ▼
Digital Twin.mastery[topicId]  (agregado)
```

## Relação com RAG (Parte 6)

- `sourceQuote` em metadata liga facto ao chunk RAG original
- Factos não verified com sourceQuote podem ser promovidos após exercício
- RAG fornece ground truth; semântica regista o que o **aluno** demonstrou saber

## Validação Zod

```typescript
const SemanticMemorySchema = z.object({
  type: z.literal('semantic'),
  content: z.string().min(10).max(2000),
  topicIds: z.array(z.string()).min(1).max(10),
  importance: z.number().min(0).max(1),
  confidence: z.number().min(0).max(1),
  semantic: z.object({
    factType: z.enum([
      'definition', 'relation', 'procedure_fact', 'example',
      'rule', 'vocabulary', 'in_progress',
    ]),
    masteryLevel: z.number().min(0).max(1),
    verified: z.boolean(),
    domain: z.string().min(1),
    relatedConceptIds: z.array(z.string()).default([]),
  }),
});
```

## Testes

| Caso | Assert |
|------|--------|
| `exercise_correct_creates_semantic` | verified=true, masteryLevel≥0.7 |
| `merge_same_concept` | 1 memória, masteryLevel=max |
| `contradiction_lowers_confidence` | confidence reduzida |
| `gap_detection` | conceptId ausente retornado |
| `verified_slower_decay` | importance mantida após 30 dias |

## Próximo Documento

[04_Procedural_Memory.md](./04_Procedural_Memory.md) — hábitos e estratégias de estudo.
