# Adaptive Difficulty

## Objetivo

Descrever o sistema de **dificuldade adaptativa** do CogniLearn OS, fundamentado na **Zona de Desenvolvimento Proximal (ZDP)** de Vygotsky: manter o aluno num intervalo onde o desafio é elevado mas alcançável com esforço.

## Princípio Pedagógico

```
Muito fácil          ZDP (óptimo)           Muito difícil
    │                    │                      │
    ▼                    ▼                      ▼
  tédio            flow / aprendizagem         frustração
  mastery↑         mastery↑ + engagement↑      mastery↓
  difficulty↑      difficulty estável          difficulty↓
```

O sistema regula `difficultyLevel ∈ [0.0, 1.0]` por conceito e por sessão.

## Variáveis de Controlo

| Variável | Escopo | Descrição |
|----------|--------|-----------|
| `sessionDifficulty` | Sessão | Nível global do plano (planner output) |
| `conceptDifficulty` | Conceito | Offset por mastery e error memory |
| `exerciseDifficulty` | Exercício | Valor concreto passado ao Examiner |
| `difficultyBias` | Perfil | Preferência do aluno (-1 a +1) |

## Mapeamento Mastery → Zona

| Mastery | Zona | `targetDifficulty` base | Acção |
|---------|------|---------------------------|-------|
| 0 – 39 | Abaixo do ZDP | 0.25 – 0.40 | Conteúdo guiado, hints generosos |
| 40 – 59 | Limite inferior ZDP | 0.40 – 0.55 | Prática estruturada |
| 60 – 79 | **ZDP central** | 0.55 – 0.75 | Desafio óptimo |
| 80 – 94 | Limite superior ZDP | 0.75 – 0.85 | Exercícios de consolidação |
| 95 – 100 | Acima do ZDP | 0.85 – 1.00 | Generalização, transferência |

### Fórmula Base

```
targetDifficulty(concept) =
    0.3 + 0.5 × (mastery / 100) + difficultyBias × 0.1
```

Clamp para `[0.15, 0.95]` antes de ajustes dinâmicos.

## Controlador Adaptativo (Feedback Loop)

Após cada exercício avaliado:

```mermaid
flowchart TD
    A[Resultado exercício] --> B{Correct?}
    B -->|Sim| C{Latency OK?}
    B -->|Não| F[Decrease difficulty]
    C -->|Sim| D{Streak >= 3?}
    C -->|Não| E[Hold difficulty]
    D -->|Sim| G[Increase difficulty]
    D -->|Não| E
    F --> H[Apply delta]
    G --> H
    E --> H
    H --> I[Next exercise]
```

### Regras de Ajuste

| Condição | Delta `exerciseDifficulty` |
|----------|---------------------------|
| 3 acertos consecutivos, latency < 1.2× baseline | +0.08 |
| 2 acertos consecutivos | +0.04 |
| 1 erro após streak | -0.06 |
| 2 erros consecutivos | -0.12 |
| 3 erros consecutivos | -0.18 + activar hint mode |
| Acerto com latency > 2× baseline | 0 (não aumentar) |

**Limites por sessão:** `sessionDifficulty` não varia mais de ±0.25 em relação ao valor inicial do planner.

## Zonas por Fase de Sessão

| Fase | Offset vs. target | Rationale |
|------|-------------------|-----------|
| Warm-up | -0.15 | Activar sem stress |
| Lesson | -0.10 | Exposição — não avaliativo |
| Practice | 0.00 | ZDP nominal |
| Evaluation | +0.10 | Verificação real |
| Reflection | N/A | Sem exercícios |

```
exerciseDifficulty = clamp(
    targetDifficulty(concept) + phaseOffset + streakAdjustment,
    0.1,
    1.0
)
```

## Dimensões de Dificuldade no Examiner

A dificuldade numérica traduz-se em parâmetros de geração:

| Parâmetro | Baixa (0.2) | Média (0.5) | Alta (0.8) |
|-----------|-------------|-------------|------------|
| Distractors MCQ | 2 óbvios | 3 plausíveis | 4 subtis |
| Vocabulário | Frequente | Intermédio | Raro/idiomático |
| Comprimento prompt | Curto | Médio | Longo |
| Hints disponíveis | 3 | 2 | 0 |
| Rubrica avaliação | Leniente | Standard | Estrita |
| Contexto RAG | Chunk único | Múltiplos | Inferência cruzada |

