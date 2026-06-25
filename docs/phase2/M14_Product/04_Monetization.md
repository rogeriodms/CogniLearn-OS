# M14 — Monetização

> **Documento:** `04_Monetization.md`  
> **Estado MVP:** Gratuito — sem pagamentos in-app  
> **Activação:** Fase 7 (Marketplace) + evolução pós-Release 1.0

---

## 1. Objetivo e Escopo

Definir **modelos de monetização** do CogniLearn OS alinhados com offline-first, privacidade (M13) e roadmap Fase 7 — sem comprometer o MVP gratuito.

### Princípios

1. **MVP gratuito** — validar produto antes de cobrar
2. **Pagamento ≠ telemetria** — revenue não exige tracking learner
3. **Creators primeiro** — marketplace sustenta ecossistema
4. **Local permanece core** — premium não bloqueia estudo offline instalado

---

## 2. Evolução por Fase

| Fase | Modelo | Receita |
|------|--------|---------|
| MVP (1–5) | Gratuito | €0 |
| Release 1.0 (6) | Gratuito + tip jar opt-in (?) | Opcional |
| Fase 7 | Marketplace paid packs | Revenue share |
| Pós-F7 | Subscription Pro (?) | MRR |
| Longo prazo | Enterprise / B2B | Licenciamento |

---

## 3. Modelos de Receita

### 3.1 Comparação

| Modelo | Prós | Contras | Fit CogniLearn |
|--------|------|---------|----------------|
| **App pago upfront** | Simples | Barreira adoption | ❌ MVP |
| **Freemium** | Escala | Feature gating complexo | ⚠️ Fase 6+ |
| **Subscription** | MRR previsível | Churn; offline UX | ⚠️ Pro tier |
| **Marketplace commission** | Alinha creators | Requer volume | ✅ Fase 7 |
| **Pack avulso** | Baixo compromisso | Descoberta | ✅ Fase 7 |
| **Tip / donation** | Sem friction | Baixo volume | ⚠️ opcional |
| **Enterprise** | Alto ticket | Sales cycle | 🔮 B2B |

### 3.2 Decisão Recomendada

```mermaid
pie title Mix Receita Ano 2 (projected)
    "Marketplace commission" : 55
    "CogniLearn Pro subscription" : 30
    "First-party premium packs" : 15
```

**Primary:** Marketplace 70/30 revenue share (criador/plataforma)  
**Secondary:** CogniLearn Pro — features plataforma, não conteúdo base English

---

## 4. Marketplace Economics (Fase 7)

### 4.1 Revenue Share

| Tier criador | Share criador | Share plataforma | Notas |
|--------------|---------------|------------------|-------|
| Standard | 70% | 30% | Default |
| Featured | 75% | 25% | Curadoria CogniLearn |
| First-party | 100% | 0% | English pack, AWS oficial |

### 4.2 Pricing Guidelines

| Tipo pack | Faixa EUR | Exemplo |
|-----------|-----------|---------|
| Mini (≤50 conceitos) | €0 – €4.99 | Vocabulary topic |
| Standard | €4.99 – €19.99 | AWS SA Associate |
| Premium | €19.99 – €49.99 | Multi-level + exam sim |
| Free | €0 | Community, marketing |

**Free English pack MVP:** permanece gratuito — driver de adoption.

### 4.3 Fluxo de Pagamento

```mermaid
sequenceDiagram
    participant User
    participant App
    participant Store as App Store / Play
    participant Backend as Receipt API
    participant Creator

    User->>App: Comprar pack
    App->>Store: In-app purchase
    Store-->>App: Receipt
    App->>Backend: Validate receipt
    Backend-->>App: Entitlement packId
    App->>App: Download .ckp encrypted channel
    Note over Backend,Creator: Payout mensal agregado
```

| Aspecto | Decisão |
|---------|---------|
| Processor | App Store / Google Play (IAP) |
| Backend receipt | Mínimo — validação + entitlements |
| Dados learner | **Não** enviados ao criador |
| Offline após compra | ✅ Pack local permanente |

---

## 5. CogniLearn Pro (Subscription — Pós-F7)

### 5.1 Proposta de Valor

| Feature Free | Feature Pro |
|--------------|-------------|
| English pack | Todos packs first-party |
| 1 dispositivo | Sync opt-in 3 dispositivos (RF-011) |
| Backup manual | Backup automático encriptado |
| Dashboard base | Dashboard avançado + PDF export |
| SQLCipher opt-in | SQLCipher default + priority support |

