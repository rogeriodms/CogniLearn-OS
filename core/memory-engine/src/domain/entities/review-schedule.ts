import type { LearnerId } from '@cognilearn/shared';
import type { ReviewPriority, ReviewSource, ReviewStatus } from '../types.js';
import { addDays } from '../utils.js';

export interface ReviewScheduleProps {
  readonly id: string;
  readonly learnerId: LearnerId;
  readonly packId: string | null;
  readonly topicId: string;
  readonly topicName: string;
  readonly easeFactor: number;
  readonly intervalDays: number;
  readonly repetitions: number;
  readonly quality: number;
  readonly dueAt: Date;
  readonly lastReviewAt: Date | null;
  readonly nextReviewAt: Date;
  readonly source: ReviewSource;
  readonly sourceId: string | null;
  readonly priority: ReviewPriority;
  readonly status: ReviewStatus;
  readonly createdAt: Date;
  readonly updatedAt: Date;
}

export class ReviewSchedule {
  private constructor(private readonly props: ReviewScheduleProps) {}

  static create(params: {
    id: string;
    learnerId: LearnerId;
    packId: string | null;
    topicId: string;
    topicName: string;
    source: ReviewSource;
    sourceId?: string | null;
    priority?: ReviewPriority;
    at?: Date;
  }): ReviewSchedule {
    const at = params.at ?? new Date();
    const next = addDays(at, 1);
    return new ReviewSchedule({
      id: params.id,
      learnerId: params.learnerId,
      packId: params.packId,
      topicId: params.topicId,
      topicName: params.topicName,
      easeFactor: 2.5,
      intervalDays: 1,
      repetitions: 0,
      quality: 0,
      dueAt: next,
      lastReviewAt: null,
      nextReviewAt: next,
      source: params.source,
      sourceId: params.sourceId ?? null,
      priority: params.priority ?? 'medium',
      status: 'active',
      createdAt: at,
      updatedAt: at,
    });
  }

  static fromProps(props: ReviewScheduleProps): ReviewSchedule {
    return new ReviewSchedule(props);
  }

  get id(): string {
    return this.props.id;
  }

  get learnerId(): LearnerId {
    return this.props.learnerId;
  }

  get packId(): string | null {
    return this.props.packId;
  }

  get topicId(): string {
    return this.props.topicId;
  }

  get topicName(): string {
    return this.props.topicName;
  }

  get easeFactor(): number {
    return this.props.easeFactor;
  }

  get intervalDays(): number {
    return this.props.intervalDays;
  }

  get repetitions(): number {
    return this.props.repetitions;
  }

  get quality(): number {
    return this.props.quality;
  }

  get dueAt(): Date {
    return this.props.dueAt;
  }

  get lastReviewAt(): Date | null {
    return this.props.lastReviewAt;
  }

  get nextReviewAt(): Date {
    return this.props.nextReviewAt;
  }

  get source(): ReviewSource {
    return this.props.source;
  }

  get sourceId(): string | null {
    return this.props.sourceId;
  }

  get priority(): ReviewPriority {
    return this.props.priority;
  }

  get status(): ReviewStatus {
    return this.props.status;
  }

  toProps(): ReviewScheduleProps {
    return { ...this.props };
  }

  withSm2Update(
    easeFactor: number,
    intervalDays: number,
    repetitions: number,
    quality: number,
    at: Date,
  ): ReviewSchedule {
    const nextReviewAt = addDays(at, intervalDays);
    return new ReviewSchedule({
      ...this.props,
      easeFactor,
      intervalDays,
      repetitions,
      quality,
      lastReviewAt: at,
      nextReviewAt,
      dueAt: nextReviewAt,
      updatedAt: at,
    });
  }
}
