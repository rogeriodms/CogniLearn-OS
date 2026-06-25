# Lesson Planner

## Objetivo

Documentar o **algoritmo de planeamento de lições** implementado no `planner-engine` e consumido pelo Learning Engine. O planner transforma um conjunto de sinais sobre o aluno num `ActivityPlan` executável dentro do time budget disponível.

## Posição no Pipeline

```
startSession(request)
       │
       ▼
┌──────────────────┐
│  PlannerEngine   │  ← este documento
│  .createPlan()   │
└────────┬─────────┘
         │ ActivityPlan
         ▼
┌──────────────────┐
│ SessionOrchestrator │
└──────────────────┘
```

O planner é **stateless**: recebe snapshot completo, devolve plano. Não mantém estado entre invocações.

## Inputs

### PlanRequest

| Campo | Tipo | Obrigatório | Descrição |
|-------|------|-------------|-----------|
| `learnerId` | string | Sim | Identificador do aluno |
| `packId` | string | Sim | Knowledge Pack activo |
| `goalIds` | string[] | Não | Metas a priorizar; vazio = meta implícita do pack |
| `timeBudgetMin` | number | Sim | Minutos disponíveis (15–120) |
| `masterySnapshot` | `Map<conceptId, number>` | Sim | Mastery 0–100 por conceito |
| `reviewQueue` | `ReviewItem[]` | Sim | Fila SM-2 do memory-engine |
| `errorConceptIds` | string[] | Não | Conceitos com error memory activa |
| `blockedConceptIds` | string[] | Não | Conceitos ainda bloqueados |
| `twinHints` | `TwinPlanningHints` | Não | Estilo preferido, tolerância à frustração |
| `difficultyBias` | number | Não | -1..+1 offset na curva adaptativa |
| `sessionType` | enum | Não | `standard` \| `review_only` \| `exam_prep` |

### ReviewItem (do memory-engine)

```typescript
interface ReviewItem {
  conceptId: string;
  priority: 'high' | 'medium' | 'low';
  dueAt: Date;
  intervalDays: number;
  easeFactor: number;
}
```

## Output: ActivityPlan

```typescript
interface ActivityPlan {
  planId: string;
  sessionId: string;
  packId: string;
  estimatedDurationMin: number;
  difficultyLevel: number;        // 0.0 – 1.0 normalizado
  targetConceptIds: string[];
  phases: PlannedPhase[];
  rationale: string;              // Para debug / reflection
  metadata: {
    reviewCount: number;
    newConceptCount: number;
    reinforcementCount: number;
    algorithmVersion: string;     // ex: "planner_v1.2.0"
  };
}

interface PlannedPhase {
  type: SessionPhaseType;
  durationMin: number;
  conceptIds: string[];
  exerciseCount?: number;
  style?: 'socratic' | 'direct' | 'interactive';
  format?: 'quiz' | 'freeform' | 'mixed';
  priority: number;               // Ordem de desempate
}
```

## Algoritmo — Visão Geral

O planeamento executa **cinco fases internas** em sequência:

```mermaid
flowchart TD
    A[1. Normalizar inputs] --> B[2. Construir candidatos]
    B --> C[3. Pontuar e ordenar]
    C --> D[4. Alocar time budget]
    D --> E[5. Montar fases da sessão]
    E --> F[ActivityPlan]
```

### Fase 1 — Normalização

1. Carrega `curriculum.json` do pack (Knowledge Graph).
2. Filtra conceitos **desbloqueados** (ver **03_Knowledge_Graph**).
3. Intersecta com conceitos relevantes às metas activas.
4. Expira itens da review queue com `dueAt > now + 7d` para prioridade baixa.
5. Calcula `globalMastery` = média ponderada por `importance` do grafo.

### Fase 2 — Construção de Candidatos

Três buckets de conceitos:

| Bucket | Critério de inclusão | Peso base |
|--------|----------------------|-----------|
| **Review** | Na fila SM-2 com `dueAt <= now` | 1.0 |
| **Reinforcement** | Mastery 40–79 OU error memory activa | 0.85 |
| **New** | Desbloqueado, mastery < 40 ou inexistente | 0.70 |

Conceitos com mastery ≥ 80 e sem revisão pendente são **excluídos** excepto em `exam_prep`.

### Fase 3 — Pontuação

Para cada candidato `c`:

```
score(c) =
    w_goal     × goalRelevance(c)
  + w_review   × reviewUrgency(c)
  + w_error    × errorSeverity(c)
  + w_gap      × prerequisiteGap(c)
  + w_novelty  × noveltyBonus(c)
  - w_fatigue  × recentExposure(c)
```

| Factor | Cálculo | Default |
|--------|---------|---------|
| `goalRelevance` | 1.0 se conceito ∈ meta activa; 0.3 se ancestral; 0.0 caso contrário | — |
| `reviewUrgency` | `1 - daysUntilDue / 7`, clamp 0–1 | — |
| `errorSeverity` | `errorCount × (1 - mastery/100)` | — |
| `prerequisiteGap` | Média de mastery dos filhos dependentes bloqueados | — |
| `noveltyBonus` | 1.0 se nunca praticado; decai com sessões recentes | — |
| `recentExposure` | 1.0 se praticado nas últimas 24h; 0.0 se > 7d | — |

**Pesos default (MVP):**

| Peso | Valor |
|------|-------|
| `w_goal` | 0.30 |
| `w_review` | 0.25 |
| `w_error` | 0.20 |
| `w_gap` | 0.10 |
| `w_novelty` | 0.10 |
| `w_fatigue` | 0.05 |

