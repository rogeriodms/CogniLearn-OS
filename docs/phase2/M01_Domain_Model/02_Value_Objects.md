# M01 — Value Objects

> **Documento:** 02_Value_Objects.md · **Módulo:** M01 Domain Model  
> **Versão:** 1.0.0 · **Dependências:** [01_Entities](./01_Entities.md), [00_README](./00_README.md)

---

## 1. Objetivo e Escopo

Value Objects (VOs) são tipos **imutáveis** definidos pelo seu valor, não por identidade. Este documento especifica:

- Catálogo completo de VOs do CogniLearn OS
- Factories com validação e erros de domínio
- Operações seguras (`with*`, `clamp`, `equals`)
- Relação VO ↔ entidade ↔ contexto
- Testes de aceite por VO

**Princípio:** Preferir VOs a primitivos (`string`, `number`) para invariantes de domínio.

---

## 2. Arquitectura de VOs Partilhados

```typescript
// packages/shared/src/domain/value-object.ts

export abstract class ValueObject<T> {
  protected readonly props: T;

  protected constructor(props: T) {
    this.props = Object.freeze(props);
  }

  equals(other: ValueObject<T>): boolean {
    return JSON.stringify(this.props) === JSON.stringify(other.props);
  }
}

export class DomainError extends Error {
  constructor(
    public readonly code: DomainErrorCode,
    message: string,
    public readonly details?: Record<string, unknown>,
  ) {
    super(message);
    this.name = 'DomainError';
  }
}

export type DomainErrorCode =
  | 'INVALID_RANGE'
  | 'INVALID_FORMAT'
  | 'INVALID_COMBINATION'
  | 'EMPTY_VALUE'
  | 'VERSION_MISMATCH';
```

```typescript
// packages/shared/src/domain/result.ts

export type DomainResult<T> =
  | { ok: true; value: T; events?: DomainEvent[] }
  | { ok: false; error: DomainError };
```

---

## 3. Identificadores Tipados (Branded Types)

### 3.1 Catálogo de IDs

```typescript
// packages/shared/src/domain/ids.ts

export type Brand<T, B extends string> = T & { readonly __brand: B };

export type LearnerId = Brand<string, 'LearnerId'>;
export type SessionId = Brand<string, 'SessionId'>;
export type ActivityId = Brand<string, 'ActivityId'>;
export type AttemptId = Brand<string, 'AttemptId'>;
export type ConceptId = Brand<string, 'ConceptId'>;
export type PackId = Brand<string, 'PackId'>;
export type PlanId = Brand<string, 'PlanId'>;
export type GoalId = Brand<string, 'GoalId'>;
export type AssessmentId = Brand<string, 'AssessmentId'>;
export type QuestionId = Brand<string, 'QuestionId'>;
export type RubricId = Brand<string, 'RubricId'>;
export type DocumentId = Brand<string, 'DocumentId'>;
export type ChunkId = Brand<string, 'ChunkId'>;
export type CorpusId = Brand<string, 'CorpusId'>;
export type EpisodeId = Brand<string, 'EpisodeId'>;
export type JournalId = Brand<string, 'JournalId'>;
export type EventId = Brand<string, 'EventId'>;
export type MasteryRecordId = Brand<string, 'MasteryRecordId'>;
export type QueryId = Brand<string, 'QueryId'>;
export type StreamId = Brand<string, 'StreamId'>;
```

### 3.2 Factories de ID

