import { ANALYTICS_SYSTEM_PROMPT } from './prompts.js';
import type { AgentLLMPort, AnalyticsInput, AnalyticsInsight, AnalyticsOutput } from '../domain/types.js';

export class AnalyticsAgent {
  async execute(input: AnalyticsInput, llm: AgentLLMPort): Promise<AnalyticsOutput> {
    const systemPrompt = `${ANALYTICS_SYSTEM_PROMPT}

STUDENT PROFILE:
${input.twinSummary}

TIME RANGE: ${input.timeRange.from.toISOString()} to ${input.timeRange.to.toISOString()}
LANGUAGE: ${input.language}

AGGREGATED DATA:
${JSON.stringify(input.aggregates)}`;

    const response = await llm.complete({
      systemPrompt,
      userMessage: `Generate analytics insights for learner ${input.learnerId}`,
      temperature: 0.2,
      jsonMode: true,
    });

    let insights: AnalyticsInsight[] = [];
    let valid = false;
    try {
      insights = JSON.parse(response.text) as AnalyticsInsight[];
      valid = Array.isArray(insights) && insights.length <= 10;
    } catch {
      valid = false;
    }

    return { insights, rawText: response.text, tokensUsed: response.tokensUsed, valid };
  }
}
