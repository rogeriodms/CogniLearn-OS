import type { ConceptId, LearnerId } from '@cognilearn/shared';
import { ok, type Result } from '@cognilearn/shared';
import type { EpisodicMemory } from './episodic-memory.js';
import type { MasteryRecord } from './mastery-record.js';
import type { SemanticMemory } from './semantic-memory.js';
import type { ErrorMemory } from './error-memory.js';
import type { AttemptMasteryInput } from '../types.js';

export interface LearnerMemoryProps {
  readonly learnerId: LearnerId;
  readonly version: number;
  readonly masteryRecords: ReadonlyMap<ConceptId, MasteryRecord>;
  readonly episodicMemories: readonly EpisodicMemory[];
  readonly semanticFacts: readonly SemanticMemory[];
  readonly errorMemories: readonly ErrorMemory[];
  readonly lastConsolidatedAt: Date | null;
  readonly updatedAt: Date;
}

export class LearnerMemory {
  private constructor(private readonly props: LearnerMemoryProps) {}

  static empty(learnerId: LearnerId, at = new Date()): LearnerMemory {
    return new LearnerMemory({
      learnerId,
      version: 1,
      masteryRecords: new Map(),
      episodicMemories: [],
      semanticFacts: [],
      errorMemories: [],
      lastConsolidatedAt: null,
      updatedAt: at,
    });
  }

  static fromProps(props: LearnerMemoryProps): LearnerMemory {
    return new LearnerMemory(props);
  }

  get learnerId(): LearnerId {
    return this.props.learnerId;
  }

  get version(): number {
    return this.props.version;
  }

  get masteryRecords(): ReadonlyMap<ConceptId, MasteryRecord> {
    return this.props.masteryRecords;
  }

  get episodicMemories(): readonly EpisodicMemory[] {
    return this.props.episodicMemories;
  }

  get semanticFacts(): readonly SemanticMemory[] {
    return this.props.semanticFacts;
  }

  get errorMemories(): readonly ErrorMemory[] {
    return this.props.errorMemories;
  }

  get lastConsolidatedAt(): Date | null {
    return this.props.lastConsolidatedAt;
  }

  get updatedAt(): Date {
    return this.props.updatedAt;
  }

  getMastery(conceptId: ConceptId): MasteryRecord | null {
    return this.props.masteryRecords.get(conceptId) ?? null;
  }

  withMastery(record: MasteryRecord, at: Date): LearnerMemory {
    const next = new Map(this.props.masteryRecords);
    next.set(record.conceptId, record);
    return new LearnerMemory({
      ...this.props,
      masteryRecords: next,
      version: this.props.version + 1,
      updatedAt: at,
    });
  }

  withEpisodic(episode: EpisodicMemory, at: Date): LearnerMemory {
    return new LearnerMemory({
      ...this.props,
      episodicMemories: [...this.props.episodicMemories, episode],
      version: this.props.version + 1,
      updatedAt: at,
    });
  }

  withSemantic(fact: SemanticMemory, at: Date): LearnerMemory {
    return new LearnerMemory({
      ...this.props,
      semanticFacts: [...this.props.semanticFacts, fact],
      version: this.props.version + 1,
      updatedAt: at,
    });
  }

  withError(error: ErrorMemory, at: Date): LearnerMemory {
    return new LearnerMemory({
      ...this.props,
      errorMemories: [...this.props.errorMemories, error],
      version: this.props.version + 1,
      updatedAt: at,
    });
  }

  markConsolidated(at: Date): LearnerMemory {
    return new LearnerMemory({
      ...this.props,
      lastConsolidatedAt: at,
      version: this.props.version + 1,
      updatedAt: at,
    });
  }

  applyAttempt(input: AttemptMasteryInput, record: MasteryRecord): Result<LearnerMemory> {
    const updated = record.applyAttempt(input.correct, input.score, input.at);
    if (!updated.ok) {
      return updated;
    }
    return ok(this.withMastery(updated.value, input.at));
  }
}
