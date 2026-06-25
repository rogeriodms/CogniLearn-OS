import type { ConceptId, LearnerId } from '@cognilearn/shared';
import { ok, err, type Result } from '@cognilearn/shared';
import { ValidationError } from '@cognilearn/shared';
import type { MasterySnapshot, MasteryTrigger } from '../types.js';
import { clamp01, clampDelta } from '../utils.js';

export interface MasteryRecordProps {
  readonly id: string;
  readonly learnerId: LearnerId;
  readonly conceptId: ConceptId;
  readonly packId: string;
  readonly topicName: string;
  readonly level: number;
  readonly confidence: number;
  readonly lastReviewedAt: Date;
  readonly nextReviewAt: Date;
  readonly reviewCount: number;
  readonly correctStreak: number;
  readonly incorrectStreak: number;
  readonly totalAttempts: number;
  readonly correctAttempts: number;
  readonly history: readonly MasterySnapshot[];
  readonly createdAt: Date;
  readonly updatedAt: Date;
}

export class MasteryRecord {
  private constructor(private readonly props: MasteryRecordProps) {}

  static create(params: {
    id: string;
    learnerId: LearnerId;
    conceptId: ConceptId;
    packId: string;
    topicName: string;
    level?: number;
    at?: Date;
  }): MasteryRecord {
    const at = params.at ?? new Date();
    return new MasteryRecord({
      id: params.id,
      learnerId: params.learnerId,
      conceptId: params.conceptId,
      packId: params.packId,
      topicName: params.topicName,
      level: clamp01(params.level ?? 0),
      confidence: 0.5,
      lastReviewedAt: at,
      nextReviewAt: at,
      reviewCount: 0,
      correctStreak: 0,
      incorrectStreak: 0,
      totalAttempts: 0,
      correctAttempts: 0,
      history: [],
      createdAt: at,
      updatedAt: at,
    });
  }

  static fromProps(props: MasteryRecordProps): MasteryRecord {
    return new MasteryRecord(props);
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

  get packId(): string {
    return this.props.packId;
  }

  get topicName(): string {
    return this.props.topicName;
  }

  get level(): number {
    return this.props.level;
  }

  get confidence(): number {
    return this.props.confidence;
  }

  get lastReviewedAt(): Date {
    return this.props.lastReviewedAt;
  }

  get nextReviewAt(): Date {
    return this.props.nextReviewAt;
  }

  get reviewCount(): number {
    return this.props.reviewCount;
  }

  get correctStreak(): number {
    return this.props.correctStreak;
  }

  get incorrectStreak(): number {
    return this.props.incorrectStreak;
  }

  get totalAttempts(): number {
    return this.props.totalAttempts;
  }

  get correctAttempts(): number {
    return this.props.correctAttempts;
  }

  get history(): readonly MasterySnapshot[] {
    return this.props.history;
  }

  get createdAt(): Date {
    return this.props.createdAt;
  }

  get updatedAt(): Date {
    return this.props.updatedAt;
  }

  toProps(): MasteryRecordProps {
    return { ...this.props, history: [...this.props.history] };
  }

  applyDelta(delta: number, at: Date, trigger: MasteryTrigger): Result<MasteryRecord> {
    const bounded = clampDelta(delta);
    const nextLevel = clamp01(this.props.level + bounded);
    if (nextLevel < 0 || nextLevel > 1) {
      return err(new ValidationError('Mastery level out of range', { level: nextLevel }));
    }

    const snapshot: MasterySnapshot = {
      at,
      level: nextLevel,
      trigger,
    };

    return ok(
      new MasteryRecord({
        ...this.props,
        level: nextLevel,
        history: [...this.props.history.slice(-29), snapshot],
        updatedAt: at,
      }),
    );
  }

  applyAttempt(correct: boolean, score: number, at: Date): Result<MasteryRecord> {
    const delta = correct ? score * 0.15 : -score * 0.1;
    const applied = this.applyDelta(delta, at, 'attempt');
    if (!applied.ok) {
      return applied;
    }

    const base = applied.value;
    return ok(
      new MasteryRecord({
        ...base.props,
        confidence: clamp01(base.props.confidence + (correct ? 0.05 : -0.05)),
        lastReviewedAt: at,
        totalAttempts: base.props.totalAttempts + 1,
        correctAttempts: base.props.correctAttempts + (correct ? 1 : 0),
        correctStreak: correct ? base.props.correctStreak + 1 : 0,
        incorrectStreak: correct ? 0 : base.props.incorrectStreak + 1,
        updatedAt: at,
      }),
    );
  }
}
