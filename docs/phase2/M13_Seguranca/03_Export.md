# M13 — Exportação de Dados

> **Documento:** `03_Export.md`  
> **Implementação:** `packages/shared/src/infrastructure/export/`  
> **NFR:** NFR-SEC-003 (export e eliminação completos)

---

## 1. Objetivo e Escopo

Definir a **portabilidade de dados** do utilizador: exportação estruturada para JSON, CSV e PDF, bundles unificados GDPR (Art. 20), export parcial de memória/twin e fluxos de partilha **sem envio automático à rede**.

### Distinção Backup vs Export

| Aspecto | Backup ([02_Backup.md](./02_Backup.md)) | Export (este doc) |
|---------|----------------------------------------|-------------------|
| Propósito | Restaurar app intacta | Portabilidade, auditoria, GDPR |
| Formato | ZIP binário (DB + packs) | JSON/CSV/PDF legível |
| Restaurável | ✅ Sim | ⚠️ Parcial (memória JSON) |
| Embeddings | Incluídos na DB | Opcional (flag) |
| Público-alvo | Utilizador técnico | Utilizador + regulador |

---

## 2. Tipos de Export

```mermaid
flowchart LR
    subgraph ExportTypes
        FULL[Full GDPR Bundle]
        MEM[Memory Export]
        ANA[Analytics Export]
        MAST[Mastery Report]
        PACK[Pack Manifest]
    end

    UI[SCR-019 Export] --> FULL
    UI --> MEM
    UI --> ANA
    UI --> MAST
    UI --> PACK
```

| Tipo | MVP v1.0 | v1.1 | Formato |
|------|----------|------|---------|
| Full GDPR Bundle | Parcial | ✅ | JSON + manifest |
| Memory Export | ✅ | ✅ | JSON |
| Analytics Export | ✅ | ✅ | JSON, CSV |
| Mastery Report | ❌ | ✅ | PDF |
| Weekly Report | ❌ | ✅ | PDF |
| Pack Manifest | ✅ | ✅ | JSON |

---

## 3. Contratos TypeScript

```typescript
// packages/shared/src/infrastructure/export/ExportService.ts
export interface ExportOptions {
  learnerId: string;
  type: ExportType;
  format: ExportFormat;
  includeEmbeddings?: boolean;   // default false
  dateRange?: { from: Date; to: Date };
  encryptOutput?: boolean;         // v1.1, password-protected zip
  password?: string;
  destinationPath?: string;
  onProgress?: (p: ExportProgress) => void;
}

export type ExportType =
  | 'full_gdpr'
  | 'memory'
  | 'analytics'
  | 'mastery_report'
  | 'weekly_report'
  | 'pack_manifest';

export type ExportFormat = 'json' | 'csv' | 'pdf' | 'zip';

export interface ExportResult {
  filePath: string;
  sizeBytes: number;
  type: ExportType;
  format: ExportFormat;
  exportedAt: Date;
  recordCounts: Record<string, number>;
}

export interface IExportService {
  export(options: ExportOptions): Promise<ExportResult>;
  estimateSize(options: ExportOptions): Promise<number>;
  share(result: ExportResult): Promise<void>; // share sheet, never auto-upload
}
```

---

## 4. Full GDPR Bundle

Bundle unificado para exercício do direito à portabilidade (RGPD Art. 20).

```typescript
export interface GdprExportBundle {
  version: '1.0';
  exportedAt: string;
  appVersion: string;
  learner: LearnerExport;
  profile: LearnerProfileExport;
  digitalTwin: DigitalTwinExport | null;
  memories: MemoryExport[];
  masteryScores: MasteryScoreExport[];
  sessions: SessionSummaryExport[];
  analytics: AnalyticsExportBundle;
  goals: GoalExport[];
  reviews: ReviewItemExport[];
  packsInstalled: PackManifestExport[];
  privacySettings: AnalyticsPrivacySettings;
  // Sem dados de terceiros
}
```

### Estrutura de ficheiros (ZIP)

```
cognilearn-export-{learnerId}-{timestamp}.zip
├── manifest.json
├── learner.json
├── digital_twin.json
├── memories.json
├── mastery.json
├── sessions.json
├── analytics/
│   ├── events.json
│   └── daily_aggregates.json
├── goals.json
├── reviews.json
└── packs/
    └── installed_manifests.json
```

---

## 5. Memory Export (Parcial)

Para debug, migração selectiva ou partilha com tutor humano.