```typescript
// packages/shared/src/domain/id-factories.ts

const UUID_V4_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export function createLearnerId(raw: string): LearnerId {
  if (!UUID_V4_REGEX.test(raw)) {
    throw new DomainError('INVALID_FORMAT', `Invalid LearnerId: ${raw}`);
  }
  return raw as LearnerId;
}

export function createSessionId(raw?: string): SessionId {
  const id = raw ?? crypto.randomUUID();
  if (!UUID_V4_REGEX.test(id)) {
    throw new DomainError('INVALID_FORMAT', `Invalid SessionId: ${id}`);
  }
  return id as SessionId;
}

export function createConceptId(packSlug: string, conceptSlug: string): ConceptId {
  const slugRegex = /^[a-z0-9][a-z0-9_-]{0,63}$/;
  if (!slugRegex.test(packSlug) || !slugRegex.test(conceptSlug)) {
    throw new DomainError(
      'INVALID_FORMAT',
      `Invalid concept slug: ${packSlug}:${conceptSlug}`,
    );
  }
  return `${packSlug}:${conceptSlug}` as ConceptId;
}

export function parseConceptId(id: ConceptId): { packSlug: string; conceptSlug: string } {
  const idx = id.indexOf(':');
  if (idx <= 0) {
    throw new DomainError('INVALID_FORMAT', `ConceptId must be pack:concept, got ${id}`);
  }
  return {
    packSlug: id.slice(0, idx),
    conceptSlug: id.slice(idx + 1),
  };
}
```

| VO | Formato | Exemplo válido | Exemplo inválido |
|----|---------|----------------|------------------|
| `LearnerId` | UUID v4 | `a1b2c3d4-e5f6-4789-a012-3456789abcde` | `learner-1` |
| `ConceptId` | `{pack}:{concept}` | `english:present-perfect` | `PresentPerfect` |
| `PackId` | slug + semver no manifest | `english@1.2.0` | `English Pack` |
| `SessionId` | UUID v4 | gerado em runtime | string vazia |

---

## 4. MasteryLevel

**Domínio:** Grau de domínio de um conceito pelo aprendiz. Intervalo fechado [0, 1].

```typescript
// packages/memory-engine/src/domain/value-objects/mastery-level.ts

export class MasteryLevel extends ValueObject<{ value: number }> {
  static readonly MIN = 0;
  static readonly MAX = 1;
  static readonly MASTERY_THRESHOLD = 0.8;
  static readonly REVIEW_THRESHOLD = 0.6;

  private constructor(value: number) {
    super({ value });
  }

  static create(raw: number): MasteryLevel {
    if (!Number.isFinite(raw)) {
      throw new DomainError('INVALID_RANGE', 'MasteryLevel must be finite');
    }
    if (raw < MasteryLevel.MIN || raw > MasteryLevel.MAX) {
      throw new DomainError('INVALID_RANGE', `MasteryLevel must be in [0,1], got ${raw}`);
    }
    return new MasteryLevel(raw);
  }

  static zero(): MasteryLevel {
    return new MasteryLevel(0);
  }

  get value(): number {
    return this.props.value;
  }

  applyDelta(delta: number): MasteryLevel {
    const next = Math.min(MasteryLevel.MAX, Math.max(MasteryLevel.MIN, this.value + delta));
    return new MasteryLevel(next);
  }

  isMastered(): boolean {
    return this.value >= MasteryLevel.MASTERY_THRESHOLD;
  }

  needsReview(): boolean {
    return this.value < MasteryLevel.REVIEW_THRESHOLD;
  }

  distanceTo(target: MasteryLevel): number {
    return Math.abs(this.value - target.value);
  }
}
```

| Operação | Entrada | Saída | Notas |
|----------|---------|-------|-------|
| `create(0.75)` | 0.75 | OK | — |
| `create(1.1)` | 1.1 | `INVALID_RANGE` | — |
| `applyDelta(0.15)` | 0.75 | 0.9 | clamped em 1 |
| `applyDelta(-0.2)` | 0.1 | 0 | clamped em 0 |

**AC:** AC-M01-02-01 — `MasteryLevel.create` rejeita NaN, Infinity, valores fora de [0,1].

---

## 5. DifficultyScore

**Domínio:** Dificuldade pedagógica normalizada para calibração ZPD.

