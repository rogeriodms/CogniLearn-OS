import type { ReviewSchedule } from '../../domain/entities/review-schedule.js';
import { addDays } from '../../domain/utils.js';

export interface Sm2UpdateResult {
  readonly easeFactor: number;
  readonly intervalDays: number;
  readonly repetitions: number;
  readonly quality: number;
  readonly nextReviewAt: Date;
}

export class SM2ReviewScheduler {
  update(item: ReviewSchedule, quality: number, at: Date): ReviewSchedule {
    const boundedQuality = Math.max(0, Math.min(5, Math.round(quality)));

    let easeFactor = item.easeFactor;
    let intervalDays = item.intervalDays;
    let repetitions = item.repetitions;

    easeFactor = easeFactor + (0.1 - (5 - boundedQuality) * (0.08 + (5 - boundedQuality) * 0.02));
    easeFactor = Math.max(1.3, easeFactor);

    if (boundedQuality < 3) {
      repetitions = 0;
      intervalDays = 1;
    } else if (repetitions === 0) {
      intervalDays = 1;
      repetitions = 1;
    } else if (repetitions === 1) {
      intervalDays = 6;
      repetitions = 2;
    } else {
      intervalDays = Math.max(1, Math.round(intervalDays * easeFactor));
      repetitions += 1;
    }

    return item.withSm2Update(easeFactor, intervalDays, repetitions, boundedQuality, at);
  }

  static nextReviewAt(intervalDays: number, at: Date): Date {
    return addDays(at, intervalDays);
  }
}
