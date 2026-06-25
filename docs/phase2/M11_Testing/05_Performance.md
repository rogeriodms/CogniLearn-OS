# M11 — Performance e NFR

> **Documento:** 05_Performance.md  
> **Módulo:** M11 Testing  
> **Alinhamento:** Part 10 `06_Performance.md`, NFR Part 1

---

## 1. Objetivo e Escopo

Consolidar os **targets de performance** (NFR) do CogniLearn OS MVP e descrever como são medidos, verificados e aplicados como **gates de qualidade** — integrando benchmarks, E2E, integration tests e CI Turborepo.

### Dentro do escopo

- Mapa NFR → ferramenta → frequência
- Targets hardware, arranque, UI, bundle, IA, memória, dados
- Gates PR / nightly / release
- Degradação graceful e UX durante latência

### Fora do escopo

- Implementação optimizações → M07, M09
- Harness benchmark detalhado → [01_Benchmarks.md](./01_Benchmarks.md)

---

## 2. Contexto (Fase 1 → Fase 2)

| Fase 1 | Fase 2 | Evolução |
|--------|--------|----------|
| NFR-PERF-* | Tabela consolidada | Gates explícitos |
| NFR-AI-* | Link BENCH-* | IDs 1:1 |
| Verificação manual | Mix auto + manual | CI matrix |
| Release blocker list | Checklist script | `acceptance:report` |

---

## 3. Mapa NFR → Verificação

| NFR ID | Categoria | Métrica | Ferramenta | Frequência | Gate |
|--------|-----------|---------|------------|------------|------|
| NFR-PERF-001 | Hardware | Funcional em mínimo | E2E-003 + device | Release | Block |
| NFR-PERF-002 | Arranque | Cold < 5s, warm < 2s | ADB/Instruments + E2E perf | Nightly | Warn/Block |
| NFR-PERF-003 | UI | Interaction < 100ms | RN Perf Monitor, Maestro | PR sample | Warn |
| NFR-PERF-004 | Bundle | APK/IPA < 500 MB | CI artifact | PR | Block |
| NFR-AI-001 | LLM | P50/P95/P99 | BENCH-LLM-* | Nightly | Release |
| NFR-AI-002 | Embeddings/RAG | Latência + precision | BENCH-EMB/RAG | Nightly | Release |
| NFR-AI-003 | RAM modelo | < 3 GB pico | BENCH-MEM-* | Release | Block |
| NFR-MEM-001 | Twin | 100% sessões actualizam | INT-ML-002 | PR | Block |
| NFR-DATA-001 | SQLite | WAL + recovery | Chaos weekly | Weekly | Warn |
| NFR-OFF-001 | Offline | Sessão sem rede | E2E-003 | Main | Block |
| NFR-UX-001 | Onboarding | < 10 min até lição | E2E-001 manual | Release | Warn |
| AC-RF009-01 | Dashboard | Render < 2s | E2E-004 + perf | PR | Warn |

---

## 4. NFR-PERF-001 — Hardware Mínimo

| Recurso | Mínimo | Recomendado | Referência |
|---------|--------|-------------|------------|
| RAM | 4 GB | 6 GB | Profile `minimum` |
| Storage livre | 2 GB | 4 GB | Pack + modelo |
| CPU | ARM64 4 cores | 8 cores | SD 6xx / A12 |
| OS | Android 10 / iOS 15 | Latest-1 | Expo SDK 52 |

### Verificação

1. Instalar build release em dispositivo profile `minimum`
2. Executar E2E-003 (sessão offline completa)
3. Monitorar OOM e ANR via logcat / Instruments
4. Confirmar BENCH-* com multiplier 1.5 passam

**Gate release:** Falha em dispositivo mínimo de referência = blocker.

```bash
# Device lab checklist
BENCH_DEVICE_PROFILE=minimum pnpm benchmark -- --grep "BENCH-LLM-01"
pnpm --filter @cognilearn/mobile e2e:test:p0  # device físico
```

---

## 5. NFR-PERF-002 — Tempo de Arranque

| Métrica | Target | Medição |
|---------|--------|---------|
| Cold start | < 5s até Dashboard interactivo | `adb shell am start -W` |
| Warm start | < 2s | Background → foreground |
| Time to interactive (TTI) | Dashboard tap-ready | Custom marker |
| LLM lazy load | Não bloqueia arranque | Dashboard antes de modelo |

```typescript
// apps/mobile/e2e/perf/startup.test.ts
import { measureColdStart } from '../../src/platform/perf/startup';

describe('NFR-PERF-002', () => {
  it('cold start TTI < 5000ms', async () => {
    const metrics = await measureColdStart({ clearState: true });
    expect(metrics.timeToInteractive).toBeLessThan(5000);
  });

  it('warm start < 2000ms', async () => {
    await measureColdStart({ clearState: true });
    const metrics = await measureColdStart({ clearState: false });
    expect(metrics.timeToInteractive).toBeLessThan(2000);
  });
});
```

### Optimizações esperadas (M09/M07)