```typescript
// packages/planner/src/domain/value-objects/difficulty-score.ts

export class DifficultyScore extends ValueObject<{ value: number }> {
  static readonly MIN = 0;
  static readonly MAX = 1;
  static readonly DEFAULT = 0.5;

  private constructor(value: number) {
    super({ value });
  }

  static create(raw: number): DifficultyScore {
    if (!Number.isFinite(raw) || raw < 0 || raw > 1) {
      throw new DomainError('INVALID_RANGE', `DifficultyScore must be in [0,1]`);
    }
    return new DifficultyScore(raw);
  }

  static fromMastery(mastery: MasteryLevel, offset = 0.1): DifficultyScore {
    // ZPD: dificuldade ligeiramente acima do mastery actual
    const target = Math.min(1, mastery.value + offset);
    return DifficultyScore.create(target);
  }

  get value(): number {
    return this.props.value;
  }

  adjustAfterAttempt(outcome: AttemptOutcome): DifficultyScore {
    const delta = outcome === 'correct' ? 0.05 : outcome === 'partial' ? 0 : -0.08;
    return DifficultyScore.create(
      Math.min(1, Math.max(0, this.value + delta)),
    );
  }

  isInZPD(mastery: MasteryLevel, band = 0.15): boolean {
    return Math.abs(this.value - mastery.value) <= band;
  }
}
```

---

## 6. SessionId e SessionStatus

```typescript
// packages/learning-engine/src/domain/value-objects/session-status.ts

export type SessionStatus =
  | 'idle'
  | 'active'
  | 'paused'
  | 'completed'
  | 'aborted';

export const SESSION_TERMINAL_STATUSES: readonly SessionStatus[] = [
  'completed',
  'aborted',
] as const;

export function isTerminalStatus(status: SessionStatus): boolean {
  return SESSION_TERMINAL_STATUSES.includes(status);
}

export const VALID_SESSION_TRANSITIONS: Record<SessionStatus, SessionStatus[]> = {
  idle: ['active'],
  active: ['paused', 'completed', 'aborted'],
  paused: ['active', 'aborted'],
  completed: [],
  aborted: [],
};

export function canTransition(from: SessionStatus, to: SessionStatus): boolean {
  return VALID_SESSION_TRANSITIONS[from].includes(to);
}
```

---

## 7. AttemptOutcome

```typescript
export type AttemptOutcome =
  | 'correct'
  | 'incorrect'
  | 'partial'
  | 'skipped'
  | 'timeout';

export class AttemptOutcomeVO extends ValueObject<{ outcome: AttemptOutcome }> {
  static create(outcome: AttemptOutcome): AttemptOutcomeVO {
    return new AttemptOutcomeVO({ outcome });
  }

  get outcome(): AttemptOutcome {
    return this.props.outcome;
  }

  toMasteryDelta(phaseWeight: number): number {
    const base: Record<AttemptOutcome, number> = {
      correct: 0.1,
      partial: 0.04,
      incorrect: -0.05,
      skipped: -0.02,
      timeout: -0.03,
    };
    return base[this.outcome] * phaseWeight;
  }

  isPositive(): boolean {
    return this.outcome === 'correct' || this.outcome === 'partial';
  }
}
```

---

## 8. Duration

```typescript
// packages/shared/src/domain/duration.ts

export class Duration extends ValueObject<{ milliseconds: number }> {
  private constructor(ms: number) {
    super({ milliseconds: ms });
  }

  static fromMilliseconds(ms: number): Duration {
    if (!Number.isFinite(ms) || ms < 0) {
      throw new DomainError('INVALID_RANGE', 'Duration must be non-negative');
    }
    return new Duration(ms);
  }

  static fromSeconds(s: number): Duration {
    return Duration.fromMilliseconds(s * 1000);
  }

  static fromMinutes(m: number): Duration {
    return Duration.fromMilliseconds(m * 60 * 1000);
  }

  get milliseconds(): number {
    return this.props.milliseconds;
  }

  get seconds(): number {
    return this.props.milliseconds / 1000;
  }

  add(other: Duration): Duration {
    return Duration.fromMilliseconds(this.milliseconds + other.milliseconds);
  }
}
```

---

## 9. SemVer

