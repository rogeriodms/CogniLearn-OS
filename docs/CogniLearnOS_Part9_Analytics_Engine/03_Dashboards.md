# Dashboards — Vista do Aprendiz

## Objetivo

Especificar os **dashboards orientados ao aprendiz** no CogniLearn OS: estrutura de ecrãs, componentes visuais, estados, filtros de período e contratos de dados com a UI mobile.

## Princípios de Design

| Princípio | Implementação |
|-----------|---------------|
| Progresso visível | KPIs principais acima da dobra |
| Acção imediata | CTA "Continuar aprendizagem" sempre visível |
| Sem overwhelm | Máximo 6 widgets no dashboard principal |
| Offline-first | Dados de cache SQLite; sem skeleton infinito |
| Acessibilidade | Contraste WCAG AA; labels para screen readers |

## Ecrã Principal — Home Dashboard

O dashboard é o **ecrã default pós-autenticação** (RF-009, NFR-UX-002).

### Layout (mobile portrait)

```
┌─────────────────────────────────────┐
│  Olá, {displayName}          [⚙️]   │
├─────────────────────────────────────┤
│  ┌─────────────────────────────┐    │
│  │  🔥 Streak: 12 dias         │    │
│  │  Meta hoje: 25/40 min       │    │
│  └─────────────────────────────┘    │
│                                     │
│  ┌──────────┐  ┌──────────┐        │
│  │ Mastery  │  │ Confiança│        │
│  │   67%    │  │   72     │        │
│  │  ▲ +3%   │  │  estável │        │
│  └──────────┘  └──────────┘        │
│                                     │
│  Tempo de estudo (7 dias)           │
│  ▁▃▅▇▅▃▁  142 min total             │
│                                     │
│  ┌─────────────────────────────┐    │
│  │  ▶ Continuar: Unit 3 — Past  │    │
│  │     Tense                   │    │
│  └─────────────────────────────┘    │
│                                     │
│  Lacunas prioritárias               │
│  • Irregular verbs (42%)           │
│  • Prepositions of time (51%)       │
│  • Question formation (55%)         │
│                                     │
│  [Ver progresso completo →]         │
└─────────────────────────────────────┘
```

### Componentes

| Componente | ID | KPI / Fonte |
|------------|-----|-------------|
| `StreakBadge` | `dash-streak` | KPI-STREAK |
| `DailyGoalProgress` | `dash-daily-goal` | KPI-STUDY-TIME vs meta |
| `MasteryGauge` | `dash-mastery` | KPI-MASTERY-GLOBAL + growth |
| `ConfidenceGauge` | `dash-confidence` | KPI-CONFIDENCE-INDEX |
| `StudyTimeChart` | `dash-study-chart` | KPI-STUDY-TIME daily |
| `ContinueLearningCta` | `dash-cta` | planner-engine |
| `GapList` | `dash-gaps` | KPI-GAP-LIST |
| `PeriodFilter` | `dash-period` | 7d / 30d / all |

## Ecrã de Progresso — Progress Dashboard

Navegação: Home → "Ver progresso completo"

### Secções

| Secção | Conteúdo |
|--------|----------|
| Resumo | Mastery global, conceitos dominados, sessões totais |
| Mastery por conceito | Lista ordenável com sparklines |
| Curva de retenção | Gráfico agregado (ver doc 05) |
| Histórico de sessões | Timeline com score e duração |
| Exportar relatório | Link para doc 09 |

### Filtros

```typescript
type DashboardPeriod = '7d' | '30d' | '90d' | 'all';

interface DashboardFilters {
  period: DashboardPeriod;
  packId?: string;
  conceptDomain?: string;
}
```

| Período | Label UI | AC |
|---------|----------|-----|
| `7d` | Últimos 7 dias | AC-RF009-04 |
| `30d` | Últimos 30 dias | AC-RF009-04 |
| `90d` | Últimos 3 meses | P1 |
| `all` | Todo o tempo | AC-RF009-04 |

## Contrato de Dados — DashboardDto