| Optimização | Impacto |
|-------------|---------|
| Lazy import `llm-runtime` | -1.5s cold start |
| Splash até SQLite ready | Percepção UX |
| Prefetch dashboard cache | -300ms TTI |
| Hermes + bytecode | -20% startup |
| Defer embedding model | Arranque não bloqueado |

### CI nightly

```yaml
startup-perf:
  runs-on: ubuntu-latest
  steps:
    - run: pnpm --filter @cognilearn/mobile e2e:build
    - run: adb shell am start -W com.cognilearn.os/.MainActivity
    - run: node scripts/check-startup-threshold.js --max-cold-ms 5000
```

---

## 6. NFR-PERF-003 — Latência de UI

| Interacção | Target P95 | Medição |
|------------|------------|---------|
| Tap → feedback visual | < 100ms | RN Perf / Flipper |
| Navegação entre ecrãs | < 300ms | Maestro timing |
| Scroll lista 100 itens | 60 FPS | Systrace |
| Skeleton → content | < 500ms | testID visible |
| Modal open/close | < 200ms | — |

### Verificação PR (amostra)

```bash
# 10% PRs — label performance-sample
pnpm --filter @cognilearn/mobile perf:sample
```

### UX budget table

| Operação | Budget | Fallback UI |
|----------|--------|-------------|
| Tap button | 100ms | Ripple immediate |
| Load dashboard | 2000ms | Skeleton chart |
| LLM explain | 8000ms P95 | Spinner + cancel P1 |
| Import pack | 120s | Progress bar |
| Embed query | 500ms | Inline shimmer |

---

## 7. NFR-PERF-004 — Tamanho do Bundle

| Artefacto | Target | Excluído do limite |
|-----------|--------|-------------------|
| APK Android (release) | < 500 MB | — |
| IPA iOS (release) | < 500 MB | — |
| AAB download | < 200 MB ideal | Play split |
| Modelo GGUF | Download OTA separado | M12 Updates |
| Knowledge Pack English MVP | < 50 MB | Bundled optional |

```bash
# CI gate script
APK=$(ls apps/mobile/build/*.apk | head -1)
SIZE=$(stat -c%s "$APK")
MAX=524288000  # 500 MB
if [ "$SIZE" -gt "$MAX" ]; then
  echo "APK size $SIZE exceeds $MAX"
  exit 1
fi
```

### Breakdown esperado MVP

| Componente | Tamanho estimado |
|------------|------------------|
| RN + Expo runtime | ~80 MB |
| Hermes + JS bundle | ~15 MB |
| SQLite + native libs | ~20 MB |
| Embedding model (bundled) | ~30 MB |
| UI assets | ~10 MB |
| **Total sem LLM** | **~155 MB** |
| LLM GGUF Q4 (OTA) | ~2.5 GB |

---

## 8. NFR-AI-001 — Latência LLM

| Operação | P50 | P95 | P99 | Benchmark |
|----------|-----|-----|-----|-----------|
| Explicação (256 tok in) | 3s | 8s | 15s | BENCH-LLM-01 |
| Avaliação exercício | 2s | 5s | 10s | BENCH-LLM-02 |
| Reflection | 5s | 12s | 20s | BENCH-LLM-03 |
| Plano sessão | 3s | 8s | 15s | BENCH-LLM-04 |

*Perfil `reference-mid` — ver [01_Benchmarks.md](./01_Benchmarks.md)*

### UX durante inferência

| Latência | Feedback UI |
|----------|-------------|
| > 500ms | Spinner + "A pensar..." |
| > 3s | Progress indeterminado + dica pedagógica |
| > 8s | Mensagem "A processar..." |
| > 15s | Opção cancelar (P1 backlog) |

### Gate release

```
BENCH-LLM P95 ≤ NFR × 1.10 (10% tolerância CI)
Regressão vs baseline P95 < +20%
```

---

## 9. NFR-AI-002 — Embeddings e RAG

| Operação | Target P95 | Benchmark |
|----------|------------|-----------|
| Embed query | < 500ms | BENCH-EMB-01 |
| Embed batch 100 | < 10s | BENCH-EMB-02 |
| Index pack MVP (~300) | < 2 min | BENCH-EMB-03 |
| Retrieval top-5 (sem embed) | < 200ms | BENCH-RAG-01 |
| Retrieval E2E | < 500ms | BENCH-RAG-02 |
| Precision@5 | ≥ 80% | BENCH-RAG-03 |

---

## 10. NFR-AI-003 — RAM do Modelo

| Estado | Target | Benchmark |
|--------|--------|-----------|
| Modelo carregado pico | < 3072 MB | BENCH-MEM-01 |
| App total em sessão (mínimo) | < 4096 MB | BENCH-MEM-02 |
| Modelo unloaded | < 200 MB baseline | Manual |

### Degradação graceful

```typescript
// packages/llm-runtime/src/application/memory-guard.ts
export function applyMemoryDegradation(profile: DeviceMemoryProfile): LlmConfig {
  if (profile.availableMb < 3500) {
    return { contextWindow: 2048, quant: 'Q4_K_S', warnUser: true };
  }
  if (profile.availableMb < 4500) {
    return { contextWindow: 4096, quant: 'Q4_K_M', warnUser: false };
  }
  return DEFAULT_CONFIG;
}
```

