# Clean Architecture

## Introdução

O CogniLearn OS adopta **Clean Architecture** (Uncle Bob) como esqueleto interno de cada pacote em `packages/`. O objectivo não é burocracia em camadas, mas **proteger o domínio pedagógico e cognitivo** de frameworks voláteis — React Native, Expo, Drizzle, llama.cpp — garantindo que regras de negócio sejam testáveis em milissegundos, sem dispositivo, sem GPU e sem base de dados real.

Este documento define as quatro camadas canónicas, as suas responsabilidades, exemplos concretos no contexto CogniLearn e as regras de comunicação entre elas.

---

## As Quatro Camadas

```mermaid
flowchart TB
    subgraph ui [UI — apps/mobile]
        Screens[Screens & Components]
        Hooks[Hooks de apresentação]
    end

    subgraph application [Application]
        UC[Use Cases]
        DTO[DTOs / Commands / Queries]
        AppPorts[Ports de aplicação]
    end

    subgraph domain [Domain]
        ENT[Entidades & Agregados]
        VO[Value Objects]
        DE[Domain Events]
        DS[Domain Services]
        RepoPorts[Repository Interfaces]
    end

    subgraph infrastructure [Infrastructure]
        DrizzleRepo[Drizzle Repositories]
        LlamaAdapter[Llama.cpp Adapter]
        FileSystem[File System Adapter]
        EventBus[Event Bus Local]
    end

    Screens --> UC
    Hooks --> UC
    UC --> ENT
    UC --> RepoPorts
    UC --> AppPorts
    DS --> ENT
    DrizzleRepo -.->|implements| RepoPorts
    LlamaAdapter -.->|implements| AppPorts
    FileSystem -.->|implements| AppPorts
    EventBus -.->|publishes| DE
```

### Regra de Dependência

> **O código só pode depender em direcção ao domínio.**

Setas de importação válidas:

```
UI → Application → Domain ← Infrastructure
```

A infraestrutura **implementa** interfaces definidas no domínio ou na aplicação; nunca o contrário.

---

## Camada Domain

### Responsabilidade

Contém a **lógica de negócio pura** e as invariantes do bounded context. Não conhece SQLite, React, llama.cpp nem o sistema de ficheiros.

### O que pertence ao Domain

| Artefacto | Exemplo no `memory-engine` |
|-----------|---------------------------|
| Entidade | `MasteryRecord`, `EpisodicMemory` |
| Value Object | `ConceptId`, `MasteryScore`, `RetentionInterval` |
| Agregado | `LearnerMemory` (root) |
| Domain Event | `AttemptRecorded`, `MasteryUpdated` |
| Domain Service | `SpacedRepetitionCalculator` |
| Repository Interface | `IMasteryRepository` |
| Domain Error | `InvalidMasteryTransitionError` |

### Exemplo: Value Object

```typescript
// packages/memory-engine/src/domain/value-objects/mastery-score.ts

export class MasteryScore {
  private constructor(private readonly value: number) {}

  static create(raw: number): MasteryScore {
    if (raw < 0 || raw > 1 || Number.isNaN(raw)) {
      throw new InvalidMasteryScoreError(raw);
    }
    return new MasteryScore(raw);
  }

  get value(): number {
    return this.value;
  }

  applyDelta(delta: number): MasteryScore {
    return MasteryScore.create(
      Math.min(1, Math.max(0, this.value + delta))
    );
  }
}
```

### O que NÃO pertence ao Domain

- Decorators Drizzle (`@Table`, `@Column`)
- `fetch`, `axios`, APIs HTTP
- `import { llm } from '@cognilearn/llm-runtime'`
- Componentes React
- `Date.now()` directo (injectar `Clock` via application)

---

## Camada Application

### Responsabilidade

Orquestra casos de uso: recebe commands/queries, coordena entidades e ports, devolve DTOs. É a **API pública** que a UI e outros engines consomem.

### O que pertence à Application

| Artefacto | Exemplo no `learning-engine` |
|-----------|------------------------------|
| Use Case | `StartSessionUseCase`, `SubmitAnswerUseCase` |
| Command / Query | `StartSessionCommand`, `GetSessionSummaryQuery` |
| DTO | `SessionSummaryDto`, `ActivityDto` |
| Application Port | `ITeacherPort`, `IPlannerPort` |
| Unit of Work | `ISessionUnitOfWork` (interface) |
| Application Service | `SessionOrchestrator` (fino) |

### Exemplo: Use Case

