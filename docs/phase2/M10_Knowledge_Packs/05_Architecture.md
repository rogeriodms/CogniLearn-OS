# Pack Software Architecture — Fundamentos

> **packId:** `software-architecture`  
> **Versão alvo:** 0.7.0  
> **Conceitos:** ~55  
> **Nível:** Foundational → Advanced  
> **Produto:** Framework / futuro app engenharia de software

---

## 1. Objetivo e Escopo

Especificar o **Knowledge Pack Software Architecture** para ensino offline de princípios, padrões, estilos arquitecturais, qualidade, DDD e decisões (ADRs). Alinha-se ao design do próprio CogniLearn OS como caso de estudo transversal.

### Entregáveis

- Schema `manifest.json`
- Grafo ~55 conceitos em 7 domínios
- Chunks com diagramas, trade-offs e ADRs
- Progressão Foundational → Intermediate → Advanced

---

## 2. manifest.json — software-architecture 0.7.0

```json
{
  "schemaVersion": 1,
  "packId": "software-architecture",
  "version": "0.7.0",
  "title": "Software Architecture Fundamentals",
  "description": "Princípios, padrões, estilos arquitecturais, qualidade, DDD e decisões para engenheiros de software",
  "language": "en",
  "targetAudience": "pt-BR",
  "embeddingModel": "bge-small-en-v1.5",
  "embeddingDimensions": 384,
  "contentHash": "sha256:arch07content...",
  "embeddingsHash": "sha256:arch07embed...",
  "curriculumHash": "sha256:arch07curr...",
  "conceptCount": 55,
  "documentCount": 30,
  "chunkCount": 320,
  "estimatedHours": 28,
  "minAppVersion": "1.2.0",
  "createdAt": "2026-07-01T00:00:00Z",
  "updatedAt": "2026-07-15T00:00:00Z",
  "author": "CogniLearn Content Team",
  "license": "CC-BY-SA-4.0",
  "tags": ["architecture", "design-patterns", "ddd", "microservices", "quality"],
  "rankingProfile": "balanced",
  "chunkingDefaults": {
    "strategy": "semantic",
    "maxChunkTokens": 512,
    "overlapTokens": 64
  },
  "metadata": {
    "primarySkill": "software-engineering",
    "includesCaseStudy": "cognilearn-os",
    "diagramFormat": "mermaid"
  }
}
```

---

## 3. Domínios Curriculares

| Domínio | Conceitos | Nível | difficultyBase médio |
|---------|-----------|-------|---------------------|
| principles-solid | 8 | Foundational | 0.30 |
| architectural-styles | 10 | Intermediate | 0.45 |
| design-patterns | 12 | Intermediate | 0.48 |
| ddd-tactical | 10 | Intermediate | 0.50 |
| quality-attributes | 8 | Intermediate | 0.42 |
| integration-deployment | 5 | Advanced | 0.55 |
| decision-records | 2 | Advanced | 0.40 |
| **Total** | **55** | | **0.43** |

---

## 4. Grafo Curricular