| Condição | Acção |
|----------|-------|
| RAM < 3.5 GB | Reduzir context 2048 + aviso |
| RAM < 2.5 GB | Não carregar LLM; modo revisão only |
| OOM iminente | Unload modelo + persist state |

**Nunca:** crash silencioso ou perda de progresso sessão.

---

## 11. NFR-MEM-001 — Consistência Digital Twin

| Métrica | Target | Teste |
|---------|--------|-------|
| Sessões que actualizam twin | 100% | INT-ML-002 |
| Latência projeção twin | < 500ms pós-sessão | INT-ML-002 timing |
| Divergência analytics vs memory | 0% | INT-LA-003 |

---

## 12. NFR-DATA-001 — SQLite Performance

| Métrica | Target | Verificação |
|---------|--------|-------------|
| Query mastery single | < 10ms P95 | Integration benchmark |
| Dashboard aggregation 7d | < 200ms P95 | INT-LA perf |
| WAL mode enabled | Always | INT-MIG + pragma test |
| Recovery após crash | Zero corrupção | Chaos test weekly |

```typescript
// tools/integration/sqlite-perf.test.ts
it('NFR-DATA-001: mastery query P95 < 10ms', async () => {
  const app = createIntegrationTestApp();
  const latencies: number[] = [];

  for (let i = 0; i < 100; i++) {
    const start = performance.now();
    await app.memory.getMastery('learner-1', 'concept-1');
    latencies.push(performance.now() - start);
  }

  latencies.sort((a, b) => a - b);
  const p95 = latencies[94];
  expect(p95).toBeLessThan(10);
});
```

---

## 13. NFR-OFF-001 e NFR-UX

| NFR | Target | Verificação |
|-----|--------|-------------|
| NFR-OFF-001 | Sessão completa offline | E2E-003 airplane |
| NFR-OFF-002 | Zero network egress default | Security + Charles proxy |
| NFR-UX-001 | Onboarding < 10 min | E2E-001 manual QA |
| NFR-UX-002 | ≤ 5 ecrãs onboarding | E2E-001 assert count |

---

## 14. Consolidated Release Gate Checklist

Script `pnpm perf:gate` (release):

```bash
#!/bin/bash
set -e

echo "=== NFR Release Gate ==="

# 1. Benchmarks
pnpm benchmark -- --fail-on-regression --profile reference-mid

# 2. Minimum device profile
BENCH_DEVICE_PROFILE=minimum pnpm benchmark -- --grep "BENCH-LLM-01"

# 3. E2E offline
pnpm --filter @cognilearn/mobile e2e:test:p0

# 4. Bundle size
node scripts/check-apk-size.js --max-mb 500

# 5. Integration consistency
pnpm test:integration -- --grep "INT-ML-002|INT-LA-003"

# 6. Acceptance criteria
pnpm acceptance:report

echo "=== All NFR gates passed ==="
```

---

## 15. Dashboard de Métricas (futuro M12)

| Métrica | Storage | Retention |
|---------|---------|-----------|
| Benchmark P95 trend | JSON artifacts | 1 ano |
| CI pipeline duration | GitHub API | 90 dias |
| E2E pass rate | JUnit | 90 dias |
| APK size trend | CI artifact meta | Release |

---

## 16. Tabela de Decisão — Regressão Performance

| Severidade | Exemplo | Acção |
|------------|---------|-------|
| P0 | E2E-003 fail offline | Block release |
| P0 | BENCH-LLM P95 +25% | Block release |
| P1 | Cold start +1s | Issue + fix next sprint |
| P1 | Dashboard render 2.5s | Warn |
| P2 | UI tap 120ms | Backlog |

---

## 17. Critérios de Aceite

| ID | Critério | Verificação |
|----|----------|-------------|
| AC-M11-05-01 | Mapa NFR completo secção 3 | Audit doc |
| AC-M11-05-02 | perf:gate script | M12 release workflow |
| AC-M11-05-03 | Degradação RAM documentada | memory-guard.ts |
| AC-M11-05-04 | APK gate 500MB | CI script |
| AC-M11-05-05 | INT sqlite perf test | tools/integration |
| AC-M11-05-06 | UX latency table | M09 alignment |

---

## 18. Referências

- Part 1 `06_Non_Functional_Requirements.md`
- Part 10 `06_Performance.md`
- [01_Benchmarks.md](./01_Benchmarks.md)
- [04_E2E.md](./04_E2E.md)
- M12 DevOps — release gates

---

## 19. Integração com Turborepo perf tasks

```json
{
  "perf:gate": {
    "dependsOn": ["build", "benchmark", "test:integration"],
    "cache": false
  },
  "perf:sample": {
    "dependsOn": ["build"],
    "cache": false
  }
}
```

Task editor: `cognify:perf-gate` → `pnpm perf:gate` (release manual ou CI tag).

*Atualizado: Junho 2026*
