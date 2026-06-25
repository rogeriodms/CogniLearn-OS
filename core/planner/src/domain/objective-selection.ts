import type {
  ConceptObjectiveScore,
  CurriculumGraph,
  Goal,
  ObjectiveSelection,
  TwinSummary,
} from './types.js';
import type { SessionId } from '@cognilearn/shared';
import { getAncestors } from './curriculum-utils.js';
import { getClock } from '../utils/clock.js';
import { clamp, daysBetween } from '../utils/math.js';

export interface ObjectiveSelectionContext {
  learnerId: string;
  packId: string;
  sessionId: SessionId;
  activeGoals: Goal[];
  masterySnapshot: ReadonlyMap<string, number>;
  twin: TwinSummary;
  curriculum: CurriculumGraph;
  maxConcepts?: number;
  blockedConceptIds?: readonly string[];
}

export interface ObjectiveSelectorConfig {
  maxActiveGoals: number;
  goalRelevanceAncestorWeight: number;
}

export const DEFAULT_OBJECTIVE_CONFIG: ObjectiveSelectorConfig = {
  maxActiveGoals: 3,
  goalRelevanceAncestorWeight: 0.3,
};

export interface ObjectiveSelector {
  select(context: ObjectiveSelectionContext): ObjectiveSelection;
}

function scoreGoal(goal: Goal, ctx: ObjectiveSelectionContext): number {
  const priorityNorm = goal.priority / 10;
  const deadlineUrgency = goal.deadline
    ? clamp(1 - daysBetween(getClock().now(), goal.deadline) / 30, 0, 1)
    : 0.3;
  const gap = 1 - goal.progress;
  const twinAlign = computeTwinAlignment(goal, ctx.twin);

  return 0.35 * priorityNorm + 0.25 * deadlineUrgency + 0.25 * gap + 0.15 * twinAlign;
}

function computeTwinAlignment(goal: Goal, twin: TwinSummary): number {
  const weak = twin.weakConceptIds ?? [];
  const overlap = goal.targetConceptIds.filter((id) => weak.includes(id)).length;
  if (goal.targetConceptIds.length === 0) return 0.5;
  return overlap / goal.targetConceptIds.length;
}

function addConceptScore(
  scores: Map<string, ConceptObjectiveScore>,
  conceptId: string,
  goal: Goal,
  weight: number,
): void {
  const existing = scores.get(conceptId);
  if (existing) {
    existing.score += weight;
    if (!existing.sources.includes(goal.id)) {
      existing.sources.push(goal.id);
    }
  } else {
    scores.set(conceptId, {
      conceptId,
      score: weight,
      sources: [goal.id],
    });
  }
}

function buildObjectiveRationale(goals: Goal[], concepts: ConceptObjectiveScore[]): string {
  if (goals.length === 0) {
    return 'No active goals — prioritized by curriculum importance.';
  }
  const primary = goals[0]!;
  const topConcept = concepts[0]?.conceptId ?? 'none';
  return `Primary goal "${primary.title}" with top concept ${topConcept}.`;
}

function fallbackPackDefault(ctx: ObjectiveSelectionContext): ObjectiveSelection {
  const blocked = new Set(ctx.blockedConceptIds ?? []);
  const concepts = [...ctx.curriculum.concepts.values()]
    .filter((concept) => {
      if (blocked.has(concept.id)) return false;
      const mastery = ctx.masterySnapshot.get(concept.id) ?? 0;
      return mastery < 80;
    })
    .sort((a, b) => b.importance - a.importance)
    .slice(0, ctx.maxConcepts ?? 20);

  return {
    sessionId: ctx.sessionId,
    primaryGoalId: null,
    activeGoalIds: [],
    priorityConceptIds: concepts.map((concept) => concept.id),
    ancestorWeight: DEFAULT_OBJECTIVE_CONFIG.goalRelevanceAncestorWeight,
    rationale: 'No active goals — prioritized by curriculum importance.',
    scores: concepts.map((concept) => ({
      conceptId: concept.id,
      score: concept.importance,
      sources: ['pack_default'],
    })),
  };
}

export class DefaultObjectiveSelector implements ObjectiveSelector {
  constructor(private readonly config: ObjectiveSelectionConfig = DEFAULT_OBJECTIVE_CONFIG) {}

  select(context: ObjectiveSelectionContext): ObjectiveSelection {
    const maxConcepts = context.maxConcepts ?? 20;
    const blocked = new Set(context.blockedConceptIds ?? []);

    const activeGoals = context.activeGoals.filter(
      (goal) => goal.status === 'active' && goal.progress < 1,
    );

    if (activeGoals.length === 0) {
      return fallbackPackDefault(context);
    }

    const scoredGoals = activeGoals
      .map((goal) => ({ goal, score: scoreGoal(goal, context) }))
      .sort((a, b) => b.score - a.score);

    const selectedGoals = scoredGoals.slice(0, this.config.maxActiveGoals).map((entry) => entry.goal);
    const primaryGoal = selectedGoals[0] ?? null;

    const conceptScores = new Map<string, ConceptObjectiveScore>();

    for (const goal of selectedGoals) {
      for (const conceptId of goal.targetConceptIds) {
        if (blocked.has(conceptId)) continue;
        addConceptScore(conceptScores, conceptId, goal, 1.0);

        const ancestors = getAncestors(context.curriculum, conceptId);
        for (const ancId of ancestors) {
          if (blocked.has(ancId)) continue;
          addConceptScore(
            conceptScores,
            ancId,
            goal,
            this.config.goalRelevanceAncestorWeight,
          );
        }
      }
    }

    for (const [id, entry] of conceptScores) {
      const mastery = context.masterySnapshot.get(id) ?? 0;
      const gapBoost = mastery < 80 ? ((80 - mastery) / 80) * 0.2 : 0;
      entry.score += gapBoost;
    }

    const sorted = [...conceptScores.values()]
      .sort((a, b) => b.score - a.score)
      .slice(0, maxConcepts);

    return {
      sessionId: context.sessionId,
      primaryGoalId: primaryGoal?.id ?? null,
      activeGoalIds: selectedGoals.map((goal) => goal.id),
      priorityConceptIds: sorted.map((entry) => entry.conceptId),
      ancestorWeight: this.config.goalRelevanceAncestorWeight,
      rationale: buildObjectiveRationale(selectedGoals, sorted),
      scores: sorted,
    };
  }
}

export type ObjectiveSelectionConfig = ObjectiveSelectorConfig;

export function selectObjectives(context: ObjectiveSelectionContext): ObjectiveSelection {
  return new DefaultObjectiveSelector().select(context);
}
