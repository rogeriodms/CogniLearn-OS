import type { LearnerId, ConceptId } from '@cognilearn/shared';
import type { DomainEventEnvelope } from '@cognilearn/shared';
import {
  createEmptyTwin,
  recomputeDerivedFields,
  type DigitalTwin,
} from '../domain/digital-twin.js';
import { daysBetween } from '../domain/math.js';
import {
  computeGlobalMastery,
  patchMasteryDecay,
  updateMasteryBKT,
  type ConceptMastery,
} from '../domain/vectors/mastery-vector.js';
import { updateLearningFromSession } from '../domain/vectors/learning-vector.js';
import {
  computeBrierScore,
  computeCalibration,
  computeGlobalConfidence,
  updateConfidence,
} from '../domain/vectors/confidence-vector.js';
import {
  computeDropoutRisk,
  updateMotivationScore,
  updateStreak,
} from '../domain/vectors/motivation-vector.js';
import {
  aggregateDomainInterest,
  aggregateGlobalInterest,
  bumpInterest,
} from '../domain/vectors/interest-vector.js';
import type {
  AttemptPayload,
  MasteryUpdatedPayload,
  SessionCompletedPayload,
} from './ports.js';

export class TwinProjector {
  projectMasteryUpdated(twin: DigitalTwin, payload: MasteryUpdatedPayload): DigitalTwin {
    const existing = twin.vectors.mastery.byConcept[payload.conceptId];
    const byConcept = {
      ...twin.vectors.mastery.byConcept,
      [payload.conceptId]: {
        level: payload.newScore,
        practiceCount: (existing?.practiceCount ?? 0) + 1,
        lastPracticedAt: new Date().toISOString(),
      } satisfies ConceptMastery,
    };

    return recomputeDerivedFields({
      ...twin,
      vectors: {
        ...twin.vectors,
        mastery: {
          ...twin.vectors.mastery,
          byConcept,
          global: computeGlobalMastery(byConcept),
        },
      },
    });
  }

  projectSessionCompleted(twin: DigitalTwin, payload: SessionCompletedPayload, now: Date): DigitalTwin {
    let next = twin;
    let conceptsGained = 0;

    for (const attempt of payload.attempts) {
      next = this.projectAttempt(next, {
        conceptId: attempt.conceptId,
        correct: attempt.correct,
        difficulty: attempt.difficulty,
        score: attempt.score,
      });
      if (attempt.correct) {
        conceptsGained += 1;
      }
    }

    const learning = updateLearningFromSession(
      next.vectors.learning,
      payload.durationMin,
      conceptsGained,
    );

    const motivation = {
      ...next.vectors.motivation,
      score: updateMotivationScore(next.vectors.motivation.score, payload.engagementScore),
      streak: updateStreak(next.vectors.motivation.streak, true, now),
    };

    const byTopic = { ...next.vectors.interest.byTopic };
    for (const topic of payload.topics) {
      byTopic[topic] = bumpInterest(byTopic[topic] ?? 0.3, payload.durationMin / payload.topics.length);
    }
    const byDomain = { ...next.vectors.interest.byDomain };
    byDomain.english = aggregateDomainInterest(byTopic, 'english');

    return recomputeDerivedFields({
      ...next,
      vectors: {
        ...next.vectors,
        learning,
        motivation: {
          ...motivation,
          riskOfDropout: computeDropoutRisk({
            motivation,
            minutesPerWeek: learning.minutesPerWeek,
            longestGapDays: next.meta.longestGapDays,
            masteryTrend: next.vectors.mastery.trend,
          }),
        },
        interest: {
          ...next.vectors.interest,
          byTopic,
          byDomain,
          global: aggregateGlobalInterest(byDomain),
        },
      },
    });
  }

  projectAttempt(twin: DigitalTwin, payload: AttemptPayload): DigitalTwin {
    const prior = twin.vectors.mastery.byConcept[payload.conceptId]?.level ?? 0.1;
    const level = updateMasteryBKT(prior, payload.correct, payload.difficulty);
    const byConcept = {
      ...twin.vectors.mastery.byConcept,
      [payload.conceptId]: {
        level,
        practiceCount: (twin.vectors.mastery.byConcept[payload.conceptId]?.practiceCount ?? 0) + 1,
        lastPracticedAt: new Date().toISOString(),
      } satisfies ConceptMastery,
    };

    const confidenceByConcept = {
      ...twin.vectors.confidence.byConcept,
      [payload.conceptId]: updateConfidence(
        twin.vectors.confidence.byConcept[payload.conceptId] ?? 0.5,
        payload.correct,
      ),
    };

    const masteryLevels = Object.fromEntries(
      Object.entries(byConcept).map(([id, value]) => [
        id,
        (value as ConceptMastery).level,
      ]),
    ) as Record<ConceptId, number>;

    return recomputeDerivedFields({
      ...twin,
      vectors: {
        ...twin.vectors,
        mastery: {
          ...twin.vectors.mastery,
          byConcept,
          global: computeGlobalMastery(byConcept),
        },
        confidence: {
          ...twin.vectors.confidence,
          byConcept: confidenceByConcept,
          global: computeGlobalConfidence(confidenceByConcept),
          calibration: computeCalibration(masteryLevels, confidenceByConcept),
          brierScore: computeBrierScore(confidenceByConcept, {
            [payload.conceptId]: payload.correct,
          }),
        },
      },
    });
  }

  applyTemporalDecay(twin: DigitalTwin, now: Date): DigitalTwin {
    const days = daysBetween(new Date(twin.updatedAt), now);
    if (days < 0.01) {
      return twin;
    }

    return recomputeDerivedFields({
      ...twin,
      vectors: {
        ...twin.vectors,
        mastery: patchMasteryDecay(twin.vectors.mastery, days),
        motivation: {
          ...twin.vectors.motivation,
          score: twin.vectors.motivation.score * Math.exp(-(Math.LN2 / 14) * days),
        },
      },
    });
  }

  fromDomainEnvelope(envelope: DomainEventEnvelope): {
    learnerId: LearnerId;
    eventId: string;
    type: string;
    payload: Record<string, unknown>;
    occurredAt: string;
  } {
    return {
      learnerId: (envelope.metadata?.learnerId ??
        (envelope.payload as { learnerId?: LearnerId }).learnerId) as LearnerId,
      eventId: envelope.eventId,
      type: envelope.eventType,
      payload: envelope.payload as Record<string, unknown>,
      occurredAt: envelope.occurredAt,
    };
  }
}
