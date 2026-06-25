import { MEMORY_AGENT_SYSTEM_PROMPT } from './prompts.js';
import type { AgentLLMPort, MemoryAgentInput, MemoryAgentOutput, MemoryExtraction } from '../domain/types.js';

export class MemoryAgent {
  async execute(input: MemoryAgentInput, llm: AgentLLMPort): Promise<MemoryAgentOutput> {
    const systemPrompt = `${MEMORY_AGENT_SYSTEM_PROMPT}

REFLECTION REPORT:
${JSON.stringify(input.reflectionReport)}

STUDENT PROFILE:
${input.twinSummary}

EXISTING MEMORIES:
${input.existingMemoriesSummary || '(none)'}`;

    const response = await llm.complete({
      systemPrompt,
      userMessage: `Extract memories for session ${input.sessionId}`,
      temperature: 0.1,
      jsonMode: true,
    });

    let extractions: MemoryExtraction[] = [];
    let valid = false;
    try {
      extractions = JSON.parse(response.text) as MemoryExtraction[];
      valid = Array.isArray(extractions) && extractions.every((e) => e.type && e.content);
    } catch {
      valid = false;
    }

    return { extractions, rawText: response.text, tokensUsed: response.tokensUsed, valid };
  }
}
