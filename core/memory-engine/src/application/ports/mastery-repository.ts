import type { ConceptId, LearnerId } from '@cognilearn/shared';
import type { MasteryRecord } from '../../domain/entities/mastery-record.js';

export interface IMasteryRepository {
  findByLearnerAndConcept(
    learnerId: LearnerId,
    conceptId: ConceptId,
  ): Promise<MasteryRecord | null>;
  findByLearner(learnerId: LearnerId): Promise<MasteryRecord[]>;
  save(record: MasteryRecord): Promise<MasteryRecord>;
}