**Não paywall:** estudo offline de conteúdo **já instalado** — Pro adiciona, não remove.

### 5.2 Pricing Indicativo

| Plano | Preço | Notas |
|-------|-------|-------|
| Pro Monthly | €6.99/mês | — |
| Pro Annual | €59.99/ano (~28% off) | Default recomendado |
| Student | €39.99/ano | Verificação futura |

*Valores indicativos — validar com pesquisa de mercado pre-launch F7.*

---

## 6. First-Party Premium Packs

Packs produzidos pela equipa CogniLearn:

| Pack | Target | Preço est. |
|------|--------|------------|
| English B2–C1 | Pós-MVP expansion | €9.99 |
| AWS Solutions Architect | Certificação | €19.99 |
| System Design Interviews | Tech careers | €14.99 |

100% revenue first-party até marketplace maduro.

---

## 7. Enterprise / B2B (Longo Prazo)

| Segmento | Oferta | Modelo |
|----------|--------|--------|
| Escolas | Multi-seat, packs curriculares | Licença anual |
| Empresas | Upskilling, analytics agregado | Per-seat |
| Editoras | White-label framework | Revenue share |

**Requisitos:** MDM deploy, admin console, SSO — fora MVP/F7.

---

## 8. Privacidade e Monetização

| Prática | Permitido? |
|---------|------------|
| Vender dados learner | ❌ Nunca |
| Ads in-app | ❌ Nunca |
| Analytics creator com PII | ❌ |
| Receipt com userId pseudónimo | ✅ |
| Agregados opt-in creator dashboard | ✅ k-anonymity |

Cross-ref: [M13 — 04_Privacy.md](../M13_Seguranca/04_Privacy.md)

---

## 9. Métricas de Negócio

### 9.1 KPIs Marketplace

| KPI | Target Ano 1 pós-F7 |
|-----|---------------------|
| Packs publicados | ≥ 20 |
| Packs pagos vendidos | ≥ 1.000 |
| GMV | ≥ €15.000 |
| Take rate efectivo | ~30% |
| Creator NPS | ≥ 40 |

### 9.2 KPIs Pro Subscription

| KPI | Target 6 meses pós-launch |
|-----|---------------------------|
| Conversion free→Pro | 3–5% |
| Annual mix | ≥ 60% |
| Churn mensal | < 5% |

---

## 10. Implementação Técnica (Alto Nível)

```typescript
export interface EntitlementService {
  hasPack(learnerId: string, packId: PackId): Promise<boolean>;
  grantPack(learnerId: string, packId: PackId, source: PurchaseSource): Promise<void>;
  isPro(learnerId: string): Promise<boolean>;
}

export type PurchaseSource =
  | 'app_store'
  | 'play_store'
  | 'promo_code'
  | 'bundle_first_party';

export interface PackPricing {
  model: 'free' | 'paid';
  amountCents?: number;
  currency?: 'EUR' | 'USD' | 'BRL';
}
```

**Storage:** entitlements em SQLite local; receipt validation online pontual (não bloqueia estudo offline pós-validação).

---

## 11. Roadmap Monetização

```mermaid
gantt
    title Monetization Timeline
    dateFormat YYYY-MM
    section MVP
        Gratuito total           :2026-06, 2026-12
    section Release 1.0
        Tip jar experimental     :2027-01, 1M
    section Fase 7
        Marketplace IAP          :2027-03, 3M
        Revenue share live       :2027-06, 1M
    section Post-F7
        CogniLearn Pro           :2027-07, 2M
        Enterprise pilot         :2028-01, 6M
```

---

## 12. Riscos

| Risco | Impacto | Mitigação |
|-------|---------|-----------|
| Store commission 30% | Margem | Volume; Pro direct |
| Pirataria .ckp | Receita creator | Signing M13 |
| Low marketplace liquidity | GMV | First-party + partners |
| Subscription churn offline | MRR | Valor Pro claro (sync, PDF) |
| Regulação IAP | Legal | Compliance store guidelines |

---

## 13. Critérios de Aceite

| ID | Critério |
|----|----------|
| AC-M14-04-01 | MVP build sem IAP SDK |
| AC-M14-04-02 | Revenue share 70/30 documentado em creator terms |
| AC-M14-04-03 | Compra pack não activa telemetria (M13) |
| AC-M14-04-04 | English pack permanece free pós-marketplace |
| AC-M14-04-05 | Estudo offline pós-compra sem re-validação diária |

