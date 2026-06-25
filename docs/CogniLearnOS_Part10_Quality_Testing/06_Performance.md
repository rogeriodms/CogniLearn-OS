# Performance — Targets NFR e Verificação

## Objetivo

Consolidar os **targets de performance** (NFR) do CogniLearn OS MVP e descrever como são medidos, verificados e aplicados como gates de qualidade.

## Mapa NFR → Verificação

| NFR ID | Categoria | Métrica | Ferramenta | Frequência |
|--------|-----------|---------|------------|------------|
| NFR-PERF-001 | Hardware | Funcional em mínimo | Manual + benchmark | Release |
| NFR-PERF-002 | Arranque | Cold < 5s, warm < 2s | Profiler + E2E | Nightly |
| NFR-PERF-003 | UI | Interaction < 100ms | Flipper / RN perf | PR (amostra) |
| NFR-PERF-004 | Bundle | APK < 500 MB | CI artifact | PR |
| NFR-AI-001 | LLM | Latências P50/P95/P99 | Benchmark | Nightly |
| NFR-AI-002 | Embeddings | < 500ms query | Benchmark | Nightly |
| NFR-AI-003 | RAM modelo | < 3 GB pico | Memory profiler | Release |
| NFR-MEM-001 | Twin | 100% sessões actualizam | Integration | PR |
| NFR-DATA-001 | SQLite | WAL + recovery | Chaos test | Weekly |
| NFR-UX-001 | Onboarding | < 10 min até lição | E2E (manual) | Release |
| AC-RF009-01 | Dashboard | Render < 2s | E2E + perf | PR |

---

## NFR-PERF-001 — Hardware Mínimo

| Recurso | Mínimo | Recomendado |
|---------|--------|-------------|
| RAM | 4 GB | 6 GB |
| Storage livre | 2 GB | 4 GB |
| CPU | ARM64/x64 4 cores | 8 cores |

### Verificação

1. Instalar em dispositivo `minimum` profile
2. Completar E2E-003 (sessão offline)
3. Sem OOM, sem ANR > 5s

**Gate:** Release blocker se falhar em dispositivo mínimo de referência.

---

## NFR-PERF-002 — Tempo de Arranque

| Métrica | Target | Medição |
|---------|--------|---------|
| Cold start | < 5s até Dashboard interactivo | `adb shell am start -W` / Instruments |
| Warm start | < 2s | App em background → foreground |
| LLM lazy load | Não bloqueia arranque | Dashboard visível antes de modelo carregado |

```typescript
// apps/mobile/e2e/perf/startup.test.ts
it('cold start < 5s', async () => {
  const metrics = await measureColdStart();
  expect(metrics.timeToInteractive).toBeLessThan(5000);
});
```

### Optimizações esperadas

- Lazy import de `llm-runtime`
- Splash screen até SQLite ready
- Prefetch dashboard cache em background

---

## NFR-PERF-003 — Latência de UI

| Interacção | Target |
|------------|--------|
| Tap → feedback visual | < 100ms |
| Navegação entre ecrãs | < 300ms |
| Scroll lista 100 itens | 60 FPS |
| Loading states | Para operações > 500ms |

### Verificação

- React Native Performance Monitor em dev
- Amostragem em PR com Flipper (opcional)
- E2E Maestro mede `extendedWaitUntil` timeouts como upper bound

---

## NFR-PERF-004 — Tamanho do Bundle

| Artefacto | Target |
|-----------|--------|
| APK Android | < 500 MB |
| IPA iOS | < 500 MB |
| Modelo GGUF (download opcional) | Excluído do limite se separado |

```bash
# CI
ls -la apps/mobile/build/*.apk
# Fail se > 524288000 bytes
```

---

## NFR-AI-001 — Latência LLM

| Operação | P50 | P95 | P99 |
|----------|-----|-----|-----|
| Explicação (256 tokens) | 3s | 8s | 15s |
| Avaliação exercício | 2s | 5s | 10s |
| Reflection | 5s | 12s | 20s |
| Plano sessão | 3s | 8s | 15s |

*Perfil `reference-mid` — ver [05_Benchmarks.md](./05_Benchmarks.md)*

