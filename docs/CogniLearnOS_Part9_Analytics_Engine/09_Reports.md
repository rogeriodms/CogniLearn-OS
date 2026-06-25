# Relatórios — Exportação Local PDF

## Objetivo

Especificar a geração de **relatórios semanais e mensais** em PDF, produzidos e armazenados **localmente** no dispositivo, sem envio automático a servidores.

## Escopo MVP

| Tipo | Prioridade | RF-009 |
|------|------------|--------|
| Relatório semanal | P0 | Parcial |
| Relatório mensal | P1 | Parcial |
| Export JSON | P0 | AC-RF001-04 (perfil); analytics P1 |
| Agendamento automático | P2 | — |

> RF-009 menciona "Export de relatório em PDF/JSON (P1)" — semanal é P0 no roadmap de UX; mensal P1.

## Fluxo do Utilizador

```mermaid
sequenceDiagram
    actor User
    participant UI as Reports Screen
    participant AN as analytics-engine
    participant PDF as PdfRenderer
    participant FS as Local Filesystem

    User->>UI: "Gerar relatório semanal"
    UI->>AN: generateReport({ type: 'weekly' })
    AN->>AN: aggregate KPIs + charts data
    AN->>PDF: render(ReportTemplate, data)
    PDF->>FS: save cognilearn-report-2026-W25.pdf
    AN-->>UI: ReportMetadata
    UI->>User: Preview + Share / Save
```

## Tipos de Relatório

### Relatório Semanal

| Atributo | Valor |
|----------|-------|
| Período | Segunda 00:00 → Domingo 23:59 (timezone local) |
| Nome ficheiro | `cognilearn-weekly-{YYYY}-W{WW}.pdf` |
| Páginas típicas | 2–4 |

### Relatório Mensal

| Atributo | Valor |
|----------|-------|
| Período | Dia 1 → último dia do mês |
| Nome ficheiro | `cognilearn-monthly-{YYYY}-{MM}.pdf` |
| Páginas típicas | 4–8 |

## Estrutura do PDF

### Página 1 — Capa e Resumo

```
┌─────────────────────────────────────┐
│         CogniLearn OS               │
│     Relatório Semanal               │
│     16 Jun – 22 Jun 2026            │
│                                     │
│  {displayName}                      │
├─────────────────────────────────────┤
│  RESUMO                             │
│  • Tempo de estudo: 142 min         │
│  • Sessões: 5                       │
│  • Streak: 12 dias                  │
│  • Mastery global: 67% (▲ +3%)      │
│  • Taxa de acerto: 78%              │
│  • Índice de confiança: 72          │
└─────────────────────────────────────┘
```

### Página 2 — Gráficos

| Gráfico | Fonte |
|---------|-------|
| Tempo de estudo diário | `daily_aggregates` |
| Evolução mastery global | `mastery_timeline` downsampled |
| Taxa de acerto por dia | `daily_aggregates` |

### Página 3 — Detalhe Pedagógico

| Secção | Conteúdo |
|--------|----------|
| Conceitos dominados | Lista com data de conquista |
| Top melhorias | 5 conceitos com maior delta |
| Lacunas | Top 5 gaps actuais |
| Revisões | On-time rate, overdue count |

### Página 4 — Narrativa (opcional P1)

Texto gerado localmente pelo Analytics/Motivation Agent:

> "Esta semana dedicaste 142 minutos ao inglês, superando a tua meta em 12%. O teu mastery em irregular verbs subiu 15 pontos..."

**Nota:** Narrativa usa LLM local; utilizador pode desactivar em Settings.

## Modelo de Dados

```typescript
type ReportType = 'weekly' | 'monthly' | 'custom';

interface ReportRequest {
  learnerId: string;
  type: ReportType;
  periodStart?: string;  // ISO date — obrigatório se custom
  periodEnd?: string;
  options: {
    includeNarrative: boolean;
    includeCharts: boolean;
    locale: string;      // default 'pt-PT'
  };
}

interface ReportMetadata {
  id: string;
  learnerId: string;
  type: ReportType;
  periodStart: string;
  periodEnd: string;
  filePath: string;
  fileSizeBytes: number;
  pageCount: number;
  generatedAt: string;
  checksum: string;      // SHA-256 do PDF
}
```

## Template Engine

