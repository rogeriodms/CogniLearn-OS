import type { ConceptId, LearnerId } from '@cognilearn/shared';
import { clamp01 } from '../utils.js';

export interface ErrorMemoryProps {
  readonly id: string;
  readonly learnerId: LearnerId;
  readonly conceptId: ConceptId;
  readonly misconception: string;
  readonly occurrences: number;
  readonly importance: number;
  readonly resolved: boolean;
  readonly lastSeenAt: Date;
  readonly createdAt: Date;
  readonly updatedAt: Date;
}

export class ErrorMemory {
  private constructor(private readonly props: ErrorMemoryProps) {}

  static create(params: {
    id: string;
    learnerId: LearnerId;
    conceptId: ConceptId;
    misconception: string;
    importance?: number;
    at?: Date;
  }): ErrorMemory {
    const at = params.at ?? new Date();
    return new ErrorMemory({
      id: params.id,
      learnerId: params.learnerId,
      conceptId: params.conceptId,
      misconception: params.misconception,
      occurrences: 1,
      importance: clamp01(params.importance ?? 0.7),
      resolved: false,
      lastSeenAt: at,
      createdAt: at,
      updatedAt: at,
    });
  }

  static fromProps(props: ErrorMemoryProps): ErrorMemory {
    return new ErrorMemory(props);
  }

  get id(): string {
    return this.props.id;
  }

  get learnerId(): LearnerId {
    return this.props.learnerId;
  }

  get conceptId(): ConceptId {
    return this.props.conceptId;
  }

  get misconception(): string {
    return this.props.misconception;
  }

  get occurrences(): number {
    return this.props.occurrences;
  }

  get importance(): number {
    return this.props.importance;
  }

  get resolved(): boolean {
    return this.props.resolved;
  }

  get lastSeenAt(): Date {
    return this.props.lastSeenAt;
  }

  toProps(): ErrorMemoryProps {
    return { ...this.props };
  }

  recordOccurrence(at: Date): ErrorMemory {
    return new ErrorMemory({
      ...this.props,
      occurrences: this.props.occurrences + 1,
      importance: clamp01(this.props.importance + 0.05),
      lastSeenAt: at,
      updatedAt: at,
    });
  }

  resolve(at: Date): ErrorMemory {
    return new ErrorMemory({
      ...this.props,
      resolved: true,
      updatedAt: at,
    });
  }
}