```mermaid
graph TD
    subgraph Principles["principles-solid"]
        SOLID[solid-principles-overview]
        SRP[single-responsibility]
        OCP[open-closed]
        LSP[liskov-substitution]
        ISP[interface-segregation]
        DIP[dependency-inversion]
        DRY[dry-kiss-yagni]
        COH[cohesion-coupling]
    end

    subgraph Styles["architectural-styles"]
        LAY[layered-architecture]
        HEX[hexagonal-ports-adapters]
        CLEAN[clean-architecture]
        MICRO[microservices-intro]
        MONO[monolith-modular]
        SOA[soa-vs-microservices]
        EDA[event-driven-architecture]
        SERVERLESS[serverless-architecture]
        CQRS[cqrs-event-sourcing-intro]
        P2P[peer-to-peer-intro]
    end

    subgraph Patterns["design-patterns"]
        FAC[factory-method]
        STRAT[strategy-pattern]
        OBS[observer-pattern]
        ADP[adapter-pattern]
        DEC[decorator-pattern]
        REPO[repository-pattern]
        UOW[unit-of-work]
        MVC[mvc-mvp-mvvm]
        DI[dependency-injection]
        CB[pattern-circuit-breaker]
        BULK[bulkhead-pattern]
        SAGA[saga-pattern-intro]
    end

    subgraph DDD["ddd-tactical"]
        UB[ubiquitous-language]
        BC[bounded-contexts]
        ENT[entities-value-objects]
        AGG[aggregates-roots]
        DOM[domain-events]
        APP[application-services]
        INF[infra-layer]
        ACL[anti-corruption-layer]
        CTXMAP[context-mapping]
        ES[event-storming-intro]
    end

    subgraph Quality["quality-attributes"]
        AVAIL[availability-reliability]
        SCAL[scalability-performance]
        SEC[security-architecture]
        MAINT[maintainability-modularity]
        TESTA[testability]
        OBSERV[observability-three-pillars]
        CAP[cap-theorem]
        TRADEOFF[architecture-tradeoffs]
    end

    subgraph Integration["integration-deployment"]
        API[api-design-rest-graphql]
        MSG[messaging-patterns]
        CI[ci-cd-pipeline-arch]
        CONT[containerization-docker-k8s]
        IAC[infrastructure-as-code-intro]
    end

    subgraph Decisions["decision-records"]
        ADR[architecture-decision-records]
        ATAM[atam-evaluation-intro]
    end

    SOLID --> SRP
    SOLID --> OCP
    SOLID --> LSP
    SOLID --> ISP
    SOLID --> DIP
    DRY --> COH
    COH --> LAY
    DIP --> DI
    DI --> HEX
    LAY --> CLEAN
    HEX --> CLEAN
    CLEAN --> DDD
    LAY --> MONO
    MONO --> MICRO
    MICRO --> SOA
    MICRO --> EDA
    EDA --> CQRS
    CQRS --> SAGA
    STRAT --> OCP
    ADP --> HEX
    REPO --> UOW
    REPO --> ENT
    ENT --> AGG
    AGG --> DOM
    UB --> BC
    BC --> CTXMAP
    BC --> ACL
    ES --> DOM
    CAP --> TRADEOFF
    AVAIL --> CB
    SCAL --> BULK
    SEC --> QUALITY
    OBSERV --> MAINT
    MICRO --> API
    EDA --> MSG
    CONT --> CI
    CI --> IAC
    TRADEOFF --> ADR
    ADR --> ATAM
```

---

## 5. Catálogo de Conceitos (55)

### 5.1 principles-solid (8)

| id | title | level | difficultyBase | estimatedMinutes |
|----|-------|-------|----------------|------------------|
| solid-principles-overview | SOLID Principles Overview | Foundational | 0.25 | 30 |
| single-responsibility | Single Responsibility Principle | Foundational | 0.28 | 25 |
| open-closed | Open/Closed Principle | Foundational | 0.30 | 25 |
| liskov-substitution | Liskov Substitution Principle | Foundational | 0.32 | 25 |
| interface-segregation | Interface Segregation Principle | Foundational | 0.30 | 20 |
| dependency-inversion | Dependency Inversion Principle | Foundational | 0.35 | 30 |
| dry-kiss-yagni | DRY, KISS, YAGNI | Foundational | 0.22 | 20 |
| cohesion-coupling | Cohesion and Coupling | Foundational | 0.28 | 25 |

### 5.2 architectural-styles (10)

| id | title | level | difficultyBase |
|----|-------|-------|----------------|
| layered-architecture | Layered (N-Tier) Architecture | Foundational | 0.32 |
| hexagonal-ports-adapters | Hexagonal Architecture | Intermediate | 0.42 |
| clean-architecture | Clean Architecture | Intermediate | 0.45 |
| monolith-modular | Modular Monolith | Intermediate | 0.38 |
| microservices-intro | Microservices Introduction | Intermediate | 0.48 |
| soa-vs-microservices | SOA vs Microservices | Intermediate | 0.45 |
| event-driven-architecture | Event-Driven Architecture | Intermediate | 0.50 |
| serverless-architecture | Serverless Architecture | Intermediate | 0.45 |
| cqrs-event-sourcing-intro | CQRS and Event Sourcing (intro) | Advanced | 0.55 |
| peer-to-peer-intro | Peer-to-Peer Architecture (intro) | Advanced | 0.50 |

### 5.3 design-patterns (12)

