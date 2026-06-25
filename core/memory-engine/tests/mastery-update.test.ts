import { describe, expect, it } from 'vitest';
import { createConceptId, createLearnerId, createPackId } from '@cognilearn/shared';
import { MasteryRecord } from '../src/domain/entities/mastery-record.js';

describe('MasteryRecord', () => {
  const learnerId = createLearnerId('00000000-0000-4000-8000-000000000002');
  const conceptId = createConceptId('english', 'past-tense');
  const packId = createPackId('english@1.0.0');
  const at = new Date('2025-06-01T12:00:00.000Z');

  it('clamps mastery level to [0, 1]', () => {
    const record = MasteryRecord.create({
      id: 'm-1',
      learnerId,
      conceptId,
      packId,
      topicName: 'Past tense',
      level: 0.95,
      at,
    });

    const updated = record.applyDelta(0.3, at, 'manual');
    expect(updated.ok).toBe(true);
    if (updated.ok) {
      expect(updated.value.level).toBe(1);
    }
  });

  it('limits delta per attempt to ±0.25', () => {
    const record = MasteryRecord.create({
      id: 'm-2',
      learnerId,
      conceptId,
      packId,
      topicName: 'Past tense',
      level: 0.2,
      at,
    });

    const updated = record.applyAttempt(true, 1, at);
    expect(updated.ok).toBe(true);
    if (updated.ok) {
      expect(updated.value.level).toBeLessThanOrEqual(0.45);
      expect(updated.value.totalAttempts).toBe(1);
      expect(updated.value.correctAttempts).toBe(1);
    }
  });

  it('decreases level on incorrect attempt', () => {
    const record = MasteryRecord.create({
      id: 'm-3',
      learnerId,
      conceptId,
      packId,
      topicName: 'Past tense',
      level: 0.5,
      at,
    });

    const updated = record.applyAttempt(false, 0.2, at);
    expect(updated.ok).toBe(true);
    if (updated.ok) {
      expect(updated.value.level).toBeLessThan(0.5);
      expect(updated.value.incorrectStreak).toBe(1);
    }
  });

  it('appends history snapshots capped at 30', () => {
    let record = MasteryRecord.create({
      id: 'm-4',
      learnerId,
      conceptId,
      packId,
      topicName: 'Past tense',
      level: 0.3,
      at,
    });

    for (let i = 0; i < 35; i += 1) {
      const next = record.applyAttempt(true, 0.5, at);
      if (next.ok) {
        record = next.value;
      }
    }

    expect(record.history.length).toBeLessThanOrEqual(30);
  });
});
