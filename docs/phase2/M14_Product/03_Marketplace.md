# M14 — Marketplace (Fase 7)

> **Documento:** `03_Marketplace.md`  
> **Fase roadmap:** 7 (pós Release 1.0)  
> **Dependências:** Fase 6 UI estável, M10 Knowledge Packs, M13 Pack signing

---

## 1. Objetivo e Escopo

Especificar o **ecossistema aberto de Knowledge Packs**: SDK para criadores, validação de `.ckp`, marketplace browse/install, assinatura digital e métricas opt-in — transformando o CogniLearn OS de app single-pack em **plataforma de aprendizado**.

### Pré-requisitos (Não Antecipar)

| Requisito | Razão |
|-----------|-------|
| MVP + Release 1.0 shipped | Schema .ckp estável |
| English Pack curado | Referência de qualidade |
| Pack Validator CLI | Gate de qualidade |
| UI polida (Fase 6) | Browse experience |
| M13 signing | Mitiga S-02 STRIDE |

---

## 2. Visão do Ecossistema

```mermaid
graph TB
    Creator[Criador de Conteúdo] --> SDK[Knowledge Pack SDK]
    SDK --> Pack[.ckp pack]
    Pack --> Validate[Validator CLI]
    Validate --> Sign[Assinatura digital]
    Sign --> Market[Marketplace]
    Market --> User[Estudante]
    User --> Import[Import local offline]
    Import --> CLOS[CogniLearn OS]

    subgraph Monetização["Monetização (ver 04)"]
        Market --> Payment[Pagamento]
        Payment --> Creator
    end
```

---

## 3. Entregáveis Fase 7

| Entregável | RF | Prioridade | Módulo |
|------------|-----|------------|--------|
| Knowledge Pack SDK | RF-015 | P1 | M10, tooling |
| Pack Validator CLI | — | P0 | CLI repo |
| Marketplace UI | RF-016 | P1 | M09 |
| Pack Signing | RF-017 | P1 | M13, M10 |
| Creator Dashboard | — | P2 | Web opt-in |
| Revenue Share | — | P2 | M14-04 |
| Pack categories | — | P1 | M10 |
| Community packs | — | P2 | Marketplace |

---

## 4. Knowledge Pack SDK (RF-015)

### 4.1 Capacidades

| Ferramenta | Descrição |
|------------|-----------|
| `ckp init` | Scaffold manifest + estrutura |
| `ckp validate` | Schema, grafo, lições, embeddings |
| `ckp build` | Gera .ckp com checksums |
| `ckp sign` | Assina com chave criador (Fase 7) |
| `ckp preview` | Render local de lição (dev) |

### 4.2 Estrutura Authoring

```
my-pack/
├── manifest.json          # schema v1.0+
├── knowledge_graph.json
├── lessons/
│   └── *.md
├── exercises/
│   └── *.yaml
├── assets/
│   └── images/
└── embeddings/            # opcional pré-computado
    └── chunks.bin
```

### 4.3 manifest.json (extensões marketplace)

```json
{
  "id": "pack-aws-saa-c03",
  "version": "1.2.0",
  "schemaVersion": "1.0",
  "title": "AWS SA Associate",
  "author": {
    "id": "creator-uuid",
    "displayName": "Cloud Academy PT"
  },
  "domain": "certification",
  "language": "pt-PT",
  "levels": ["associate"],
  "price": {
    "model": "paid",
    "amountCents": 1499,
    "currency": "EUR"
  },
  "signature": {
    "algorithm": "ed25519",
    "publicKeyId": "key-2026-01",
    "value": "base64..."
  }
}
```

---

## 5. Pack Validator CLI

```typescript
export interface ValidationReport {
  valid: boolean;
  packId: string;
  errors: ValidationIssue[];
  warnings: ValidationIssue[];
  stats: {
    conceptCount: number;
    lessonCount: number;
    exerciseCount: number;
    estimatedIndexMinutes: number;
  };
}

export type ValidationIssueCode =
  | 'MANIFEST_INVALID'
  | 'GRAPH_CYCLE'
  | 'ORPHAN_CONCEPT'
  | 'LESSON_REF_MISSING'
  | 'EMBEDDING_DIM_MISMATCH'
  | 'SIGNATURE_INVALID'
  | 'SIZE_EXCEEDS_LIMIT';
```

