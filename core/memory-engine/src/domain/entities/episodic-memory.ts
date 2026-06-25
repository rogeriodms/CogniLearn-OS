import type { LearnerId, SessionId, ConceptId } from '@cognilearn/shared';
import { clamp01 } from '../utils.js';

export interface EpisodicMemoryProps {
  readonly id: string;
  readonly learnerId: LearnerId;
  readonly sessionId: SessionId;
  readonly occurredAt: Date;
  readonly narrative: string;
  readonly conceptIds: readonly ConceptId[];
  readonly emotionalValence: number;
  readonly importance: number;
  readonly consolidated: boolean;
  readonly expiresAt: Date | null;
  readonly createdAt: Date;
  readonly updatedAt: Date;
}

export class EpisodicMemory {
  private constructor(private readonly props: EpisodicMemoryProps) {}

  static create(params: {
    id: string;
    learnerId: LearnerId;
    sessionId: SessionId;
    narrative: string;
    conceptIds: readonly ConceptId[];
    emotionalValence?: number;
    importance?: number;
    occurredAt?: Date;
  }): EpisodicMemory {
    const at = params.occurredAt ?? new Date();
    const importance = clamp01(params.importance ?? 0.5);
    const expiresAt = new Date(at);
    expiresAt.setDate(expiresAt.getDate() + 30);

    return new EpisodicMemory({
      id: params.id,
      learnerId: params.learnerId,
      sessionId: params.sessionId,
      occurredAt: at,
      narrative: params.narrative,
      conceptIds: params.conceptIds,
      emotionalValence: Math.max(-1, Math.min(1, params.emotionalValence ?? 0)),
      importance,
      consolidated: false,
      expiresAt,
      createdAt: at,
      updatedAt: at,
    });
  }

  static fromProps(props: EpisodicMemoryProps): EpisodicMemory {
    return new EpisodicMemory(props);
  }

  get id(): string {
    return this.props.id;
  }

  get learnerId(): LearnerId {
    return this.props.learnerId;
  }

  get sessionId(): SessionId {
    return this.props.sessionId;
  }

  get occurredAt(): Date {
    return this.props.occurredAt;
  }

  get narrative(): string {
    return this.props.narrative;
  }

  get conceptIds(): readonly ConceptId[] {
    return this.props.conceptIds;
  }

  get emotionalValence(): number {
    return this.props.emotionalValence;
  }

  get importance(): number {
    return this.props.importance;
  }

  get consolidated(): boolean {
    return this.props.consolidated;
  }

  get expiresAt(): Date | null {
    return this.props.expiresAt;
  }

  toProps(): EpisodicMemoryProps {
    return { ...this.props, conceptIds: [...this.props.conceptIds] };
  }

  markConsolidated(at: Date): EpisodicMemory {
    return new EpisodicMemory({
      ...this.props,
      consolidated: true,
      updatedAt: at,
    });
  }
}
