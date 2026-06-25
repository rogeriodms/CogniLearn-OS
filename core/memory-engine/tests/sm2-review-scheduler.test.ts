import { describe, expect, it } from 'vitest';
import { ReviewSchedule } from '../src/domain/entities/review-schedule.js';
import { SM2ReviewScheduler } from '../src/infrastructure/scheduler/sm2-review-scheduler.js';
import { createLearnerId } from '@cognilearn/shared';

describe('SM2ReviewScheduler', () => {
  const scheduler = new SM2ReviewScheduler();
  const learnerId = createLearnerId('00000000-0000-4000-8000-000000000001');
  const at = new Date('2025-06-01T12:00:00.000Z');

  function baseItem(): ReviewSchedule {
    return ReviewSchedule.create({
      id: 'review-1',
      learnerId,
      packId: 'english@1.0.0',
      topicId: 'verbs',
      topicName: 'Verbs',
      source: 'sm2_auto',
      at,
    });
  }

  it('resets interval on failed quality (<3)', () => {
    const updated = scheduler.update(baseItem(), 2, at);
    expect(updated.repetitions).toBe(0);
    expect(updated.intervalDays).toBe(1);
    expect(updated.easeFactor).toBeGreaterThanOrEqual(1.3);
  });

  it('sets first success interval to 1 day', () => {
    const updated = scheduler.update(baseItem(), 4, at);
    expect(updated.repetitions).toBe(1);
    expect(updated.intervalDays).toBe(1);
  });

  it('sets second success interval to 6 days', () => {
    const first = scheduler.update(baseItem(), 4, at);
    const second = scheduler.update(first, 4, at);
    expect(second.repetitions).toBe(2);
    expect(second.intervalDays).toBe(6);
  });

  it('multiplies interval by ease factor on third success', () => {
    let item = baseItem();
    item = scheduler.update(item, 5, at);
    item = scheduler.update(item, 5, at);
    item = scheduler.update(item, 5, at);
    expect(item.repetitions).toBe(3);
    expect(item.intervalDays).toBeGreaterThan(6);
  });

  it('never drops ease factor below 1.3', () => {
    let item = baseItem();
    for (let i = 0; i < 10; i += 1) {
      item = scheduler.update(item, 0, at);
    }
    expect(item.easeFactor).toBe(1.3);
  });
});