### Regras P0

| Regra | Limite |
|-------|--------|
| Tamanho pack | ≤ 500 MB (configurável) |
| Conceitos grafo | ≥ 10 |
| Lições | ≥ 5 |
| schemaVersion | Compatível com app |
| Assinatura | Obrigatória packs marketplace (não sideload) |

---

## 6. Marketplace UI (RF-016)

### 6.1 Fluxos

```mermaid
stateDiagram-v2
    [*] --> Browse: Tab Marketplace
    Browse --> Detail: Seleccionar pack
    Detail --> Purchase: Pack pago
    Detail --> Download: Pack gratuito
    Purchase --> Download: Pagamento OK
    Download --> Import: .ckp local
    Import --> Indexed: Indexação RAG
    Indexed --> [*]: Pronto a estudar
```

### 6.2 Ecrãs (M09)

| ID | Ecrã | Descrição |
|----|------|-----------|
| SCR-030 | Marketplace Home | Categorias, featured, search |
| SCR-031 | Pack Detail | Preview, rating, autor, preço |
| SCR-032 | My Packs | Instalados + updates |
| SCR-033 | Creator Profile | Packs do autor (opt-in) |

### 6.3 Offline-First Marketplace

| Modo | Comportamento |
|------|---------------|
| Online | Browse catálogo, download .ckp |
| Offline | Cache catálogo 7 dias; packs instalados funcionam |
| Sync | Background refresh quando rede disponível |

**Princípio:** estudo **nunca** depende de rede após install.

---

## 7. Pack Signing (RF-017)

Mitiga ameaça **S-02** (pack falsificado):

```typescript
export interface PackSignatureVerifier {
  verify(manifest: PackManifest, publicKey: PublicKey): Promise<boolean>;
  getTrustedKeys(): PublicKey[];
}

// Chaves confiáveis:
// 1. CogniLearn official (English, curados)
// 2. Creators verificados (marketplace)
// 3. Sideload unsigned → warning UI, não bloqueio
```

### Fluxo de Verificação na Importação

```mermaid
sequenceDiagram
    participant App
    participant Verifier
    participant RAG

    App->>Verifier: verify(manifest.signature)
    alt assinatura válida
        Verifier-->>App: OK
        App->>RAG: index pack
    else assinatura inválida + marketplace origin
        Verifier-->>App: REJECT
    else sideload unsigned
        Verifier-->>App: WARN
        App->>User: Confirmar risco
    end
```

---

## 8. Creator Dashboard (P2, Opt-in)

| Métrica | Agregação | Privacidade |
|---------|-----------|-------------|
| Instalações pack | Contagem | Sem PII learner |
| Rating médio | Agregado | k-anonymity ≥ 10 |
| Completion rate | Agregado | Opt-in apenas |

**Sem** dados individuais de sessão — alinhado M13-04.

---

## 9. Categorias de Packs

| Categoria | Exemplos | Fase |
|-----------|----------|------|
| Languages | English, Spanish | MVP English → expand |
| Certification | AWS, Azure | Fase 7 launch |
| Programming | Node.js, Python | M10 specs |
| Architecture | System design | M10 specs |
| AI/ML | Fundamentals | M10 specs |
| Custom | Comunidade | P2 |

---

## 10. Integração com Core

| Componente | Integração |
|------------|------------|
| M06 RAG | Re-index após import |
| M10 | Schema .ckp v1.0+ |
| M05 Learning | Grafo por pack |
| M13 | Verificação assinatura |
| M14-04 | Pricing no manifest |

---

## 11. Critérios de Conclusão Fase 7

