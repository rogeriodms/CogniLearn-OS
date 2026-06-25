import { describe, expect, it } from 'vitest';
import { createConceptId, createLearnerId } from '@cognilearn/shared';
import { createEmptyTwin } from '../src/domain/digital-twin.js';
import { TwinProjector } from '../src/application/twin-projector.js';

describe('TwinProjector', () => {
  const learnerId = createLearnerId('00000000-0000-4000-8000-000000000010');
  const conceptId = createConceptId('english', 'greetings');
  const projector = new TwinProjector();

  it('projects attempt into mastery and confidence vectors', () => {
    const twin = createEmptyTwin(learnerId);
    const next = projector.projectAttempt(twin, {
      conceptId,
      correct: true,
      difficulty: 0.5,
      score: 0.9,
    });

    expect(next.vectors.mastery.byConcept[conceptId]?.level).toBeGreaterThan(0.1);
    expect(next.vectors.confidence.byConcept[conceptId]).toBeGreaterThan(0.5);
    expect(next.vectors.mastery.global).toBeGreaterThan(0);
  });

  it('projects mastery updated event payload', () => {
    const twin = createEmptyTwin(learnerId);
    const next = projector.projectMasteryUpdated(twin, {
      learnerId,
      conceptId,
      previousScore: 0.2,
      newScore: 0.55,
      delta: 0.35,
    });

    expect(next.vectors.mastery.byConcept[conceptId]?.level).toBe(0.55);
    expect(next.vectors.mastery.byConcept[conceptId]?.practiceCount).toBe(1);
  });
});
