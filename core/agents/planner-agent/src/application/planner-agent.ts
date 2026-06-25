import { PLANNER_SYSTEM_PROMPT } from './prompts.js';
import type { AgentLLMPort, PlannerInput, PlannerOutput, SessionPlan } from '../domain/types.js';

export class PlannerAgent {
  async execute(input: PlannerInput, llm: AgentLLMPort): Promise<PlannerOutput> {
    const systemPrompt = `${PLANNER_SYSTEM_PROMPT}

STUDENT PROFILE:
${input.twinSummary}

ACTIVE GOAL: ${input.currentGoal}
TIME BUDGET MIN: ${input.timeBudgetMin}
SESSION TYPE: ${input.sessionType}

BASE PLAN:
${JSON.stringify(input.basePlan)}`;

    const response = await llm.complete({
      systemPrompt,
      userMessage: `Refine session plan for session ${input.sessionId}`,
      temperature: 0.4,
      jsonMode: true,
    });

    let plan: SessionPlan | null = null;
    let valid = false;
    try {
      plan = JSON.parse(response.text) as SessionPlan;
      valid = Boolean(plan?.sessionId && Array.isArray(plan.phases));
    } catch {
      valid = false;
    }

    return { plan, rawText: response.text, tokensUsed: response.tokensUsed, valid };
  }
}