- [ ] SDK documentado com pack exemplo funcional
- [ ] Validator CLI integrado CI criadores
- [ ] ≥ 3 packs terceiros validados e publicados
- [ ] Marketplace browseable com cache offline
- [ ] Pack signing verificado na importação marketplace
- [ ] Revenue share operacional (ver Monetization)

---

## 12. Critérios de Aceite

| ID | Critério |
|----|----------|
| AC-M14-03-01 | SDK `ckp validate` reproduzível em CI |
| AC-M14-03-02 | Import pack assinado passa; falsificado falha |
| AC-M14-03-03 | Estudo offline pós-download sem rede |
| AC-M14-03-04 | Sideload unsigned mostra warning, não crash |
| AC-M14-03-05 | Catálogo cache 7 dias offline |

---

## 13. Riscos

| Risco | Mitigação |
|-------|-----------|
| Qualidade packs baixa | Validator + curadoria inicial |
| Fragmentação schema | schemaVersion strict |
| Pirataria .ckp | Signing + watermark metadata |
| Marketplace vazio | 3 packs first-party + partners |

---

## 14. Referências

- [Part 1 — 10_Roadmap Fase 7](../../CogniLearnOS_Part1_Foundation/10_Roadmap.md)
- [M10 Knowledge Packs](../M10_Knowledge_Packs/00_README.md)
- [M13 — 04_Privacy STRIDE S-02](../M13_Seguranca/04_Privacy.md)
- [M14 — 04_Monetization.md](./04_Monetization.md)
- Part 6 — Knowledge Packs overview

---

## 15. Pack SDK — API Surface (Fase 7)

```typescript
// @cognilearn/pack-sdk
export interface PackSdk {
  validate(packPath: string): Promise<ValidationReport>;
  build(sourceDir: string, outputPath: string): Promise<BuildResult>;
  sign(packPath: string, privateKey: string): Promise<void>;
  generateEmbeddings(packPath: string, model: string): Promise<void>;
}

interface ValidationReport {
  valid: boolean;
  errors: ValidationError[];
  warnings: ValidationWarning[];
  stats: { concepts: number; chunks: number; documents: number };
}
```

---

## 16. Creator Workflow

```mermaid
flowchart LR
    A[Author content MD] --> B[Build curriculum.json]
    B --> C[pack-sdk build]
    C --> D[pack-sdk validate]
    D --> E{Pass?}
    E -->|No| A
    E -->|Yes| F[pack-sdk sign]
    F --> G[Upload to marketplace]
    G --> H[Curator review]
    H --> I[Published]
```

---

## 17. Marketplace UI — Ecrãs (Fase 7)

| ID | Ecrã | Descrição |
|----|------|-----------|
| SCR-M01 | Browse | Categorias, search, featured |
| SCR-M02 | Pack Detail | Preview, reviews, buy |
| SCR-M03 | My Packs | Installed + updates |
| SCR-M04 | Creator Dashboard | Sales, analytics opt-in |

---

## 18. Curadoria e Qualidade

| Nível | Critério | Acção |
|-------|----------|-------|
| Auto | Validator pass | Publish automatic |
| Manual | Primeiro pack criador | Human review 48h |
| Flag | User report | Suspend + review |
| Premium | Partner oficial | Fast-track |

---

## 19. Exemplo manifest marketplace

```json
{
  "marketplace": {
    "listingId": "aws-saa-prep",
    "priceUsd": 19.99,
    "revenueShareCreator": 0.70,
    "previewConcepts": ["ec2-basics", "s3-overview"],
    "screenshots": ["assets/screen1.png"],
    "creatorId": "creator_xyz",
    "signedAt": "2026-01-01T00:00:00Z",
    "signatureAlgorithm": "ed25519"
  }
}
```

---

## 20. Timeline Marketplace

| Marco | Data relativa | Entregável |
|-------|---------------|------------|
| SDK alpha | F7 S1 | CLI validate + build |
| SDK beta | F7 S4 | Docs + example pack |
| Marketplace internal | F7 S8 | Browse first-party |
| Public launch | F7 S12 | 3 third-party packs |
| Revenue share live | F7 S12 | Stripe Connect |