```typescript
// packages/content-engine/src/domain/value-objects/semver.ts

const SEMVER_REGEX =
  /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)(?:-((?:0|[1-9]\d*|\d*[a-zA-Z-][0-9a-zA-Z-]*)(?:\.(?:0|[1-9]\d*|\d*[a-zA-Z-][0-9a-zA-Z-]*))*))?(?:\+([0-9a-zA-Z-]+(?:\.[0-9a-zA-Z-]+)*))?$/;

export class SemVer extends ValueObject<{
  major: number;
  minor: number;
  patch: number;
  prerelease: string | null;
  build: string | null;
}> {
  static parse(raw: string): SemVer {
    const match = SEMVER_REGEX.exec(raw);
    if (!match) {
      throw new DomainError('INVALID_FORMAT', `Invalid semver: ${raw}`);
    }
    return new SemVer({
      major: parseInt(match[1], 10),
      minor: parseInt(match[2], 10),
      patch: parseInt(match[3], 10),
      prerelease: match[4] ?? null,
      build: match[5] ?? null,
    });
  }

  toString(): string {
    const { major, minor, patch, prerelease, build } = this.props;
    let s = `${major}.${minor}.${patch}`;
    if (prerelease) s += `-${prerelease}`;
    if (build) s += `+${build}`;
    return s;
  }

  isCompatibleWith(required: SemVer): boolean {
    return this.props.major === required.props.major
      && this.compareMinorPatch(required) >= 0;
  }

  private compareMinorPatch(other: SemVer): number {
    if (this.props.minor !== other.props.minor) {
      return this.props.minor - other.props.minor;
    }
    return this.props.patch - other.props.patch;
  }
}
```

---

## 10. ActivityType e ActivityContent

```typescript
export type ActivityType =
  | 'multiple_choice'
  | 'fill_blank'
  | 'true_false'
  | 'free_text'
  | 'ordering'
  | 'matching'
  | 'reading'
  | 'interactive_lesson'
  | 'listening'
  | 'reflection_prompt'
  | 'self_rating';

export interface ActivityContent {
  readonly title: string;
  readonly instructions: string;
  readonly body: string | null;
  readonly mediaRefs: readonly MediaRef[];
  readonly options: readonly ActivityOption[] | null;
  readonly correctAnswer: string | string[] | null;
  readonly maxHints: number;
  readonly estimatedMin: number;
}

export interface ActivityOption {
  readonly id: string;
  readonly label: string;
  readonly isCorrect?: boolean;           // omitido em runtime para MC
}

export interface MediaRef {
  readonly type: 'audio' | 'image' | 'video';
  readonly uri: string;
  readonly altText: string | null;
}
```

---

## 11. ScaffoldingLevel (teacher-engine)

```typescript
export type ScaffoldingLevel =
  | 'minimal'      // pergunta directa
  | 'guided'       // pistas graduais
  | 'worked_example'
  | 'full_explanation';

export class ScaffoldingLevelVO extends ValueObject<{ level: ScaffoldingLevel }> {
  static fromMastery(mastery: MasteryLevel): ScaffoldingLevelVO {
    if (mastery.value < 0.3) return new ScaffoldingLevelVO({ level: 'full_explanation' });
    if (mastery.value < 0.6) return new ScaffoldingLevelVO({ level: 'worked_example' });
    if (mastery.value < 0.8) return new ScaffoldingLevelVO({ level: 'guided' });
    return new ScaffoldingLevelVO({ level: 'minimal' });
  }
}
```

---

## 12. TutorPrompt e Citation

```typescript
export interface TutorPrompt {
  readonly systemPreamble: string;
  readonly userMessage: string;
  readonly conceptIds: readonly ConceptId[];
  readonly scaffolding: ScaffoldingLevel;
  readonly maxTokens: number;
  readonly temperature: number;
  readonly locale: string;
}

export interface Citation {
  readonly chunkId: ChunkId;
  readonly documentTitle: string;
  readonly excerpt: string;
  readonly relevanceScore: number;
}
```

---

## 13. ExplanationRequest (teacher-engine — VO composto)