```typescript
// packages/learning-engine/src/application/use-cases/submit-answer.use-case.ts

export class SubmitAnswerUseCase {
  constructor(
    private readonly sessionRepo: ISessionRepository,
    private readonly memoryPort: IMemoryPort,
    private readonly examinerPort: IExaminerPort,
    private readonly eventPublisher: IDomainEventPublisher,
  ) {}

  async execute(command: SubmitAnswerCommand): Promise<AnswerResultDto> {
    const session = await this.sessionRepo.findById(command.sessionId);
    if (!session) throw new SessionNotFoundError(command.sessionId);

    const evaluation = await this.examinerPort.evaluate({
      activityId: command.activityId,
      answer: command.answer,
    });

    session.recordAttempt(evaluation);
    await this.sessionRepo.save(session);

    await this.memoryPort.recordAttempt({
      learnerId: session.learnerId,
      conceptId: evaluation.conceptId,
      outcome: evaluation.outcome,
    });

    await this.eventPublisher.publishAll(session.pullEvents());

    return AnswerResultMapper.toDto(evaluation);
  }
}
```

### Princípios dos Use Cases

1. **Um use case = uma intenção do utilizador** (ou do sistema).
2. **Transacções** começam e terminam aqui (ou no Unit of Work).
3. **Sem lógica de apresentação** — DTOs são dados, não JSX.
4. **Ports para outros bounded contexts** — nunca importar infra de outro engine.

---

## Camada Infrastructure

### Responsabilidade

Implementa as interfaces (ports) definidas acima. Contém todo o código "sujo" e substituível: SQL, ficheiros, bindings nativos, filas.

### O que pertence à Infrastructure

| Artefacto | Exemplo |
|-----------|---------|
| Repository impl | `DrizzleMasteryRepository` |
| ORM schema | `packages/memory-engine/src/infrastructure/persistence/schema.ts` |
| Adapter LLM | `LlamaCppLlmAdapter implements LlmPort` |
| Mapper | `MasteryRecordMapper.toDomain(row)` |
| Event handler | `OnMasteryUpdatedAnalyticsHandler` |
| Migrations | Drizzle migration files |

### Exemplo: Repository

```typescript
// packages/memory-engine/src/infrastructure/persistence/drizzle-mastery.repository.ts

export class DrizzleMasteryRepository implements IMasteryRepository {
  constructor(private readonly db: CogniLearnDatabase) {}

  async findByLearnerAndConcept(
    learnerId: LearnerId,
    conceptId: ConceptId,
  ): Promise<MasteryRecord | null> {
    const row = await this.db.query.masteryRecords.findFirst({
      where: and(
        eq(masteryRecords.learnerId, learnerId.value),
        eq(masteryRecords.conceptId, conceptId.value),
      ),
    });
    return row ? MasteryRecordMapper.toDomain(row) : null;
  }

  async save(record: MasteryRecord): Promise<void> {
    await this.db
      .insert(masteryRecords)
      .values(MasteryRecordMapper.toPersistence(record))
      .onConflictDoUpdate({ /* ... */ });
  }
}
```

### Mappers

Os mappers vivem em **infrastructure** porque conhecem o formato de persistência. O domínio nunca vê rows SQL.

---

## Camada UI

### Responsabilidade

Apresentação e interacção. Vive em `apps/mobile`, não nos packages (excepto componentes de design system se extraídos no futuro).

### O que pertence à UI

| Artefacto | Localização |
|-----------|-------------|
| Screens | `apps/mobile/app/(session)/` |
| Componentes visuais | `apps/mobile/src/ui/components/` |
| Hooks de apresentação | `apps/mobile/src/ui/hooks/` |
| Navegação | Expo Router |
| Estado local de UI | Zustand / React state (não domínio) |
| Composition Root | `apps/mobile/src/composition/di.ts` |

### Exemplo: Screen fina

```typescript
// apps/mobile/app/(session)/active.tsx

export default function ActiveSessionScreen() {
  const { session, submitAnswer, isLoading } = useActiveSession();

  return (
    <SessionLayout>
      <ActivityCard activity={session.currentActivity} />
      <AnswerInput onSubmit={submitAnswer} disabled={isLoading} />
    </SessionLayout>
  );
}
```

O hook `useActiveSession` chama use cases do `learning-engine` — nunca repositórios directamente.

---

## Composition Root (Injeção de Dependências)

A **única** pasta que conhece implementações concretas de todos os adapters é o composition root em `apps/mobile`:

```mermaid
flowchart TB
    DI[composition/di.ts] --> UC[Use Cases]
    DI --> Repos[Drizzle Repos]
    DI --> LLM[Llama Adapter]
    DI --> Bus[Event Bus]

    UI[Screens] --> UC
```

```typescript
// apps/mobile/src/composition/di.ts (conceptual)

export function createLearningModule(db: CogniLearnDatabase) {
  const masteryRepo = new DrizzleMasteryRepository(db);
  const memoryPort = new MemoryEngineAdapter(masteryRepo, eventBus);
  const examinerPort = new ExaminerEngineAdapter(createExaminerModule(db));
  const sessionRepo = new DrizzleSessionRepository(db);

  const submitAnswer = new SubmitAnswerUseCase(
    sessionRepo,
    memoryPort,
    examinerPort,
    eventBus,
  );

  return { submitAnswer, /* ... */ };
}
```

**Engines não instanciam adapters de outros engines** — a composição é responsabilidade da app (ou de testes).

---

## Ports & Adapters (Hexagonal)

Cada port é uma interface pequena e coesa:

| Port | Camada | Implementação típica |
|------|--------|---------------------|
| `IMasteryRepository` | Domain | `DrizzleMasteryRepository` |
| `LlmPort` | Application (`llm-runtime`) | `LlamaCppAdapter` |
| `IEmbeddingPort` | Application | `BgeSmallAdapter` |
| `IKnowledgePackStore` | Application | `FileSystemPackStore` |
| `IDomainEventPublisher` | Application | `InMemoryEventBus` |
| `IClock` | Application | `SystemClock` / `FakeClock` (testes) |

### Port de LLM (exemplo cross-package)

```typescript
// packages/llm-runtime/src/application/ports/llm.port.ts

export interface LlmCompleteRequest {
  systemPrompt: string;
  userPrompt: string;
  maxTokens: number;
  temperature: number;
}

export interface LlmPort {
  complete(request: LlmCompleteRequest): Promise<string>;
  isReady(): boolean;
  unload(): Promise<void>;
}
```

O `teacher-engine` depende de `LlmPort`, não de llama.cpp.

---

## Fluxo de Dados por Camada

```mermaid
sequenceDiagram
    participant UI as UI
    participant APP as Application
    participant DOM as Domain
    participant INF as Infrastructure

    UI->>APP: SubmitAnswerCommand
    APP->>DOM: session.recordAttempt()
    DOM-->>APP: domain events
    APP->>INF: sessionRepo.save()
    INF->>INF: Drizzle INSERT/UPDATE
    APP->>INF: eventPublisher.publish()
    APP-->>UI: AnswerResultDto
```

---

## Testes por Camada

| Camada | Tipo de teste | Dependências |
|--------|--------------|--------------|
| Domain | Unit puro | Nenhuma |
| Application | Unit com mocks | Ports mockadas |
| Infrastructure | Integração | SQLite in-memory, fixtures |
| UI | Component + E2E | MSW / mocks de use cases |

### Exemplo: teste de domínio

```typescript
describe('MasteryScore', () => {
  it('clamps delta to range 0..1', () => {
    const score = MasteryScore.create(0.9);
    expect(score.applyDelta(0.5).value).toBe(1);
  });
});
```

### Exemplo: teste de use case

```typescript
it('records attempt in memory port after evaluation', async () => {
  const memoryPort = createMockMemoryPort();
  const useCase = new SubmitAnswerUseCase(
    fakeSessionRepo,
    memoryPort,
    fakeExaminer,
    fakePublisher,
  );
  await useCase.execute(validCommand);
  expect(memoryPort.recordAttempt).toHaveBeenCalledOnce();
});
```

---

## Erros e Resultados

### Hierarquia de erros

```
CogniLearnError (shared)
├── DomainError (por engine)
│   ├── InvalidMasteryScoreError
│   └── SessionNotFoundError
├── ApplicationError
│   └── PortUnavailableError
└── InfrastructureError
    ├── DatabaseMigrationError
    └── ModelLoadError
```

### Padrão Result (opcional em shared)

```typescript
type Result<T, E extends CogniLearnError> =
  | { ok: true; value: T }
  | { ok: false; error: E };
```

Use cases podem devolver `Result` em vez de throw para fluxos esperados (ex: pack não encontrado).

---

## Mapeamento Clean Architecture × DDD

| Clean Architecture | DDD |
|-------------------|-----|
| Entidade / Agregado | Domain |
| Domain Service | Domain |
| Repository Interface | Domain |
| Use Case | Application |
| ACL (Anti-Corruption Layer) | Infrastructure (adapter para outro context) |
| Read Model | Infrastructure ou `digital-twin` |

---

## Violações Comuns e Correções

| Violação | Sintoma | Correção |
|----------|---------|----------|
| Entity com `@column` Drizzle | Domínio acoplado ao ORM | Extrair schema para infrastructure |
| Use case importa `expo-file-system` | Application acoplada à plataforma | Criar `IFileStore` port |
| Screen chama `db.insert()` | UI acoplada ao SQLite | Chamar use case |
| Domain importa DTO | Dependência invertida | Mapper na application |
| Lógica de negócio no adapter | Regra duplicada / untested | Mover para domain service |

---

## Checklist de Review (Clean Architecture)

- [ ] Ficheiros em `domain/` têm zero imports de `infrastructure/` ou `drizzle-orm`?
- [ ] Use cases expostos na API pública (`index.ts`)?
- [ ] Novas integrações externas têm port + adapter?
- [ ] Testes de domínio não usam `async` desnecessário?
- [ ] Composition root actualizado com novos bindings?
- [ ] Mappers bidireccionais testados com fixtures?

---

## Resumo

Clean Architecture no CogniLearn OS isola **regras pedagógicas** no domínio, **orquestração** na aplicação, **detalhes técnicos** na infraestrutura e **experiência** na UI mobile. Ports permitem trocar SQLite, llama.cpp e embeddings sem tocar no domínio. O composition root na app mobile é o único sítio onde o grafo de dependências concreto é montado.