```typescript
interface ReportTemplateData {
  header: {
    title: string;
    subtitle: string;
    learnerName: string;
    periodLabel: string;
    generatedAt: string;
  };
  summary: DashboardDto['summary'];
  charts: {
    studyTime: ChartImageData | ChartSvgData;
    mastery: ChartImageData | ChartSvgData;
    accuracy: ChartImageData | ChartSvgData;
  };
  tables: {
    conceptsMastered: TableRow[];
    topImprovements: TableRow[];
    gaps: TableRow[];
    reviews: TableRow[];
  };
  narrative?: string;
  footer: {
    appVersion: string;
    privacyNotice: string;
  };
}
```

### Renderização

| Plataforma | Biblioteca sugerida |
|------------|---------------------|
| React Native | `react-native-pdf-lib` ou `expo-print` |
| Charts → imagem | `react-native-svg` → PNG embarcado |

```typescript
class LocalPdfReportRenderer implements IReportRenderer {
  async render(template: ReportTemplateData): Promise<Uint8Array> {
    const doc = PDFDocument.create();
    await this.addCoverPage(doc, template.header);
    await this.addSummaryPage(doc, template.summary);
    if (template.charts) await this.addChartsPage(doc, template.charts);
    await this.addTablesPage(doc, template.tables);
    if (template.narrative) await this.addNarrativePage(doc, template.narrative);
    await this.addFooter(doc, template.footer);
    return doc.save();
  }
}
```

## Persistência de Metadados

```sql
CREATE TABLE generated_reports (
  id TEXT PRIMARY KEY,
  learner_id TEXT NOT NULL,
  report_type TEXT NOT NULL,
  period_start TEXT NOT NULL,
  period_end TEXT NOT NULL,
  file_path TEXT NOT NULL,
  file_size_bytes INTEGER NOT NULL,
  page_count INTEGER NOT NULL,
  generated_at TEXT NOT NULL,
  checksum TEXT NOT NULL
);
```

Ficheiro PDF em: `{appDocuments}/reports/{filename}.pdf`

## Ecrã de Relatórios (UI)

```
┌─────────────────────────────────────┐
│  Relatórios                    [←]  │
├─────────────────────────────────────┤
│  [Gerar relatório semanal]          │
│  [Gerar relatório mensal]           │
├─────────────────────────────────────┤
│  Histórico                          │
│  📄 Semanal 16-22 Jun    245 KB  ⋮  │
│  📄 Mensal Maio 2026     512 KB  ⋮  │
└─────────────────────────────────────┘
```

Acções no menu ⋮: Pré-visualizar, Partilhar, Eliminar.

## Geração em Background

| Cenário | Comportamento |
|---------|---------------|
| Geração manual | Loading overlay; cancelável |
| Pós-sessão (P2) | Notificação local "Relatório semanal pronto" |
| Low battery | Adiar se < 15% |

Target: geração < 10s em hardware recomendado.

## Localização

| Elemento | pt-PT | en (futuro) |
|----------|-------|-------------|
| Títulos de secção | ✅ MVP | P2 |
| Formato de datas | `dd MMM yyyy` | locale-aware |
| Separador decimal | `,` | locale-aware |

## Privacidade

- PDF não contém IDs internos de eventos
- Sem links externos
- Share sheet é acção explícita do utilizador
- Eliminar relatório apaga ficheiro + row em `generated_reports`

Ver [08_Privacy.md](./08_Privacy.md).

## Erros

| Erro | UX |
|------|-----|
| Período sem dados | "Sem actividade suficiente para relatório" |
| Falha de escrita | "Espaço insuficiente" + tamanho necessário |
| Corrupção | Regenerar a partir de dados SQLite |

## Testes

| Teste | Verificação |
|-------|-------------|
| Unit | Template data completo para semana seed |
| Integration | PDF gerado com checksum válido |
| Integration | Metadados persistidos |
| E2E | Share sheet invocável (mock) |
| Visual | Snapshot PDF página 1 (opcional) |

## API

Ver `generateReport` em [10_Analytics_API.md](./10_Analytics_API.md).

## Referências

- Dashboard: [03_Dashboards.md](./03_Dashboards.md)
- KPIs: [02_KPIs.md](./02_KPIs.md)
- RF-009: Parte 1 — `05_Functional_Requirements.md`