| id | title | level | difficultyBase |
|----|-------|-------|----------------|
| factory-method | Factory Method | Intermediate | 0.38 |
| strategy-pattern | Strategy Pattern | Intermediate | 0.40 |
| observer-pattern | Observer Pattern | Intermediate | 0.38 |
| adapter-pattern | Adapter Pattern | Intermediate | 0.40 |
| decorator-pattern | Decorator Pattern | Intermediate | 0.42 |
| repository-pattern | Repository Pattern | Intermediate | 0.42 |
| unit-of-work | Unit of Work | Intermediate | 0.45 |
| mvc-mvp-mvvm | MVC, MVP, MVVM | Intermediate | 0.40 |
| dependency-injection | Dependency Injection | Intermediate | 0.38 |
| pattern-circuit-breaker | Circuit Breaker | Advanced | 0.52 |
| bulkhead-pattern | Bulkhead Pattern | Advanced | 0.50 |
| saga-pattern-intro | Saga Pattern (intro) | Advanced | 0.55 |

### 5.4 ddd-tactical (10)

| id | title | level | difficultyBase |
|----|-------|-------|----------------|
| ubiquitous-language | Ubiquitous Language | Intermediate | 0.35 |
| bounded-contexts | Bounded Contexts | Intermediate | 0.42 |
| entities-value-objects | Entities vs Value Objects | Intermediate | 0.40 |
| aggregates-roots | Aggregates and Aggregate Roots | Intermediate | 0.48 |
| domain-events | Domain Events | Intermediate | 0.45 |
| application-services | Application Services | Intermediate | 0.42 |
| infra-layer | Infrastructure Layer | Intermediate | 0.38 |
| anti-corruption-layer | Anti-Corruption Layer | Advanced | 0.52 |
| context-mapping | Context Mapping | Advanced | 0.50 |
| event-storming-intro | Event Storming (intro) | Intermediate | 0.40 |

### 5.5 quality-attributes (8)

| id | title | level | difficultyBase |
|----|-------|-------|----------------|
| availability-reliability | Availability and Reliability | Intermediate | 0.40 |
| scalability-performance | Scalability and Performance | Intermediate | 0.45 |
| security-architecture | Security Architecture | Intermediate | 0.48 |
| maintainability-modularity | Maintainability and Modularity | Intermediate | 0.38 |
| testability | Testability | Intermediate | 0.35 |
| observability-three-pillars | Observability — Logs, Metrics, Traces | Intermediate | 0.42 |
| cap-theorem | CAP Theorem | Intermediate | 0.45 |
| architecture-tradeoffs | Architecture Trade-off Analysis | Advanced | 0.55 |

### 5.6 integration-deployment (5)

| id | title | level | difficultyBase |
|----|-------|-------|----------------|
| api-design-rest-graphql | API Design — REST vs GraphQL | Intermediate | 0.42 |
| messaging-patterns | Messaging Patterns | Advanced | 0.50 |
| ci-cd-pipeline-arch | CI/CD Pipeline Architecture | Intermediate | 0.40 |
| containerization-docker-k8s | Docker and Kubernetes (intro) | Intermediate | 0.45 |
| infrastructure-as-code-intro | Infrastructure as Code (intro) | Advanced | 0.48 |

### 5.7 decision-records (2)

| id | title | level | difficultyBase |
|----|-------|-------|----------------|
| architecture-decision-records | Architecture Decision Records | Advanced | 0.38 |
| atam-evaluation-intro | ATAM Evaluation (intro) | Advanced | 0.52 |

---

## 6. Progressão de Dificuldade

### 6.1 Fases de aprendizagem

| Fase | Nome | Conceitos | difficultyBase | Horas | Competências |
|------|------|-----------|----------------|-------|--------------|
| 1 | Foundations | 8 | 0.22–0.35 | 4h | SOLID, cohesion, coupling |
| 2 | Styles | 10 | 0.32–0.50 | 8h | Layered, hexagonal, clean |
| 3 | Patterns | 12 | 0.38–0.55 | 8h | GoF + enterprise patterns |
| 4 | DDD | 10 | 0.35–0.52 | 5h | Bounded contexts, aggregates |
| 5 | Quality | 8 | 0.35–0.55 | 2h | -ilities, CAP, trade-offs |
| 6 | Ops & Decisions | 7 | 0.38–0.52 | 1h | CI/CD, ADRs |

### 6.2 Sequência pedagógica

| Semana | Foco | Conceitos chave | mastery alvo |
|--------|------|-----------------|--------------|
| 1 | SOLID + Cohesion | SRP, DIP, coupling | 75% |
| 2 | Layered → Clean | layered, hexagonal, clean | 70% |
| 3 | Patterns creational/behavioral | factory, strategy, observer | 70% |
| 4 | DDD tactical | entities, aggregates, events | 65% |
| 5 | Microservices + EDA | micro, event-driven, saga | 60% |
| 6 | Quality + ADRs | CAP, tradeoffs, ADR | 65% |