```typescript
export interface ExplanationRequest {
  readonly learnerId: LearnerId;
  readonly conceptIds: readonly ConceptId[];
  readonly style: TeachingStyle;
  readonly learnerMastery: ReadonlyMap<ConceptId, MasteryLevel>;
  readonly ragBudgetTokens: number;
  readonly maxLengthChars: number;
  readonly locale: string;
}

export type TeachingStyle =
  | 'direct'
  | 'interactive'
  | 'socratic'
  | 'analogy_heavy';
```

---

## 14. Checksum e ContentHash

```typescript
export class ContentHash extends ValueObject<{ algorithm: string; hex: string }> {
  static sha256(hex: string): ContentHash {
    if (!/^[a-f0-9]{64}$/i.test(hex)) {
      throw new DomainError('INVALID_FORMAT', 'SHA-256 must be 64 hex chars');
    }
    return new ContentHash({ algorithm: 'sha256', hex: hex.toLowerCase() });
  }

  equalsHash(other: string): boolean {
    return this.props.hex === other.toLowerCase();
  }
}
```

---

## 15. TimeBudget

```typescript
export class TimeBudget extends ValueObject<{ minutes: number }> {
  static readonly MIN_MINUTES = 5;
  static readonly MAX_MINUTES = 180;

  static create(minutes: number): TimeBudget {
    if (!Number.isInteger(minutes)) {
      throw new DomainError('INVALID_FORMAT', 'TimeBudget must be integer minutes');
    }
    if (minutes < TimeBudget.MIN_MINUTES || minutes > TimeBudget.MAX_MINUTES) {
      throw new DomainError(
        'INVALID_RANGE',
        `TimeBudget must be [${TimeBudget.MIN_MINUTES},${TimeBudget.MAX_MINUTES}]`,
      );
    }
    return new TimeBudget({ minutes });
  }

  get minutes(): number {
    return this.props.minutes;
  }

  allocatePhases(): Record<PhaseType, number> {
    return {
      planning: 0,
      warmup: Math.round(this.minutes * 0.08),
      lesson: Math.round(this.minutes * 0.25),
      practice: Math.round(this.minutes * 0.35),
      evaluation: Math.round(this.minutes * 0.15),
      reflection: Math.round(this.minutes * 0.12),
      memory_update: Math.round(this.minutes * 0.05),
    };
  }
}
```

---

## 16. Locale e BCP-47

```typescript
export class Locale extends ValueObject<{ tag: string }> {
  static create(tag: string): Locale {
    const bcp47 = /^[a-z]{2}(-[A-Z]{2})?$/;
    if (!bcp47.test(tag)) {
      throw new DomainError('INVALID_FORMAT', `Invalid BCP-47 locale: ${tag}`);
    }
    return new Locale({ tag });
  }

  get tag(): string {
    return this.props.tag;
  }
}
```

---

## 17. RagCitation e RetrievalScore

```typescript
export interface RagCitation {
  readonly chunkId: ChunkId;
  readonly packId: PackId;
  readonly title: string;
  readonly snippet: string;
  readonly score: RetrievalScore;
}

export class RetrievalScore extends ValueObject<{ value: number }> {
  static create(raw: number): RetrievalScore {
    if (!Number.isFinite(raw) || raw < 0 || raw > 1) {
      throw new DomainError('INVALID_RANGE', 'RetrievalScore in [0,1]');
    }
    return new RetrievalScore({ value: raw });
  }

  combineWith(other: RetrievalScore, weight = 0.5): RetrievalScore {
    return RetrievalScore.create(this.value * weight + other.value * (1 - weight));
  }
}
```

---

## 18. StreakCount (gamificação leve)

```typescript
export class StreakCount extends ValueObject<{ days: number }> {
  static create(days: number): StreakCount {
    if (!Number.isInteger(days) || days < 0) {
      throw new DomainError('INVALID_RANGE', 'StreakCount must be non-negative integer');
    }
    return new StreakCount({ days });
  }

  increment(): StreakCount {
    return new StreakCount({ days: this.props.days + 1 });
  }

  reset(): StreakCount {
    return new StreakCount({ days: 0 });
  }
}
```

---

## 19. ConfidenceRating (metacognição)