### Fase 4 — Alocação de Time Budget

Distribuição default por tipo de sessão `standard`:

| Fase sessão | % do budget | Mínimo | Máximo |
|-------------|-------------|--------|--------|
| Warm-up | 10% | 2 min | 5 min |
| Lesson | 25% | 5 min | 20 min |
| Practice | 35% | 8 min | 30 min |
| Evaluation | 15% | 3 min | 10 min |
| Reflection | 10% | 2 min | 8 min |
| Memory Update | 5% | 1 min | 3 min |

O tempo de Memory Update é reservado mas não conta para UX — executa em background.

**Regra de revisão obrigatória:** se `reviewQueue.length > 0` e pelo menos um item `dueAt <= now`, pelo menos **1 conceito de review** deve aparecer em Practice ou Evaluation.

### Fase 5 — Montagem de Fases

#### Warm-up

- 2–3 micro-exercícios de conceitos com mastery 60–90 (confiança rápida).
- Tipos leves: `multiple_choice`, `true_false` (se disponível).
- Objectivo: activar conhecimento prévio sem penalização forte.

#### Lesson

- 1–2 conceitos novos ou em reforço profundo.
- Ordenados por score; preferência por conceitos com todos os pré-requisitos ≥ 70.
- Estilo determinado por `twinHints.preferredStyle` ou heurística:
  - mastery médio < 50 → `direct`
  - mastery médio 50–75 → `interactive`
  - mastery médio > 75 → `socratic`

#### Practice

- Preenche com top-N conceitos por score até `exerciseCount` alvo.
- `exerciseCount = floor(practiceMin × 1.5)` — ~1.5 min por exercício.
- Mistura 60% reforço / 30% review / 10% novo (ajustável por `sessionType`).

#### Evaluation

- 3–5 exercícios dos conceitos tocados na sessão.
- Dificuldade ligeiramente superior à Practice (+0.1 em `difficultyLevel`).
- Sem hints; conta para mastery com peso total.

## Modos de Sessão

### `review_only`

- 80% budget em Practice + Evaluation.
- Apenas bucket Review + Reinforcement.
- Sem conceitos New.

### `exam_prep`

- Inclui conceitos com mastery ≥ 80.
- Evaluation alargada (25% budget).
- Dificuldade mínima 0.6.

## Integração com LLM (Planner Agent)

Quando `LLM_PLANNER_ENABLED=true`, o algoritmo determinístico produz um **plano candidato** que é enviado ao Planner Agent (Parte 3) para refinamento:

1. Determinístico gera `ActivityPlan` base.
2. Agent recebe twin, mastery, review queue.
3. Agent pode reordenar fases e ajustar `exerciseCount`.
4. Validador JSON rejeita planos inválidos → fallback determinístico.

**MVP default:** `LLM_PLANNER_ENABLED=false` — plano 100% determinístico.

## Validação do Plano

| Regra | Acção se violada |
|-------|------------------|
| `sum(phases.durationMin) <= timeBudgetMin + 5` | Escalar durações proporcionalmente |
| Pelo menos 1 conceito em Lesson ou Practice | Inserir top scored |
| `targetConceptIds` ⊆ conceitos desbloqueados | Remover inválidos |
| `difficultyLevel` ∈ [0, 1] | Clamp |
| Review obrigatória | Inserir conceito de review |

## Exemplo de Plano

**Input:** 45 min, meta "English A1 — Greetings", 2 reviews vencidas, mastery médio 55.

```json
{
  "estimatedDurationMin": 43,
  "difficultyLevel": 0.52,
  "targetConceptIds": ["greet-hello", "greet-goodbye", "intro-name"],
  "phases": [
    { "type": "warmup", "durationMin": 4, "conceptIds": ["greet-hello"], "exerciseCount": 2 },
    { "type": "lesson", "durationMin": 11, "conceptIds": ["intro-name"], "style": "interactive" },
    { "type": "practice", "durationMin": 15, "conceptIds": ["greet-hello", "greet-goodbye", "intro-name"], "exerciseCount": 8 },
    { "type": "evaluation", "durationMin": 7, "conceptIds": ["greet-hello", "intro-name"], "exerciseCount": 4, "format": "quiz" },
    { "type": "reflection", "durationMin": 4, "conceptIds": [] },
    { "type": "memory_update", "durationMin": 2, "conceptIds": [] }
  ],
  "rationale": "Priorizadas 2 revisões vencidas; conceito novo intro-name desbloqueado com greet-hello ≥ 72."
}
```

## Performance

| Operação | Target MVP |
|----------|------------|
| `createPlan()` determinístico | < 200 ms |
| Com LLM planner | < 15 s (timeout → fallback) |
| Memória | O(n) em conceitos do pack; packs MVP < 500 nós |

## Testes Recomendados

| Caso | Assert |
|------|--------|
| Fila de review vencida | ≥ 1 conceito review no plano |
| Todos bloqueados | Plano vazio + erro `NO_UNLOCKED_CONCEPTS` |
| Budget 15 min | Fases respeitam mínimos |
| Meta inalcançável | `goalRelevance` ainda prioriza ancestrais |
| Error memory alta | Conceito aparece em reinforcement |

## Referências

- Knowledge Graph e unlock: **03_Knowledge_Graph**
- Dificuldade por fase: **05_Adaptive_Difficulty**
- API pública: **10_Learning_API** (`PlannerPort`, `ActivityPlan`)

---

*O Lesson Planner equilibra revisão espaçada, novos conteúdos e reforço de erros — maximizando aprendizagem no tempo disponível.*