```typescript
interface DashboardDto {
  learnerId: string;
  generatedAt: string;
  period: DashboardPeriod;
  greeting: {
    displayName: string;
    streak: StreakKpi;
    dailyGoal: {
      targetMinutes: number;
      completedMinutes: number;
      percentComplete: number;
    };
  };
  summary: {
    masteryGlobal: number;
    masteryGrowth: MasteryGrowthKpi;
    confidenceIndex: ConfidenceIndexKpi;
    studyTime: StudyTimeKpi;
    accuracy: number;
    sessionsCompleted: number;
    conceptsMastered: number;
  };
  continueLearning: {
    packId: string;
    packTitle: string;
    nextActivityId: string;
    nextActivityTitle: string;
    estimatedMinutes: number;
  } | null;
  gapList: Array<{
    conceptId: string;
    conceptTitle: string;
    masteryScore: number;
    packId: string;
  }>;
  charts: {
    studyTimeDaily: Array<{ date: string; minutes: number }>;
    masterySparkline: Array<{ date: string; score: number }>;
  };
}
```

## Estados da UI

### Loading

| Estado | Comportamento |
|--------|---------------|
| Initial load | Skeleton placeholders; cache stale-while-revalidate |
| Refresh pull | Indicador discreto no topo |
| Pós-sessão | Optimistic update de streak e study time |

### Empty states

| Cenário | Mensagem | CTA |
|---------|----------|-----|
| Primeiro arranque | "Começa a tua primeira sessão!" | Iniciar lição |
| Período sem dados | "Sem actividade neste período" | Alterar filtro |
| Pack não seleccionado | "Escolhe um Knowledge Pack" | Biblioteca |

### Error states

| Erro | UI |
|------|-----|
| SQLite indisponível | "Não foi possível carregar progresso" + retry |
| Dados inconsistentes | Rebuild silencioso + toast informativo |

## Performance (AC-RF009-01)

| Métrica | Target | Técnica |
|---------|--------|---------|
| Time to first paint | < 800ms | Cache `kpi_snapshots` |
| Time to interactive | < 2s | Lazy load charts |
| Re-render pós-filtro | < 300ms | Memoização + query key |

```typescript
// TanStack Query — apps/mobile
const { data, isLoading } = useQuery({
  queryKey: ['dashboard', learnerId, period],
  queryFn: () => analyticsService.getDashboard(learnerId, { period }),
  staleTime: 60_000,
  gcTime: 300_000,
});
```

## Navegação e Deep Links

| Rota | Parâmetros | Ecrã |
|------|------------|------|
| `/app/home` | — | Home Dashboard |
| `/app/progress` | `?period=30d` | Progress Dashboard |
| `/app/progress/concept/:id` | — | Detalhe de conceito |
| `/app/reports` | — | Lista de relatórios |

## Widgets Detalhados

### MasteryGauge

- Arco semicircular 0–100%
- Cor: vermelho (<40), amarelo (40–70), verde (>70)
- Delta vs período anterior com seta

### StudyTimeChart

- Barras diárias; linha de meta tracejada
- Tooltip com minutos exactos
- Acessibilidade: tabela alternativa oculta

### GapList

- Máximo 5 itens no home; link "ver todas"
- Tap navega para sessão focada no conceito (planner)

## Personalização por Persona

| Persona | Ênfase no dashboard |
|---------|---------------------|
| Ana (autodidata) | Streak + CTA continuar |
| Bruno (rotina) | Study time chart + metas |
| Carla (estudante) | Accuracy + gap list |
| David (packs) | Progresso por pack |

## Integração com Motivation Agent

O dashboard expõe `highlightMetrics` para o agente de motivação:

```typescript
interface DashboardHighlights {
  streakMilestone?: number;
  masteryMilestone?: number; // ex: primeiro conceito a 80%
  comebackAfterGap?: boolean; // retorno após >3 dias sem estudo
}
```

## Modo Offline

| Funcionalidade | Offline |
|----------------|---------|
| Ver dashboard | ✅ Dados locais |
| Alterar período | ✅ |
| Export PDF | ✅ |
| Sync cloud | ❌ Futuro |

## Testes

| Tipo | Caso |
|------|------|
| Unit | Mapper DashboardDto completo |
| Integration | Sessão simulada → dashboard actualizado |
| E2E | Dashboard render < 2s (Maestro) |
| E2E | Filtro 7d/30d/all (AC-RF009-04) |
| A11y | VoiceOver/TalkBack labels |

## Referências

- KPIs: [02_KPIs.md](./02_KPIs.md)
- UI mobile: Parte 7 — `05_Screens.md`
- API: [10_Analytics_API.md](./10_Analytics_API.md)
