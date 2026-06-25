# Privacidade — Analytics Sem Telemetria

## Objetivo

Definir as garantias de **privacidade** do Analytics Engine: ausência de telemetria obrigatória, tratamento de dados locais, minimização, exportação e conformidade com os NFRs de segurança do CogniLearn OS.

## Princípio Fundamental

> **Os dados de aprendizagem pertencem ao utilizador.** Analytics existe para servir o aprendiz, não para monetizar atenção ou alimentar servidores de terceiros.

## Compromissos MVP

| Compromisso | NFR | Verificação |
|-------------|-----|-------------|
| Zero telemetria em release default | NFR-SEC-004 | Network monitor E2E |
| Zero inferência externa | NFR-SEC-001 | Security test |
| Dados encriptados at-rest | NFR-SEC-002 | File inspection |
| Export e eliminação completos | NFR-SEC-003 | Integration test |
| Analytics 100% offline | NFR-OFF-001 | Airplane mode E2E |

## O Que NÃO Fazemos

| Prática | Status |
|---------|--------|
| Firebase Analytics / Google Analytics | ❌ Proibido |
| Crash reporting automático (Sentry, etc.) | ❌ Apenas opt-in futuro |
| A/B testing remoto | ❌ |
| Fingerprinting de dispositivo | ❌ |
| Envio de eventos para backend próprio | ❌ MVP |
| Venda ou partilha de dados | ❌ |
| Tracking de publicidade | ❌ |

## O Que Fazemos (Localmente)

| Operação | Localização | Encriptado |
|----------|-------------|------------|
| Persistir eventos | SQLite `analytics_events` | ✅ (SQLCipher) |
| Calcular KPIs | CPU do dispositivo | — |
| Renderizar dashboard | Memória da app | — |
| Export PDF/JSON | Filesystem utilizador | ✅ no export |
| Logs de debug | Apenas dev builds | — |

## Minimização de Dados

### Dados armazenados

| Campo | Armazenado? | Alternativa |
|-------|-------------|-------------|
| `learnerId` (UUID local) | ✅ | — |
| `conceptId` | ✅ | Sem título no evento raw |
| Scores numéricos | ✅ | — |
| Durações e timestamps | ✅ | — |
| Texto de respostas | ❌ | Apenas `outcome` + `score` |
| Texto de reflection | ❌ | Apenas ratings + `freeTextLength` |
| Query RAG | ❌ | Apenas `queryHash` |
| Prompts LLM | ❌ | Apenas token counts |

### Retenção de eventos raw

| Política | Default | Configurável |
|----------|---------|--------------|
| Eventos raw | 2 anos | Settings → "Manter histórico completo" |
| Agregados diários | Indefinido | — |
| Após purge | Agregados preservam KPIs históricos | — |

```typescript
interface AnalyticsPrivacySettings {
  retainRawEventsDays: number; // default 730
  includeInDeviceBackup: boolean; // default true
  shareAnonymousBenchmarks: boolean; // default false, futuro
}
```

## Fluxo de Dados (Privacidade)

```mermaid
flowchart LR
    subgraph Device["Dispositivo (trusted)"]
        APP[CogniLearn App]
        SQLITE[(SQLite encriptado)]
        EXPORT[Export utilizador]
    end

    subgraph Forbidden["❌ Nunca no MVP"]
        CLOUD[Servidores externos]
        ANALYTICS[Telemetria terceiros]
    end

    APP --> SQLITE
    SQLITE --> EXPORT
    APP -.->|bloqueado| CLOUD
    APP -.->|bloqueado| ANALYTICS
```

## Network Monitor — Critérios de Aceitação

Teste automatizado em release build:

```typescript
// Pseudocódigo — security test suite
describe('Analytics privacy', () => {
  it('AC-RF009-03: zero analytics egress', async () => {
    const monitor = await startNetworkMonitor();
    await completeFullLearningSession();
    await openDashboard();
    await exportWeeklyReport();

    const externalCalls = monitor.getCallsExcludingAllowlist();
    expect(externalCalls).toHaveLength(0);
  });
});
```