```typescript
export interface MemoryExport {
  version: '1.0';
  exportedAt: Date;
  learnerId: string;
  memories: MemoryRecord[];
  digitalTwin: DigitalTwin | null;
  reviews: ReviewItem[];
  masteryScores: MasteryScore[];
}

async function exportLearnerMemory(
  learnerId: string,
  options?: { includeEmbeddings?: boolean },
): Promise<MemoryExport> {
  return {
    version: '1.0',
    exportedAt: new Date(),
    learnerId,
    memories: await memoryRepo.findActiveByLearner(learnerId),
    digitalTwin: await twinRepo.get(learnerId),
    reviews: await reviewRepo.findByLearner(learnerId),
    masteryScores: await masteryRepo.findByLearner(learnerId),
  };
}
```

**Default:** embeddings excluídos (regeneráveis via re-index).

---

## 6. Analytics Export

Alinhado com [Part 9 — 08_Privacy.md](../../CogniLearnOS_Part9_Analytics_Engine/08_Privacy.md):

```typescript
export interface AnalyticsExportBundle {
  version: '1.0';
  exportedAt: string;
  learnerId: string;
  events: AnalyticsEventExport[];
  dailyAggregates: DailyAggregateExport[];
  kpiSnapshots: KpiSnapshotExport[];
}
```

| Campo em eventos raw | Incluído? |
|---------------------|-----------|
| `learnerId`, `conceptId` | ✅ |
| Scores, durações | ✅ |
| Texto de respostas | ❌ |
| Query RAG | ❌ (apenas `queryHash`) |
| Prompts LLM | ❌ (apenas token counts) |

---

## 7. Relatórios PDF (v1.1)

Gerados **localmente** via template engine (ex.: `react-native-html-to-pdf`):

| Relatório | Conteúdo |
|-----------|----------|
| Mastery Report | Gráfico por conceito, tendência 30 dias |
| Weekly Report | Sessões, tempo, streak, recomendações |

**Garantias de privacidade PDF:**
- Sem watermark de tracking
- Sem URLs externas embutidas
- Metadados PDF mínimos

---

## 8. Fluxo de Export

```mermaid
sequenceDiagram
    participant U as Utilizador
    participant UI as SCR-019
    participant ES as ExportService
    participant REPO as Repositories
    participant FS as FileSystem
    participant SS as ShareSheet

    U->>UI: Escolhe tipo + formato
    UI->>ES: estimateSize()
    ES-->>UI: ~12 MB
    U->>UI: Confirmar export
    ES->>REPO: fetch aggregates
    REPO-->>ES: domain data
    ES->>FS: write JSON/PDF/ZIP
    ES-->>UI: ExportResult
    U->>UI: Partilhar (opcional)
    UI->>SS: share(result) — nunca auto-upload
```

---

## 9. Encriptação de Export (v1.1)

Quando `encryptOutput: true`:

- ZIP interno com JSONs
- Encriptação AES-256-GCM + PBKDF2 (mesmo esquema que backup)
- Ficheiro `.export.enc`

Útil quando utilizador partilha export por email/messaging.

---

## 10. Eliminação vs Export

Export **não** elimina dados. Fluxo separado em `DataDeletionService`:

```typescript
export interface IDataDeletionService {
  deleteAllLearnerData(learnerId: string): Promise<DeletionResult>;
  deleteAnalyticsOnly(learnerId: string): Promise<DeletionResult>;
}

export interface DeletionResult {
  success: boolean;
  tablesPurged: string[];
  filesRemoved: string[];
  keysWiped: boolean;
}
```

Sequência purge (Settings → Apagar todos os dados):

1. `DELETE FROM analytics_events WHERE learner_id = ?`
2. Cascata em tabelas dependentes (memories, twin, sessions, mastery)
3. Remover packs do learner (opcional: manter packs instalados)
4. `VACUUM`
5. `keyManager.wipeKeys()` se purge total

---

## 11. UI e Confirmações

```
┌─────────────────────────────┐
│  Exportar dados             │
├─────────────────────────────┤
│  Tipo: [ Memória ▼ ]        │
│  Formato: [ JSON ▼ ]        │
│  ☐ Incluir embeddings       │
│  ☐ Proteger com password    │
│                             │
│  [ Exportar ]               │
│                             │
│  ⚠️ O ficheiro pode conter  │
│     dados pessoais. Guarda  │
│     num local seguro.       │
└─────────────────────────────┘
```

Antes de `share()`: modal de confirmação — "Vais partilhar dados de aprendizagem. Continuar?"

---

## 12. Minimização e Retenção