---

## 14. Referências

- [Part 1 — 02_Product_Vision.md](../../CogniLearnOS_Part1_Foundation/02_Product_Vision.md)
- [M14 — 03_Marketplace.md](./03_Marketplace.md)
- [M14 — 02_MVP.md](./02_MVP.md) — escopo gratuito
- [M13 Segurança](../M13_Seguranca/04_Privacy.md)
- Part 2 C4 — Stripe fora MVP scope

---

## 15. Modelo Freemium Detalhado

| Tier | Preço | Inclui | Limites |
|------|-------|--------|---------|
| **Free** | €0 | English pack, tutor local, analytics | 1 pack activo |
| **Pack Purchase** | €5–30 | Pack individual permanente | — |
| **Pro** | €9.99/mês | Sync, PDF reports, packs Pro bundle | 3 dispositivos |
| **Creator** | 70% rev share | Publicar packs | Fee 30% platform |

---

## 16. Projeção Financeira (ilustrativa)

| Ano | Utilizadores | Conversão Pro | GMV Marketplace | ARR estimado |
|-----|--------------|---------------|-----------------|--------------|
| Y1 | 10k | 2% | €50k | €24k + €15k share |
| Y2 | 50k | 5% | €300k | €300k + €90k share |
| Y3 | 200k | 8% | €1.2M | €1.9M + €360k share |

*Assunções conservadoras; não vinculativas.*

---

## 17. Pricing Psychology

- **English free forever** — remove barreira entrada; prova valor
- **Packs premium** — ancoragem €19.99 vs curso €200
- **Pro monthly** — sync como killer feature pós-MVP
- **Annual discount** — 2 meses grátis (€99/ano)

---

## 18. IAP vs Stripe

| Canal | Uso | Fee |
|-------|-----|-----|
| App Store IAP | Pro subscription, pack in-app | 15–30% Apple |
| Stripe web | Creator payouts, B2B | 2.9% + €0.25 |
| Sideload .ckp | Power users | 0% (unsigned warning) |

**MVP:** zero IAP — tudo gratuito.

---

## 19. Creator Economics Example

Pack AWS SAA €24.99:

| Parte | Valor |
|-------|-------|
| Gross | €24.99 |
| Store fee (30%) | -€7.50 |
| Platform share (30% net) | -€5.25 |
| **Creator net** | **€12.24** |

Target: creator €500/mês = ~41 vendas/mês.

---

## 20. Ethical Monetization Principles

1. **Nunca** vender dados do utilizador
2. **Nunca** paywall em funcionalidades de privacidade
3. **Sempre** estudar offline após compra
4. **Transparente** sobre IA local vs cloud (futuro sync)
5. **English pack** permanece gratuito para sempre

---

## 21. Unit Economics — Pro Subscription

| Item | Valor/mês |
|------|-----------|
| ARPU Pro | €9.99 |
| Store fee (15%) | -€1.50 |
| Infra sync (futuro) | -€0.50 |
| **Margem bruta** | **€7.99** |

Break-even infra: ~500 subs Pro para cobrir sync + suporte.

---

## 22. Regional Pricing (futuro)

| Região | Pro mensal | Pack médio |
|--------|------------|------------|
| UE | €9.99 | €19.99 |
| Brasil | R$29.90 | R$49.90 |
| EUA | $9.99 | $19.99 |
| Índia | ₹299 | ₹499 |

Paridade PPP via App Store price tiers.

---

## 23. Métricas Monetização

| Métrica | Definição | Target Y1 |
|---------|-----------|-----------|
| ARPU | Revenue / MAU | €0.50 |
| Conversion Pro | Pro subs / MAU | 2% |
| Pack attach rate | Users com pack pago / MAU | 5% |
| LTV | ARPU × lifetime months | €15 |
| CAC | Marketing / new users | < €5 |
| LTV/CAC | — | > 3 |

---

## 24. Legal e Fiscal

| Tópico | Abordagem |
|--------|-----------|
| VAT UE | App Store handles |
| Creator tax | Stripe Connect KYC |
| Refunds | Store policy 14 dias |
| Terms of Service | Pack license CC-BY-SA default |

---

## 25. Anti-patterns a Evitar

1. Paywall em funcionalidades já gratuitas no MVP
2. Subscrição obrigatória para estudar offline
3. Ads ou sponsored content nos exercícios
4. Venda de dados anonimizados
5. Dark patterns em trial Pro


