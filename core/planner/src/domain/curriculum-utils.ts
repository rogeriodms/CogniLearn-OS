import type { ConceptId } from '@cognilearn/shared';
import type { CurriculumGraph, PrerequisiteEdge } from './types.js';

export function getPrerequisites(curriculum: CurriculumGraph, conceptId: string): string[] {
  return curriculum.edges
    .filter((edge: PrerequisiteEdge) => edge.toConceptId === conceptId)
    .map((edge) => edge.fromConceptId);
}

export function getDependents(curriculum: CurriculumGraph, conceptId: string): string[] {
  return curriculum.edges
    .filter((edge: PrerequisiteEdge) => edge.fromConceptId === conceptId)
    .map((edge) => edge.toConceptId);
}

export function getAncestors(curriculum: CurriculumGraph, conceptId: string): string[] {
  const ancestors: string[] = [];
  const visited = new Set<string>();
  const queue = getPrerequisites(curriculum, conceptId);

  while (queue.length > 0) {
    const current = queue.shift()!;
    if (visited.has(current)) continue;
    visited.add(current);
    ancestors.push(current);
    queue.push(...getPrerequisites(curriculum, current));
  }

  return ancestors;
}

export function isAncestorOfAnyGoal(
  conceptId: string,
  goalConceptIds: Set<string>,
  curriculum: CurriculumGraph,
): boolean {
  for (const goalId of goalConceptIds) {
    const ancestors = getAncestors(curriculum, goalId);
    if (ancestors.includes(conceptId)) return true;
  }
  return false;
}

export function computeUnlockedConcepts(
  curriculum: CurriculumGraph,
  mastery: ReadonlyMap<string, number>,
  blocked: readonly string[],
): string[] {
  const blockedSet = new Set(blocked);
  const result: string[] = [];

  for (const [id] of curriculum.concepts) {
    if (blockedSet.has(id)) continue;

    const prerequisites = getPrerequisites(curriculum, id);
    const allPrereqsMet = prerequisites.every((prereqId) => {
      const prereqMastery = mastery.get(prereqId) ?? 0;
      const prereqNode = curriculum.concepts.get(prereqId);
      if (!prereqNode) return false;
      return prereqMastery >= prereqNode.unlockThreshold;
    });

    if (allPrereqsMet) result.push(id);
  }

  return result;
}

export function allPrerequisitesAbove(
  conceptId: string,
  mastery: ReadonlyMap<string, number>,
  curriculum: CurriculumGraph,
  threshold: number,
): boolean {
  return getPrerequisites(curriculum, conceptId).every(
    (prereqId) => (mastery.get(prereqId) ?? 0) >= threshold,
  );
}

export interface MasteryRecordSnapshot {
  conceptId: ConceptId;
  mastery: number;
  reviewCount: number;
  lastReviewedAt: Date;
  nextReviewAt: Date;
}

export interface ReviewSlot {
  conceptId: ConceptId;
  sequence: number;
  estimatedMin: number;
  targetDifficulty: number;
  priority: number;
}

export interface ISpacedScheduler {
  computeNextReviewDates(records: readonly MasteryRecordSnapshot[]): Map<ConceptId, Date>;
  buildReviewSlots(records: readonly MasteryRecordSnapshot[], budgetMin: number): ReviewSlot[];
}

const SM2_BASE_INTERVALS = [1, 3, 7, 14, 30, 60] as const;

export class SpacedScheduler implements ISpacedScheduler {
  computeNextReviewDates(records: readonly MasteryRecordSnapshot[]): Map<ConceptId, Date> {
    const map = new Map<ConceptId, Date>();
    for (const record of records) {
      const intervalDays = this.sm2Interval(record.reviewCount, record.mastery / 100);
      const next = new Date(record.lastReviewedAt);
      next.setDate(next.getDate() + intervalDays);
      map.set(record.conceptId, next);
    }
    return map;
  }

  buildReviewSlots(records: readonly MasteryRecordSnapshot[], budgetMin: number): ReviewSlot[] {
    const now = new Date();
    const due = records
      .filter((record) => record.nextReviewAt <= now)
      .sort((a, b) => a.nextReviewAt.getTime() - b.nextReviewAt.getTime());

    const slots: ReviewSlot[] = [];
    let remaining = budgetMin;

    for (const record of due) {
      if (remaining <= 0) break;
      const estimatedMin = 3;
      slots.push({
        conceptId: record.conceptId,
        sequence: slots.length,
        estimatedMin,
        targetDifficulty: 0.3 + 0.5 * (record.mastery / 100),
        priority: 90,
      });
      remaining -= estimatedMin;
    }

    return slots;
  }

  private sm2Interval(reviewCount: number, masteryNorm: number): number {
    const idx = Math.min(reviewCount, SM2_BASE_INTERVALS.length - 1);
    const base = SM2_BASE_INTERVALS[idx] ?? 60;
    const factor = masteryNorm > 0.8 ? 1.5 : masteryNorm < 0.4 ? 0.7 : 1;
    return Math.round(base * factor);
  }
}
