import { REFLECTION_SYSTEM_PROMPT } from './prompts.js';
import type { AgentLLMPort, ReflectionInput, ReflectionOutput, ReflectionReport } from '../domain/types.js';

export class ReflectionAgent {
  async execute(input: ReflectionInput, llm: AgentLLMPort): Promise<ReflectionOutput> {
    const systemPrompt = `${REFLECTION_SYSTEM_PROMPT}

STUDENT PROFILE:
${input.twinSummary}

SESSION SCORE: ${input.sessionScore.overall}
LANGUAGE: ${input.language}

SESSION DATA:
${JSON.stringify(input.transcript)}`;

    const response = await llm.complete({
      systemPrompt,
      userMessage: `Reflect on session ${input.sessionId}`,
      temperature: 0.2,
      jsonMode: true,
    });

    let report: ReflectionReport | null = null;
    let valid = false;
    try {
      report = JSON.parse(response.text) as ReflectionReport;
      valid = Boolean(report?.sessionId && report.summary);
    } catch {
      valid = false;
    }

    return { report, rawText: response.text, tokensUsed: response.tokensUsed, valid };
  }
}