### UX durante inferência

| Latência | Feedback |
|----------|----------|
| > 500ms | Spinner + "A pensar..." |
| > 3s | Progresso indeterminado + dica |
| > 15s | Opção cancelar (P1) |

---

## NFR-AI-002 — Embeddings e RAG

| Operação | Target |
|----------|--------|
| Embed query | < 500ms P95 |
| Retrieval top-5 (E2E) | < 500ms P95 |
| Indexar pack MVP | < 2 min |

---

## NFR-AI-003 — RAM do Modelo

| Estado | Target |
|--------|--------|
| Modelo carregado | < 3 GB pico |
| App total em sessão | < 4 GB em hardware mínimo |

### Degradação

Se RAM insuficiente:
1. Reduzir `context window` para 2048
2. Avisar utilizador
3. Nunca crash silencioso

---

## NFR-MEM-001 — Consistência Twin

| Métrica | Target |
|---------|--------|
| Sessões que actualizam Twin | 100% |
| Latência Twin pós-sessão | < 100ms |

Verificação: `INT-ML-002` em [03_Integration_Tests.md](./03_Integration_Tests.md)

---

## NFR-DATA-001 — SQLite Performance

| Operação | Target |
|----------|--------|
| Insert evento analytics | < 10ms |
| Query dashboard (cache hit) | < 50ms |
| Query dashboard (cold) | < 500ms |
| Migration up | < 30s |

### Chaos test

```typescript
it('recovery após kill durante write', async () => {
  const proc = spawnAppWithKillDuring('submitAnswer');
  await proc.kill('SIGKILL');
  const app = reopenApp();
  const integrity = await app.db.pragma('integrity_check');
  expect(integrity).toBe('ok');
});
```

---

## NFR-UX — Performance Percebida

| NFR | Target | Teste |
|-----|--------|-------|
| NFR-UX-001 | < 10 min até 1ª lição | E2E-001 manual |
| NFR-UX-003 | Loading > 500ms | UX audit checklist |
| AC-RF009-01 | Dashboard < 2s | E2E-004 |

---

## Analytics Performance

| Operação | Target |
|----------|--------|
| Ingest evento | < 50ms |
| Recalcular KPIs pós-sessão | < 500ms |
| Gerar PDF semanal | < 10s |
| Rebuild agregados (1 ano) | < 30s |

---

## Profiling — Ferramentas

| Ferramenta | Uso |
|------------|-----|
| React DevTools Profiler | Re-renders UI |
| Flipper | RN network, layout |
| `performance.now()` | Micro-benchmarks |
| Android Studio Profiler | CPU, RAM nativo |
| Xcode Instruments | iOS |
| Vitest bench | LLM, RAG |

---

## Performance Budget (PR)

Alterações que tocam estes paths requerem verificação:

| Path | Budget |
|------|--------|
| `apps/mobile/src/screens/Dashboard*` | +0ms P95 render |
| `packages/llm-runtime/**` | Sem regressão BENCH-LLM |
| `packages/rag-engine/**` | Sem regressão BENCH-RAG |
| `packages/analytics-engine/**` | Dashboard query < 500ms |

---

## Dashboard de Métricas (interno)

```typescript
interface PerformanceDashboard {
  lastRun: string;
  benchmarks: Record<string, { p95: number; threshold: number; passed: boolean }>;
  e2e: { passRate: number; avgDurationMs: number };
  coverage: { lines: number };
}
```

Gerado em nightly; armazenado como CI artifact.

---

## Regressão — Processo

```mermaid
flowchart TD
    A[Benchmark nightly] --> B{P95 vs baseline}
    B -->|<= +10%| C[Pass]
    B -->|+10-20%| D[Warning — issue criada]
    B -->|> +20%| E[Fail — bloqueia release]
    D --> F[Investigar na sprint]
    E --> G[Hotfix ou revert]
```

---

## Referências

- NFR completos: Parte 1 — `06_Non_Functional_Requirements.md`
- Benchmarks: [05_Benchmarks.md](./05_Benchmarks.md)
- CI gates: [08_CI_Quality_Gates.md](./08_CI_Quality_Gates.md)