### 6.3 Tabela dificuldade × tipo de conteúdo

| contentType | Foundational | Intermediate | Advanced |
|-------------|-------------|--------------|----------|
| explanation | 0.25–0.32 | 0.38–0.45 | 0.48–0.55 |
| example (code) | 0.28–0.35 | 0.40–0.48 | 0.50–0.58 |
| trade-off comparison | — | 0.45–0.52 | 0.52–0.60 |
| case study | — | 0.48–0.55 | 0.55–0.65 |
| exercise (design) | — | 0.50–0.58 | 0.58–0.70 |

### 6.4 CogniLearn OS como caso de estudo

```mermaid
flowchart TB
    subgraph CogniLearn["CogniLearn OS Architecture"]
        CORE[core/ — hexagonal]
        PACKS[knowledge-packs/ — bounded context]
        SDK[sdk/ — adapters]
        APPS[apps/ — UI layer]
    end

    CORE --> PACKS
    CORE --> SDK
    SDK --> APPS

    style CORE fill:#e1f5fe
    style PACKS fill:#fff3e0
```

| Conceito pack | Exemplo CogniLearn |
|---------------|-------------------|
| hexagonal-ports-adapters | `CurriculumPort`, `PackImportPort` |
| bounded-contexts | learning-engine vs rag-engine vs content-engine |
| repository-pattern | SQLite repositories M02 |
| architecture-decision-records | ADR-010 Knowledge Packs |
| offline-first | quality attribute — availability |

---

## 7. Chunks de Exemplo

### 7.1 Chunk explicativo — SOLID SRP

**chunkId:** `doc-solid-srp#0001`

```json
{
  "chunkId": "doc-solid-srp#0001",
  "documentId": "doc-solid-srp",
  "sequence": 1,
  "text": "## Single Responsibility Principle (SRP)\n\n> A class should have only one reason to change.\n\n**Violation example:**\n```typescript\nclass UserService {\n  createUser(data: UserDTO) { /* ... */ }\n  sendWelcomeEmail(user: User) { /* ... */ }\n  generateReport(users: User[]) { /* ... */ }\n}\n```\n\nThree reasons to change: user logic, email, reporting.\n\n**SRP-compliant split:**\n- `UserService` — user CRUD\n- `EmailService` — notifications\n- `UserReportGenerator` — reports\n\n**Benefits:**\n- Easier testing (mock one concern)\n- Smaller, focused modules\n- Parallel team ownership\n\n**CogniLearn example:** `PackImporter` validates; `IndexBuilder` indexes — separate responsibilities.",
  "metadata": {
    "conceptIds": ["single-responsibility", "solid-principles-overview"],
    "domain": "principles-solid",
    "level": "Foundational",
    "difficulty": 0.28,
    "contentType": "explanation",
    "hasCodeBlock": true,
    "caseStudy": "cognilearn-os"
  },
  "tokenEstimate": 290
}
```

### 7.2 Chunk trade-off — Microservices vs Monolith

**chunkId:** `doc-microservices#0003`

```json
{
  "chunkId": "doc-microservices#0003",
  "documentId": "doc-microservices",
  "sequence": 3,
  "text": "## Microservices vs Modular Monolith\n\n| Dimension | Modular Monolith | Microservices |\n|-----------|-----------------|---------------|\n| Deployment | Single unit | Independent services |\n| Complexity | Lower ops overhead | Network, discovery, tracing |\n| Scaling | Scale entire app | Scale individual services |\n| Data | Shared DB possible | Database per service |\n| Team | Single team OK | Requires team autonomy |\n| Testing | Integration in-process | Contract tests needed |\n| Best for | MVP, small teams | Large org, distinct domains |\n\n**Decision heuristic:**\n1. Start modular monolith with clear boundaries\n2. Extract services when **independent scaling** or **team boundaries** justify ops cost\n\n**Anti-pattern:** Microservices for a 3-person startup on day one.\n\n> Martin Fowler: \"MonolithFirst\"",
  "metadata": {
    "conceptIds": ["microservices-intro", "monolith-modular", "architecture-tradeoffs"],
    "domain": "architectural-styles",
    "level": "Intermediate",
    "difficulty": 0.52,
    "contentType": "reference"
  },
  "tokenEstimate": 275
}
```

