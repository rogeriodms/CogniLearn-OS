import type { LearnerId } from '@cognilearn/shared';
import type { ReviewSchedule } from '../../domain/entities/review-schedule.js';

export interface IReviewRepository {
  findById(id: string): Promise<ReviewSchedule | null>;
  findDue(learnerId: LearnerId, before: Date): Promise<ReviewSchedule[]>;
  findByLearner(learnerId: LearnerId): Promise<ReviewSchedule[]>;
  save(schedule: ReviewSchedule): Promise<ReviewSchedule>;
}
