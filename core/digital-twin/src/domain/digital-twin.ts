import type { ConceptId, LearnerId } from '@cognilearn/shared';
import type { MasteryVectorState } from './vectors/mastery-vector.js';
import type { LearningVectorState } from './vectors/learning-vector.js';
import type { ConfidenceVectorState } from './vectors/confidence-vector.js';
import type { MotivationVectorState } from './vectors/motivation-vector.js';
import type { InterestVectorState } from './vectors/interest-vector.js';
import { computeGlobalMastery } from './vectors/mastery-vector.js';
import { createEmptyLearningVector } from './vectors/learning-vector.js';
import { createEmptyConfidenceVector } from './vectors/confidence-vector.js';
import { createEmptyMotivationVector } from './vectors/motivation-vector.js';
import { createEmptyInterestVector } from './vectors/interest-vector.js';

export type TwinRefreshTrigger =
  | 'session.completed'
  | 'reflection.completed'
  | 'consolidation.complete'
  | 'manual'
  | 'scheduled.nightly';

export interface TwinMetadata {
  readonly dataQualityScore: number;
  readonly longestGapDays: number;
  readonly lastConsolidationAt: string | null;
  readonly activePackId: string | null;
}

export interface KnowledgeMapSnapshot {
  readonly masteredConcepts: ConceptId[];
  readonly weakConcepts: ConceptId[];
}

export interface CognitiveVectorBundle {
  readonly mastery: MasteryVectorState;
  readonly learning: LearningVectorState;
  readonly confidence: ConfidenceVectorState;
  readonly motivation: MotivationVectorState;
  readonly interest: InterestVectorState;
}

export interface DigitalTwin {
  readonly learnerId: LearnerId;
  readonly version: number;
  readonly updatedAt: string;
  readonly vectors: CognitiveVectorBundle;
  readonly knowledgeMap: KnowledgeMapSnapshot;
  readonly meta: TwinMetadata;
  readonly summary: string;
}

export function createEmptyTwin(learnerId: LearnerId, at = new Date()): DigitalTwin {
  const mastery: MasteryVectorState = {
    byConcept: {},
    global: 0,
    trend: 'stable',
  };

  return {
    learnerId,
    version: 1,
    updatedAt: at.toISOString(),
    vectors: {
      mastery,
      learning: createEmptyLearningVector(),
      confidence: createEmptyConfidenceVector(),
      motivation: createEmptyMotivationVector(),
      interest: createEmptyInterestVector(),
    },
    knowledgeMap: {
      masteredConcepts: [],
      weakConcepts: [],
    },
    meta: {
      dataQualityScore: 0.1,
      longestGapDays: 0,
      lastConsolidationAt: null,
      activePackId: null,
    },
    summary: 'New learner profile with baseline cognitive vectors.',
  };
}

export function recomputeDerivedFields(twin: DigitalTwin): DigitalTwin {
  const masteryGlobal = computeGlobalMastery(twin.vectors.mastery.byConcept);
  const masteredConcepts = Object.entries(twin.vectors.mastery.byConcept)
    .filter(([, value]) => value.level >= 0.8)
    .map(([id]) => id as ConceptId);
  const weakConcepts = Object.entries(twin.vectors.mastery.byConcept)
    .filter(([, value]) => value.level < 0.4)
    .map(([id]) => id as ConceptId);

  const next: DigitalTwin = {
    ...twin,
    vectors: {
      ...twin.vectors,
      mastery: {
        ...twin.vectors.mastery,
        global: masteryGlobal,
      },
    },
    knowledgeMap: {
      masteredConcepts,
      weakConcepts,
    },
    summary: '',
  };

  return {
    ...next,
    summary: buildSummary(next),
  };
}

function buildSummary(twin: DigitalTwin): string {
  return [
    `Learner ${twin.learnerId}`,
    `mastery=${twin.vectors.mastery.global.toFixed(2)}`,
    `pace=${twin.vectors.learning.relativePace.toFixed(2)}`,
    `confidence=${twin.vectors.confidence.global.toFixed(2)}`,
    `motivation=${twin.vectors.motivation.score.toFixed(2)}`,
    `interest=${twin.vectors.interest.global.toFixed(2)}`,
  ].join(' · ');
}