### 7.3 Chunk DDD — Aggregates

**chunkId:** `doc-aggregates#0002`

```json
{
  "chunkId": "doc-aggregates#0002",
  "documentId": "doc-aggregates",
  "sequence": 2,
  "text": "## Aggregates and Consistency Boundaries\n\nAn **Aggregate** is a cluster of domain objects treated as a single unit for data changes. Each aggregate has an **Aggregate Root** — the only entry point for external references.\n\n**Rules (Evans):**\n1. Reference other aggregates **by ID only**\n2. One transaction modifies **one aggregate**\n3. Invariants enforced **within** aggregate boundary\n\n```typescript\n// Aggregate Root\nclass StudySession {\n  private constructor(\n    readonly id: SessionId,\n    private activities: Activity[],\n    private status: SessionStatus\n  ) {}\n\n  completeActivity(activityId: ActivityId, score: Score): DomainEvent[] {\n    // Enforce invariants here\n    this.status.assertCanComplete();\n    // ...\n    return [new ActivityCompleted(this.id, activityId, score)];\n  }\n}\n```\n\n**CogniLearn:** `StudySession`, `KnowledgePack`, `StudentProfile` are separate aggregates.",
  "metadata": {
    "conceptIds": ["aggregates-roots", "entities-value-objects", "domain-events"],
    "domain": "ddd-tactical",
    "level": "Intermediate",
    "difficulty": 0.48,
    "contentType": "example",
    "hasCodeBlock": true,
    "caseStudy": "cognilearn-os"
  },
  "tokenEstimate": 320
}
```

### 7.4 Chunk exercício — ADR

**chunkId:** `doc-adr#0001`

```json
{
  "chunkId": "doc-adr#0001",
  "documentId": "doc-adr",
  "sequence": 1,
  "text": "## Exercise: Write an ADR\n\n**Scenario:** Your team must choose between SQLite and IndexedDB for offline storage in a mobile learning app.\n\n**Template (Michael Nygard):**\n```markdown\n# ADR-NNN: Title\n\n## Status\nProposed | Accepted | Deprecated\n\n## Context\nWhat forces are at play?\n\n## Decision\nWhat did we decide?\n\n## Consequences\nPositive and negative outcomes.\n```\n\n**Your task:**\n1. List 3 context factors (offline, query complexity, platform)\n2. Write the decision (pick one)\n3. Document 2 positive + 2 negative consequences\n\n**Reference:** CogniLearn ADR-010 chose pack-as-artifact for content distribution.",
  "metadata": {
    "conceptIds": ["architecture-decision-records", "architecture-tradeoffs"],
    "domain": "decision-records",
    "level": "Advanced",
    "difficulty": 0.45,
    "contentType": "exercise",
    "caseStudy": "cognilearn-os"
  },
  "tokenEstimate": 260
}
```

### 7.5 Chunk qualidade — CAP

**chunkId:** `doc-cap-theorem#0001`

```json
{
  "chunkId": "doc-cap-theorem#0001",
  "documentId": "doc-cap-theorem",
  "sequence": 1,
  "text": "## CAP Theorem\n\nIn a distributed system, you can guarantee at most **two** of three properties:\n\n- **Consistency** — all nodes see same data simultaneously\n- **Availability** — every request gets a response\n- **Partition tolerance** — system works despite network splits\n\n```mermaid\ngraph TD\n    CAP[CAP Theorem]\n    CAP --> CP[CP — Consistency + Partition]\n    CAP --> AP[AP — Availability + Partition]\n    CAP --> CA[CA — Consistency + Availability]\n    CA -.->|not realistic in distributed| NET[Network failures happen]\n```\n\n**Real-world mapping:**\n| System | Choice | Rationale |\n|--------|--------|----------|\n| Traditional RDBMS (single node) | CA | No partition scenario |\n| MongoDB (default) | CP | Consistency during partition |\n| Cassandra | AP | Availability during partition |\n| CogniLearn offline | AP-local | Available offline; sync eventual |\n\n**Note:** PACELC extends CAP with latency trade-offs.",
  "metadata": {
    "conceptIds": ["cap-theorem", "availability-reliability", "architecture-tradeoffs"],
    "domain": "quality-attributes",
    "level": "Intermediate",
    "difficulty": 0.45,
    "contentType": "explanation"
  },
  "tokenEstimate": 305
}
```

---