| Política | Default | Export respeita |
|----------|---------|-----------------|
| Eventos raw analytics | 730 dias | Só eventos no intervalo |
| Agregados diários | Indefinido | Sempre incluídos |
| Após purge | 0 rows | Export vazio ou bloqueado |

---

## 13. Critérios de Aceite

| ID | Critério | Tipo |
|----|----------|------|
| AC-M13-03-01 | Memory export round-trip parseable | Integration |
| AC-M13-03-02 | Analytics export sem free text | Unit schema audit |
| AC-M13-03-03 | share() nunca faz HTTP POST automático | E2E network |
| AC-M13-03-04 | Full GDPR bundle inclui todas as tabelas learner | Integration |
| AC-M13-03-05 | Purge + export posterior = bundle vazio | Integration |
| AC-M13-03-06 | PDF gerado offline sem URLs externas | Unit |
| AC-M13-03-07 | estimateSize within 10% do real | Unit |

---

## 14. Testes

```typescript
describe('ExportService', () => {
  it('AC-M13-03-04: GDPR bundle completeness', async () => {
    await seedFullLearner('l1');
    const result = await exportService.export({
      learnerId: 'l1',
      type: 'full_gdpr',
      format: 'zip',
    });
    const bundle = await readGdprBundle(result.filePath);
    expect(bundle.memories.length).toBeGreaterThan(0);
    expect(bundle.analytics.events).toBeDefined();
  });

  it('AC-M13-03-03: no auto network on share', async () => {
    const monitor = await startNetworkMonitor();
    const result = await exportService.export({ learnerId: 'l1', type: 'memory', format: 'json' });
    await exportService.share(result);
    expect(monitor.getCallsExcludingAllowlist()).toHaveLength(0);
  });
});
```

---

## 15. Referências

- [Part 9 — 08_Privacy.md](../../CogniLearnOS_Part9_Analytics_Engine/08_Privacy.md)
- [M13 — 02_Backup.md](./02_Backup.md)
- [M13 — 04_Privacy.md](./04_Privacy.md)
- Part 1 NFR-SEC-003

---

## 16. Tipos de Export — Matriz Completa

| type | format | Conteúdo | Tamanho típico |
|------|--------|----------|----------------|
| `memory` | json | Memórias episódicas/semânticas | 50–500 KB |
| `analytics` | json | Eventos agregados 90 dias | 100–300 KB |
| `twin` | json | Digital Twin snapshot | 20–100 KB |
| `full_gdpr` | zip | Tudo do learner | 1–10 MB |
| `session_report` | pdf | Relatório legível | 200–800 KB |
| `mastery` | csv | Scores por conceito | 10–50 KB |

---

## 17. Schema GDPR Bundle

```typescript
interface GdprExportBundle {
  exportVersion: '1.0';
  exportedAt: string;
  learner: LearnerExportDTO;
  goals: GoalExportDTO[];
  mastery: MasteryExportDTO[];
  memories: MemoryExportDTO[];
  sessions: SessionExportDTO[];
  analytics: AnalyticsExportDTO;
  twin: TwinExportDTO | null;
  settings: SettingsExportDTO;
  installedPacks: PackManifestSummary[];
}
```

**Regra:** Nenhum campo contém embeddings raw nem modelo LLM.

---

## 18. PDF Session Report — Secções

1. Capa (nome, período, data export)
2. Resumo executivo (sessões, tempo, mastery delta)
3. Conceitos estudados (tabela)
4. Erros frequentes (top 5)
5. Recomendações do Reflection agent (texto)
6. Rodapé legal (dados locais, sem garantia pedagógica)

Gerado com `react-native-html-to-pdf` ou equivalente offline.

---

## 19. UX Export (SCR-019)

| Passo | UI | Acessibilidade |
|-------|-----|----------------|
| 1 | Lista tipos export | accessibilityRole="menu" |
| 2 | Estimativa tamanho | VoiceOver anuncia MB |
| 3 | Progress bar | accessibilityValue |
| 4 | Share sheet nativo | — |
| 5 | Confirmação sucesso | Toast + haptic |

---

## 20. Purge vs Export — Ordem Recomendada

```mermaid
flowchart TD
    A[Utilizador quer sair] --> B{Solicitou export?}
    B -->|Não| C[Sugerir export GDPR]
    B -->|Sim| D[Confirmar purge]
    C --> D
    D --> E[Safety backup interno]
    E --> F[Execute purge]
```

**Copy UI:** "Esta acção é irreversível. Recomendamos exportar os seus dados antes de continuar."

