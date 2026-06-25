import type { InferenceRequest, InferenceResult, BuildContextInput, CompletionRequest } from '../domain/types.js';
import { ContextManager } from '../context/context-manager.js';
import type { ILLMProvider } from '../ports/illm-provider.js';

function tryParseJson(text: string): { parsed?: unknown; valid: boolean } {
  const trimmed = text.trim();
  try {
    return { parsed: JSON.parse(trimmed) as unknown, valid: true };
  } catch {
    return { valid: false };
  }
}

export class InferencePipeline {
  constructor(
    private readonly llm: ILLMProvider,
    private readonly contextManager: ContextManager = new ContextManager(),
  ) {}

  async run(request: InferenceRequest): Promise<InferenceResult> {
    const contextInput: BuildContextInput = {
      agent: request.agent,
      systemPrompt: request.systemPrompt,
      digitalTwin: request.context.digitalTwin,
      userMessage: request.userMessage,
    };
    if (request.context.memories !== undefined) {
      contextInput.memories = request.context.memories;
    }
    if (request.context.ragChunks !== undefined) {
      contextInput.ragChunks = request.context.ragChunks;
    }
    if (request.context.conversationHistory !== undefined) {
      contextInput.history = request.context.conversationHistory;
    }

    const built = this.contextManager.buildContext(contextInput);

    const completionRequest: CompletionRequest = {
      systemPrompt: built.formattedPrompt,
      userMessage: request.userMessage,
    };
    if (request.temperature !== undefined) completionRequest.temperature = request.temperature;
    if (request.maxTokens !== undefined) completionRequest.maxTokens = request.maxTokens;
    if (request.jsonMode !== undefined) completionRequest.jsonMode = request.jsonMode;

    const response = await this.llm.complete(completionRequest);

    const jsonAgents = new Set(['planner', 'examiner', 'reflection', 'memory', 'analytics']);
    let structured: unknown;
    let valid = true;

    if (jsonAgents.has(request.agent) || request.jsonMode) {
      const parsed = tryParseJson(response.text);
      structured = parsed.parsed;
      valid = parsed.valid;
    }

    return {
      text: response.text,
      structured,
      tokensUsed: response.tokensUsed,
      contextTokens: built.totalTokens,
      valid,
    };
  }
}