## 8. curriculum.json — Fragmento

```json
{
  "schemaVersion": 1,
  "packId": "software-architecture",
  "concepts": [
    {
      "id": "solid-principles-overview",
      "title": "SOLID Principles Overview",
      "domain": "principles-solid",
      "level": "Foundational",
      "importance": 1.0,
      "estimatedMinutes": 30,
      "difficultyBase": 0.25,
      "tags": ["solid", "foundation"],
      "documentRefs": ["doc-solid-overview"],
      "unlockPolicy": { "type": "root" }
    },
    {
      "id": "hexagonal-ports-adapters",
      "title": "Hexagonal Architecture",
      "domain": "architectural-styles",
      "level": "Intermediate",
      "importance": 0.95,
      "estimatedMinutes": 40,
      "difficultyBase": 0.42,
      "tags": ["hexagonal", "ports-adapters"],
      "documentRefs": ["doc-hexagonal"],
      "unlockPolicy": { "type": "all_prerequisites", "minMastery": 70 }
    }
  ],
  "edges": [
    { "from": "solid-principles-overview", "to": "single-responsibility", "type": "requires" },
    { "from": "dependency-inversion", "to": "dependency-injection", "type": "requires" },
    { "from": "dependency-injection", "to": "hexagonal-ports-adapters", "type": "requires" },
    { "from": "layered-architecture", "to": "clean-architecture", "type": "requires" },
    { "from": "hexagonal-ports-adapters", "to": "clean-architecture", "type": "requires" },
    { "from": "clean-architecture", "to": "bounded-contexts", "type": "recommends", "weight": 0.9 },
    { "from": "monolith-modular", "to": "microservices-intro", "type": "requires" },
    { "from": "microservices-intro", "to": "soa-vs-microservices", "type": "contrasts" },
    { "from": "cap-theorem", "to": "architecture-tradeoffs", "type": "extends" },
    { "from": "architecture-tradeoffs", "to": "architecture-decision-records", "type": "requires" }
  ]
}
```

---

## 9. Estratégia RAG balanced

| Query intent | Boost | Penalize |
|--------------|-------|----------|
| "What is X pattern" | explanation | trade-off tables |
| "X vs Y when to use" | reference, contrasts | generic SOLID |
| "Design exercise" | exercise, caseStudy | pure theory |
| CogniLearn specific | caseStudy: cognilearn-os | unrelated patterns |

---

## 10. Relação com Outros Packs

| Pack | Overlap | Recomendação |
|------|---------|--------------|
| aws-saa | microservices, CAP, availability | Ler após architectural-styles |
| nodejs-fundamentals | DI, repository, layered | Paralelo após patterns |
| ai-ml-concepts | agents-tools-loop | Ler após event-driven |

---

## 11. Invariantes

| ID | Invariante |
|----|------------|
| INV-M10-ARCH-01 | solid-principles-overview é nó root |
| INV-M10-ARCH-02 | ADR concept requer architecture-tradeoffs |
| INV-M10-ARCH-03 | ≥5 chunks com caseStudy cognilearn-os |
| INV-M10-ARCH-04 | DDD domain ≥ 8 conceitos |

---

## 12. Critérios de Aceite

| ID | Critério |
|----|----------|
| AC-M10-05-01 | manifest software-architecture 0.7.0 válido |
| AC-M10-05-02 | 55 conceitos em 7 domínios |
| AC-M10-05-03 | SOLID completo (5 princípios + overview) |
| AC-M10-05-04 | DDD tactical ≥ 8 conceitos |
| AC-M10-05-05 | ≥3 chunks caseStudy CogniLearn |
| AC-M10-05-06 | Trade-off micro vs monolith documentado |
| AC-M10-05-07 | ADR exercise template incluído |
| AC-M10-05-08 | rankingProfile balanced |
| AC-M10-05-09 | Grafo acíclico |
| AC-M10-05-10 | Pack ≤ 16 MB |

---

## 13. Referências

- Evans, E. — *Domain-Driven Design*
- Martin, R. — *Clean Architecture*
- Richards, M. — *Software Architecture Patterns*
- [00_README.md](./00_README.md)
- [02_AWS.md](./02_AWS.md)
- `docs/phase2/00_Framework_Architecture.md`
- `docs/CogniLearnOS_Part2_Architecture/08_ADRs.md`

---

*Software Architecture Pack — princípios e padrões offline, com CogniLearn OS como caso de estudo.*
