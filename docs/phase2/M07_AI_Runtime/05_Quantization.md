# 05 — Quantização (Q4_K_M e variantes)

> **Formato:** GGUF  
> **Modelo MVP:** Qwen3 4B Instruct Q4_K_M

---

## 1. Objetivo

Documentar escolhas de **quantização**, trade-offs qualidade/performance e matriz de selecção por plataforma.

---

## 2. Tipos Suportados

| Tipo | Bits | Tamanho ~4B | Qualidade | Velocidade | Uso |
|------|------|-------------|-----------|------------|-----|
| Q8_0 | 8 | ~4.5 GB | Excelente | Lenta | Desktop high-end |
| Q6_K | 6 | ~3.5 GB | Muito boa | Média | Desktop |
| **Q4_K_M** | 4 | **~2.3 GB** | **Boa** | **Rápida** | **MVP default** |
| Q4_K_S | 4 | ~2.1 GB | Aceitável | Rápida | Mobile tight RAM |
| Q3_K_M | 3 | ~1.8 GB | Reduzida | Muito rápida | Fallback OOM |
| Q2_K | 2 | ~1.4 GB | Degradada | Ultra rápida | Não recomendado |

**MVP:** `Q4_K_M` — melhor equilíbrio MTEB-perf vs tamanho para Qwen3 4B.

---

## 3. Nomenclatura GGUF

```
qwen3-4b-instruct-q4_k_m.gguf
│      │   │        │  │ │
│      │   │        │  │ └── variant (M=medium, S=small, L=large)
│      │   │        │  └──── K-quant (improved)
│      │   │        └─────── 4-bit
│      │   └──────────────── instruct tuned
│      └──────────────────── 4 billion params
└─────────────────────────── architecture family
```

---

## 4. Matriz de Selecção

| Plataforma | RAM disponível | Quantização | contextSize |
|------------|----------------|-------------|-------------|
| Desktop 16 GB+ | > 8 GB livre | Q4_K_M | 32768 |
| Desktop 8 GB | 4–6 GB livre | Q4_K_S | 16384 |
| Laptop 8 GB | < 4 GB livre | Q3_K_M | 8192 |
| Mobile futuro | 4 GB | Q4_K_S | 8192 |

```typescript
function recommendQuantization(platform: PlatformInfo): QuantizationType {
  const freeRamGb = platform.availableRamMb / 1024;

  if (freeRamGb >= 6) return 'Q4_K_M';
  if (freeRamGb >= 4) return 'Q4_K_S';
  if (freeRamGb >= 2.5) return 'Q3_K_M';
  return 'Q3_K_M'; // mínimo suportado
}
```

---

## 5. Impacto na Qualidade dos Agentes

| Agente | Sensibilidade | Notas |
|--------|---------------|-------|
| Teacher | Média | Q4_K_M suficiente |
| Examiner | Alta | JSON structure — evitar Q2 |
| Reflection | Média | Q4_K_M OK |
| Memory | Alta | Extração factual — Q4+ |
| Planner | Alta | JSON plan — Q4_K_M mínimo |

Benchmark interno: Q4_K_M vs Q8_0 — < 3% degradação em JSON validity rate.

---

## 6. Embeddings (bge-small)

| Modelo | Quantização | Tamanho |
|--------|-------------|---------|
| bge-small-en-v1.5 | Q8_0 / F16 | ~130 MB |

Embeddings usam quantização mais alta — impacto marginal em retrieval.

---

## 7. Validação no Load

```typescript
function validateQuantization(modelPath: string): QuantizationInfo {
  const meta = readGgufMetadata(modelPath);
  return {
    type: meta.quantization,
    fileSizeBytes: fs.statSync(modelPath).size,
    expectedMinSize: QUANT_MIN_SIZES[meta.quantization],
  };
}
```

Rejeitar ficheiros abaixo do tamanho mínimo esperado (corrupção).

---

## 8. Download e Verificação

```typescript
interface ModelArtifact {
  modelId: string;
  url: string;
  sha256: string;
  quantization: QuantizationType;
  sizeBytes: number;
}

const MVP_ARTIFACT: ModelArtifact = {
  modelId: 'qwen3-4b-instruct-q4_k_m',
  quantization: 'Q4_K_M',
  sizeBytes: 2_400_000_000,
  sha256: '...', // preenchido no release
  url: '...',
};
```

---

## 9. Critérios de Aceite

| ID | Critério | Verificação |
|----|----------|-------------|
| AC-M07-05-01 | MVP usa Q4_K_M por default | Config |
| AC-M07-05-02 | recommendQuantization por RAM | Unit |
| AC-M07-05-03 | JSON agents válidos com Q4_K_M | Benchmark |
| AC-M07-05-04 | Q2_K rejeitado com warning | Unit |
| AC-M07-05-05 | SHA256 validado no download | Integration |

---

## 10. Referências

- [01_llama_cpp.md](./01_llama_cpp.md)
- [04_Model_Swap.md](./04_Model_Swap.md)
- Fase 1 `03_Model_Selection.md`

---

*Q4_K_M é o sweet spot do MVP — qualidade pedagógica aceitável em hardware mainstream.*