```typescript
export class ConfidenceRating extends ValueObject<{ value: number }> {
  static readonly MIN = 1;
  static readonly MAX = 5;

  static create(raw: number): ConfidenceRating {
    if (!Number.isInteger(raw) || raw < 1 || raw > 5) {
      throw new DomainError('INVALID_RANGE', 'ConfidenceRating must be 1-5');
    }
    return new ConfidenceRating({ value: raw });
  }

  toNormalized(): number {
    return (this.props.value - 1) / 4;
  }
}
```

---

## 20. EmailAddress (futuro — conta opcional)

```typescript
export class EmailAddress extends ValueObject<{ value: string }> {
  static create(raw: string): EmailAddress {
    const normalized = raw.trim().toLowerCase();
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(normalized)) {
      throw new DomainError('INVALID_FORMAT', `Invalid email: ${raw}`);
    }
    return new EmailAddress({ value: normalized });
  }
}
```

---

## 21. Matriz VO × Contexto

| VO | learning | planner | memory | content | rag | teacher | examiner |
|----|:--------:|:-------:|:------:|:-------:|:---:|:-------:|:--------:|
| `SessionId` | ✓ | | | | | | ✓ |
| `ConceptId` | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| `MasteryLevel` | | ✓ | ✓ | | | ✓ | |
| `DifficultyScore` | ✓ | ✓ | | ✓ | | | ✓ |
| `SemVer` | | | | ✓ | ✓ | | |
| `AttemptOutcome` | ✓ | | ✓ | | | | ✓ |
| `TutorPrompt` | | | | | | ✓ | |
| `TimeBudget` | ✓ | ✓ | | | | | |
| `RetrievalScore` | | | | | ✓ | ✓ | |

---

## 22. Testes Unitários de Referência

```typescript
// packages/memory-engine/tests/unit/mastery-level.test.ts

describe('MasteryLevel', () => {
  it('clamps applyDelta at boundaries', () => {
    expect(MasteryLevel.create(0.95).applyDelta(0.1).value).toBe(1);
    expect(MasteryLevel.create(0.05).applyDelta(-0.1).value).toBe(0);
  });

  it('rejects out of range', () => {
    expect(() => MasteryLevel.create(-0.1)).toThrow('INVALID_RANGE');
    expect(() => MasteryLevel.create(1.01)).toThrow('INVALID_RANGE');
  });
});
```

---

## 23. Anti-Padrões Proibidos

| Anti-padrão | Correção |
|-------------|----------|
| `mastery: number` solto | `MasteryLevel` |
| Comparar IDs com `==` sem brand | usar `equals` ou mesmo tipo |
| Mutar VO in-place | retornar nova instância |
| `string` para ConceptId | `createConceptId(pack, slug)` |
| Validar só na UI | factory no domínio |

---

## 24. Critérios de Aceite

| ID | Critério |
|----|----------|
| AC-M01-02-01 | `MasteryLevel` valida [0,1] e `applyDelta` com clamp |
| AC-M01-02-02 | `ConceptId` formato `pack:concept` com regex |
| AC-M01-02-03 | `SessionStatus` transições em mapa fechado |
| AC-M01-02-04 | `SemVer.parse` compatível semver 2.0 |
| AC-M01-02-05 | `DifficultyScore.fromMastery` implementa ZPD |
| AC-M01-02-06 | `TimeBudget.allocatePhases` soma ≈ 100% |
| AC-M01-02-07 | `AttemptOutcome.toMasteryDelta` usa phaseWeight |
| AC-M01-02-08 | Todos os branded IDs com factory |
| AC-M01-02-09 | `ContentHash.sha256` valida 64 hex |
| AC-M01-02-10 | Matriz VO × contexto completa |

---

## 25. Referências

- [01_Entities.md](./01_Entities.md)
- [03_Aggregates.md](./03_Aggregates.md)
- Part 5 [04_Mastery_Score.md](../../CogniLearnOS_Part5_Learning_Engine/04_Mastery_Score.md)

---

*Anterior:* [01_Entities](./01_Entities.md) · *Próximo:* [03_Aggregates](./03_Aggregates.md)
