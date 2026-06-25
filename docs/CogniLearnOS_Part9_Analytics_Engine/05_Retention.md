# Retenção — Curvas e Métricas

## Objetivo

Especificar como o Analytics Engine modela **retenção de conhecimento** ao longo do tempo: curvas de forgetting, integração com SM-2, taxas de recall e visualizações para o aprendiz.

## Fundamento Pedagógico

A retenção no CogniLearn OS baseia-se em:

1. **Curva de esquecimento de Ebbinghaus** — probabilidade de recall decresce sem revisão
2. **Spaced Repetition (SM-2)** — intervalos optimizados pelo Memory Engine
3. **Mastery como proxy** — score estável implica retenção efectiva

O Analytics Engine **mede** retenção; o Memory Engine **schedula** revisões.

## Modelo Conceitual

```
                    Retenção alta
                         │
    Revisão ●────────────┼────────● Revisão
              ╲          │        ╱
               ╲         │       ╱
                ╲        │      ╱
                 ╲_______│_____╱  ← curva de decaimento
                         │
                         └────────────────▶ Tempo
```

## Tipos de Curvas

| Tipo | Âmbito | Uso |
|------|--------|-----|
| **Por conceito** | `conceptId` | Detalhe pedagógico |
| **Agregada** | Learner global | Dashboard progresso |
| **Por domínio** | Agrupamento temático | Relatórios |
| **Cohort simulada** | Pack completo | Benchmark interno |

## Dados — retention_snapshots

```sql
CREATE TABLE retention_snapshots (
  id TEXT PRIMARY KEY,
  learner_id TEXT NOT NULL,
  concept_id TEXT,
  snapshot_date TEXT NOT NULL,
  retention_probability REAL NOT NULL,
  reviews_completed INTEGER NOT NULL,
  reviews_due INTEGER NOT NULL,
  avg_recall_quality REAL,
  decay_model TEXT NOT NULL DEFAULT 'exponential',
  metadata_json TEXT,
  UNIQUE(learner_id, concept_id, snapshot_date)
);
```

## Cálculo da Probabilidade de Retenção

### Modelo exponencial simplificado (MVP)

```
R(t) = R₀ × e^(-λ × Δt)

Onde:
  R₀ = mastery_score no momento da última revisão bem-sucedida
  λ  = decay_rate do conceito (default 0.15/dia, ajustado por SM-2)
  Δt = dias desde última revisão ou prática efectiva
```

### Ajuste por qualidade SM-2

| Quality (0–5) | Factor λ |
|---------------|----------|
| 0–2 | λ × 1.5 (decai mais rápido) |
| 3 | λ × 1.0 |
| 4–5 | λ × 0.7 (decai mais devagar) |

### Retenção observada vs. prevista

```
observed_retention = successful_recalls / recall_attempts

successful_recall = review WHERE post_mastery ≥ pre_mastery - 0.05
```

Comparação exposta na UI como "Previsto vs Real".

## Eventos Relevantes

| Evento | Impacto na retenção |
|--------|---------------------|
| `ReviewCompleted` | Actualiza R₀, recalcula curva |
| `AttemptRecorded` (correct) | Boost temporário em R(t) |
| `MasteryUpdated` | Ajusta baseline |
| `MemoryConsolidated` | Pode arquivar conceitos inactivos |

### Schema ReviewCompleted (analytics)

```typescript
interface ReviewCompletedPayload {
  learnerId: string;
  conceptId: string;
  reviewId: string;
  scheduledAt: string;
  completedAt: string;
  quality: number; // 0-5 SM-2
  preMastery: number;
  postMastery: number;
  intervalDays: number;
  nextReviewAt: string;
}
```

## Curva Agregada do Aprendiz

```typescript
interface RetentionCurve {
  learnerId: string;
  conceptId?: string; // null = agregada
  generatedAt: string;
  points: Array<{
    dayOffset: number;      // dias desde referência
    predictedRetention: number;
    observedRetention?: number;
    confidenceInterval?: [number, number];
  }>;
  summary: {
    currentRetention: number;
    halfLifeDays: number;   // dias até R(t) = 0.5
    reviewsOnTime: number;
    reviewsOverdue: number;
  };
}
```

### Cálculo half-life

```
half_life = ln(2) / λ
```

## Visualizações

### Gráfico de curva (Progress Dashboard)

- Linha sólida: retenção prevista
- Pontos: observações em revisões
- Zona sombreada: intervalo de confiança (P1)
- Linha horizontal em 0.5: half-life reference

### Indicador de saúde de retenção

| Retenção média | Cor | Mensagem |
|----------------|-----|----------|
| ≥ 75% | Verde | "Excelente retenção!" |
| 50–74% | Amarelo | "Revisa mais frequentemente" |
| < 50% | Vermelho | "Risco de esquecimento — agenda revisões" |

### Calendário de revisões

Integração com Memory Engine review queue:

```
┌─────────────────────────────────┐
│  Revisões esta semana           │
│  Seg ░░  Ter ██  Qua ░░         │
│  Qui ██  Sex ░░  Sáb ░░  Dom ░░ │
│  ██ = revisões concluídas       │
└─────────────────────────────────┘
```

## KPI-RETENTION-RATE (resumo)

Ver [02_KPIs.md](./02_KPIs.md) para fórmula completa.

Métricas derivadas:

| Métrica | Fórmula |
|---------|---------|
| On-time rate | `reviews_on_time / reviews_due` |
| Overdue backlog | `count(reviews WHERE due_at < now AND status = active)` |
| Average recall quality | `avg(quality)` em reviews do período |

## Pipeline de Actualização

```mermaid
flowchart TD
    A[ReviewCompleted] --> B[Actualizar R₀ e λ]
    B --> C[Gerar pontos de curva +30 dias]
    C --> D[UPSERT retention_snapshots]
    D --> E[Recalcular KPI-RETENTION-RATE]

    F[Cron diário] --> G[Decrementar R previsto por conceito activo]
    G --> D
```

### Job diário (local)

Executado no primeiro arranque do dia ou via background task:

1. Para cada conceito com mastery > 0 e última actividade < 90 dias
2. Projectar `R(t)` para hoje
3. Persistir snapshot
4. Se `R(t) < 0.4` e sem revisão agendada → emitir `RetentionRiskDetected` (interno)

## Integração com Recommendations

Conceitos com `R(t) < 0.5` e revisão overdue entram na **fila prioritária** do motor de recomendações (doc 06).

## Limitações MVP

| Limitação | Mitigação futura |
|-----------|------------------|
| Modelo exponencial simples | BKT completo ou ML local |
| Sem intervalo de confiança | Bootstrap em dados suficientes |
| λ global por tipo de conceito | λ personalizado por learner |

## Privacidade

Curvas de retenção são **100% locais**. Não incluem conteúdo de respostas — apenas IDs de conceito e scores numéricos.

## Testes

| Teste | Caso |
|-------|------|
| Unit | R(t) decresce monotonicamente sem revisão |
| Unit | Quality 5 reduz λ vs quality 1 |
| Unit | Half-life calculado correctamente |
| Integration | 3 reviews → observed_retention coerente |
| E2E | Gráfico renderiza com dados de seed |

## Referências

- SM-2: Parte 4 — `08_Review_Strategy.md`
- KPIs: [02_KPIs.md](./02_KPIs.md)
- Recomendações: [06_Recommendations.md](./06_Recommendations.md)