### Allowlist (única rede permitida pós-setup)

| Domínio | Quando | Relacionado com analytics? |
|---------|--------|---------------------------|
| — | Nenhum em sessão normal | — |
| CDN modelo (setup) | Primeiro arranque | ❌ Não |

## Exportação de Dados (NFR-SEC-003)

O utilizador pode exportar analytics via Settings:

| Formato | Conteúdo |
|---------|----------|
| JSON | Eventos + agregados + KPIs |
| PDF | Relatório formatado (doc 09) |
| CSV | Agregados diários (P1) |

Export **não** envia automaticamente — utilizador escolhe destino (share sheet).

```typescript
interface AnalyticsExportBundle {
  version: '1.0';
  exportedAt: string;
  learnerId: string;
  events: AnalyticsEventExport[];
  dailyAggregates: DailyAggregateExport[];
  kpiSnapshots: KpiSnapshotExport[];
  // Sem dados de outros utilizadores
}
```

## Eliminação de Dados

Ao "Apagar todos os dados" em Settings:

1. `DELETE FROM analytics_events WHERE learner_id = ?`
2. `DELETE FROM daily_aggregates ...`
3. `DELETE FROM mastery_timeline ...`
4. `DELETE FROM retention_snapshots ...`
5. `DELETE FROM kpi_snapshots ...`
6. `DELETE FROM processed_event_ids ...`
7. VACUUM SQLite

Verificação: integration test confirma 0 rows restantes.

## Relatórios PDF

PDFs gerados localmente:

- Sem watermark de tracking
- Sem URLs externas embutidas
- Metadados PDF mínimos (sem autor cloud)

## Opt-in Futuro (Pós-MVP)

| Feature | Requisitos |
|---------|------------|
| Sync cloud analytics | Consentimento explícito + encriptação E2E |
| Crash reports | Toggle separado; sem PII |
| Benchmarks anónimos | Agregados apenas; k-anonymity ≥ 50 |

Nenhum opt-in retroactivo — dados históricos não sobem sem acção.

## Conformidade e Transparência

### Ecrã de Privacidade (Settings)

Texto claro para o utilizador:

> "O CogniLearn OS calcula o teu progresso inteiramente no teu dispositivo. Não enviamos dados de aprendizagem para servidores. Podes exportar ou apagar os teus dados a qualquer momento."

### Auditoria interna

Checklist por release:

- [ ] Nenhum SDK de analytics no `package.json` de produção
- [ ] Network monitor E2E verde
- [ ] Export inclui todos os analytics_events
- [ ] Purge apaga todas as tabelas analytics
- [ ] Logs de produção não contêm PII

## Ameaças e Mitigações

| Ameaça | Mitigação |
|--------|-----------|
| Backup cloud do OS expõe DB | SQLCipher + aviso ao utilizador |
| Screenshot de dashboard | Fora de scope — dados já visíveis ao user |
| App comprometida (root) | Encriptação at-rest; não resolver 100% |
| Export partilhado acidentalmente | Confirmação antes de share |
| Query hash reversível | Salt por instalação no hash |

## Relação com Outros Subsistemas

| Subsistema | Dados partilhados com Analytics |
|------------|--------------------------------|
| Memory Engine | Eventos de domínio apenas |
| LLM Runtime | Métricas de tokens, não conteúdo |
| RAG | chunkIds, não texto de chunks no evento |
| UI | DTOs agregados, não eventos raw |

## Testes de Privacidade

| ID | Teste | Tipo |
|----|-------|------|
| AC-RF009-03 | Zero egress em sessão + dashboard | E2E + network |
| AC-SEC-003 | Export completo de analytics | Integration |
| — | Purge elimina todas as tabelas | Integration |
| — | Payloads não contêm free text | Unit (schema audit) |
| — | Release build sem SDKs analytics | CI script |

## Referências

- NFR-SEC: Parte 1 — `06_Non_Functional_Requirements.md`
- RF-009: Parte 1 — `05_Functional_Requirements.md`
- Encriptação: Parte 8 — `08_Encryption.md`
- Security tests: Parte 10 — `07_Security_Tests.md`