## Error Memory e Dificuldade

Conceitos com error memory activa (Parte 4):

```
effectiveDifficulty = targetDifficulty - 0.15   // reforço antes de subir
```

Após 2 acertos consecutivos em exercícios de discriminação (aresta `contrasts`):

```
errorMemoryDecay → difficulty retorna ao target normal
```

## Frustração e Twin

O Digital Twin expõe `frustrationTolerance` (0–1):

| Tolerância | Comportamento |
|------------|---------------|
| Baixa (< 0.3) | Delta negativo × 1.3; hints mais cedo |
| Média | Comportamento default |
| Alta (> 0.7) | Delta negativo × 0.8; mantém desafio |

Sinal de frustração implícito: 3 aborts de exercício ou tempo > 5 min sem submissão → `frustrationEvent` → -0.10 difficulty.

## Scaffolding Automático

Quando `exerciseDifficulty < 0.35` ou 2 erros consecutivos:

1. **Hint nível 1:** pista lexical.
2. **Hint nível 2:** estrutura da resposta.
3. **Hint nível 3:** resposta parcial (fill blank pré-preenchido 50%).

Hints reduzem peso no mastery (phaseWeight × 0.5) — incentiva tentativa sem ajuda.

## Dificuldade Multi-Conceito

Sessões com múltiplos conceitos usam média ponderada:

```
sessionTarget = Σ (importance(c) × targetDifficulty(c)) / Σ importance(c)
```

Conceito com mastery muito baixo (< 30) puxa a sessão para baixo (mínimo floor 0.25).

## Modo Exam Prep

Override temporário:

```
targetDifficulty = max(targetDifficulty, 0.65)
floor = 0.55    // não desce abaixo durante sessão
```

## Persistência

| Campo | Tabela | Descrição |
|-------|--------|-----------|
| `lastDifficulty` | `mastery_records` | Último nível por conceito |
| `difficultyHistory` | `mastery_history` | Série temporal |
| `sessionDifficultyCurve` | `session_analytics` | Array por exercício |

## Métricas de Efectividade

| KPI | Target |
|-----|--------|
| Taxa de acerto em Practice | 65–80% |
| Taxa de acerto em Evaluation | 55–70% |
| Abort rate por dificuldade alta | < 5% |
| Tempo médio por exercício | Estável ±20% |

Analytics-engine calcula estes KPIs (Parte 9).

## API Interna

```typescript
interface DifficultyController {
  getTargetDifficulty(conceptId: string, context: DifficultyContext): number;
  adjustAfterAttempt(attempt: AttemptResult): DifficultyAdjustment;
  getExerciseParams(difficulty: number): ExerciseGenerationParams;
}

interface DifficultyAdjustment {
  previous: number;
  next: number;
  reason: AdjustmentReason;
  scaffoldingLevel?: 0 | 1 | 2 | 3;
}

type AdjustmentReason =
  | 'streak_bonus'
  | 'error_penalty'
  | 'latency_hold'
  | 'frustration_guard'
  | 'error_memory_reinforcement'
  | 'phase_offset';
```

## Cenários de Exemplo

### Aluno com mastery 72, Practice

```
targetDifficulty = 0.3 + 0.5 × 0.72 = 0.66
phaseOffset = 0
→ exerciseDifficulty ≈ 0.66
```

Após 3 acertos rápidos: `0.66 + 0.08 = 0.74` (ainda no ZDP superior).

### Aluno com mastery 45, 2 erros

```
target = 0.525
após 2 erros: 0.525 - 0.12 = 0.405
+ scaffolding hint nível 1
```

### Aluno avançado mastery 92

```
target = 0.76 + bias
evaluation: 0.86 — exercícios de transferência e paráfrase
```

## Referências

- Mastery como input: **04_Mastery_Score**
- Geração de exercícios: **06_Exercise_Generator**
- Planner define `difficultyLevel` inicial: **02_Lesson_Planner**
- API pública: **10_Learning_API**

---

*A dificuldade adaptativa mantém o aluno na zona de desenvolvimento proximal — desafiado o suficiente para crescer, apoiado o suficiente para não desistir.*
