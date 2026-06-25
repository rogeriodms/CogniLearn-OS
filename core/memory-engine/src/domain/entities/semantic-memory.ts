import type { ConceptId, LearnerId } from '@cognilearn/shared';
import { clamp01 } from '../utils.js';

export interface SemanticMemoryProps {
  readonly id: string;
  readonly learnerId: LearnerId;
  readonly factKey: string;
  readonly factValue: string;
  readonly sourceConceptId: ConceptId;
  readonly strength: number;
  readonly derivedFromEpisodeIds: readonly string[];
  readonly createdAt: Date;
  readonly updatedAt: Date;
}

export class SemanticMemory {
  private constructor(private readonly props: SemanticMemoryProps) {}

  static create(params: {
    id: string;
    learnerId: LearnerId;
    factKey: string;
    factValue: string;
    sourceConceptId: ConceptId;
    strength?: number;
    derivedFromEpisodeIds?: readonly string[];
    at?: Date;
  }): SemanticMemory {
    const at = params.at ?? new Date();
    return new SemanticMemory({
      id: params.id,
      learnerId: params.learnerId,
      factKey: params.factKey,
      factValue: params.factValue,
      sourceConceptId: params.sourceConceptId,
      strength: clamp01(params.strength ?? 0.5),
      derivedFromEpisodeIds: params.derivedFromEpisodeIds ?? [],
      createdAt: at,
      updatedAt: at,
    });
  }

  static fromProps(props: SemanticMemoryProps): SemanticMemory {
    return new SemanticMemory(props);
  }

  get id(): string {
    return this.props.id;
  }

  get learnerId(): LearnerId {
    return this.props.learnerId;
  }

  get factKey(): string {
    return this.props.factKey;
  }

  get factValue(): string {
    return this.props.factValue;
  }

  get sourceConceptId(): ConceptId {
    return this.props.sourceConceptId;
  }

  get strength(): number {
    return this.props.strength;
  }

  get derivedFromEpisodeIds(): readonly string[] {
    return this.props.derivedFromEpisodeIds;
  }

  toProps(): SemanticMemoryProps {
    return {
      ...this.props,
      derivedFromEpisodeIds: [...this.props.derivedFromEpisodeIds],
    };
  }

  reinforce(amount: number, at: Date): SemanticMemory {
    return new SemanticMemory({
      ...this.props,
      strength: clamp01(this.props.strength + amount),
      updatedAt: at,
    });
  }
}
