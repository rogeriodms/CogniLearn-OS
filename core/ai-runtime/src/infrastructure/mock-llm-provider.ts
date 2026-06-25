import type { AgentType, CompletionRequest, CompletionResponse, ModelLoadConfig, RuntimeStats } from '../domain/types.js';
import type { ILLMProvider } from '../ports/illm-provider.js';

type MockResponseFactory = (request: CompletionRequest) => CompletionResponse;

const DEFAULT_RESPONSES: Record<string, MockResponseFactory> = {
  teacher: (req) => ({
    text: `Let me guide you through this topic. ${req.userMessage.slice(0, 80)}`,
    tokensUsed: 42,
    finishReason: 'stop',
  }),
  planner: () => ({
    text: JSON.stringify({
      sessionId: 'mock-session',
      phases: [
        { type: 'warmup', durationMin: 5, topics: ['english:greet-hello'] },
        { type: 'lesson', durationMin: 15, topics: ['english:present-simple-intro'], style: 'socratic' },
        { type: 'practice', durationMin: 10, topics: ['english:present-simple-intro'], exerciseCount: 3 },
      ],
      rationale: 'Balanced warmup, lesson, and practice based on mastery.',
      difficultyLevel: 0.4,
    }),
    tokensUsed: 120,
    finishReason: 'stop',
  }),
  examiner_generate: () => ({
    text: JSON.stringify({
      id: 'ex-mock-1',
      type: 'multiple_choice',
      question: 'Which form of "to be" fits: She ___ a student?',
      options: ['am', 'is', 'are', 'be'],
      correctAnswer: 'is',
      explanation: 'Third person singular uses "is".',
      difficulty: 0.3,
      topicId: 'english:present-simple-intro',
      hints: ['Think about subject-verb agreement.'],
    }),
    tokensUsed: 95,
    finishReason: 'stop',
  }),
  examiner_evaluate: () => ({
    text: JSON.stringify({
      exerciseId: 'ex-mock-1',
      isCorrect: true,
      score: 1,
      feedback: 'Correct! "Is" agrees with "she".',
      suggestedReview: [],
    }),
    tokensUsed: 60,
    finishReason: 'stop',
  }),
  reflection: () => ({
    text: JSON.stringify({
      sessionId: 'mock-session',
      summary: 'Solid progress on greetings and verb to be.',
      strengths: ['Good recall of greetings'],
      weaknesses: ['Articles need review'],
      breakthroughs: ['Used "is" correctly in sentences'],
      recommendedFocus: ['english:articles'],
      emotionalTone: 'positive',
      metacognitiveInsights: ['Student self-corrected after hints'],
      nextSessionSuggestions: {
        sessionType: 'standard',
        difficultyBias: 0.45,
        priorityConcepts: ['english:articles'],
      },
    }),
    tokensUsed: 150,
    finishReason: 'stop',
  }),
  memory: () => ({
    text: JSON.stringify([
      {
        type: 'semantic',
        content: 'Student understands present forms of verb to be.',
        conceptIds: ['english:present-simple-intro'],
        confidence: 0.85,
        salience: 0.7,
      },
      {
        type: 'error',
        content: 'Student confuses "a" and "an" before vowel sounds.',
        conceptIds: ['english:articles'],
        confidence: 0.9,
        salience: 0.8,
        metadata: { errorPattern: 'article_vowel', correctiveAction: 'Review a/an rules' },
      },
    ]),
    tokensUsed: 110,
    finishReason: 'stop',
  }),
  motivation: (req) => ({
    text: `Great effort today! Keep building on your progress with ${req.userMessage.includes('goal') ? 'your goal' : 'each session'}.`,
    tokensUsed: 28,
    finishReason: 'stop',
  }),
  analytics: () => ({
    text: JSON.stringify([
      {
        id: 'insight-1',
        type: 'trend',
        title: 'Study consistency improving',
        description: 'Session count increased over the selected period.',
        severity: 'success',
        metric: { name: 'sessionCount', value: 5, unit: 'sessions', changePercent: 25 },
      },
    ]),
    tokensUsed: 80,
    finishReason: 'stop',
  }),
};

export class MockLLMProvider implements ILLMProvider {
  private ready = false;
  private modelId = 'mock-qwen3-4b';
  private totalInferences = 0;
  private customResponses: Map<string, MockResponseFactory> = new Map();

  setResponse(key: string, factory: MockResponseFactory): void {
    this.customResponses.set(key, factory);
  }

  async load(config: ModelLoadConfig): Promise<void> {
    this.modelId = config.modelPath || this.modelId;
    this.ready = true;
  }

  isReady(): boolean {
    return this.ready;
  }

  async complete(request: CompletionRequest): Promise<CompletionResponse> {
    this.totalInferences += 1;
    const key = this.resolveKey(request);
    const factory = this.customResponses.get(key) ?? DEFAULT_RESPONSES[key] ?? DEFAULT_RESPONSES.teacher!;
    return factory(request);
  }

  async *stream(request: CompletionRequest): AsyncIterable<{ token: string; index: number }> {
    const response = await this.complete(request);
    const words = response.text.split(/\s+/);
    for (let i = 0; i < words.length; i++) {
      yield { token: (i === 0 ? '' : ' ') + words[i]!, index: i };
    }
  }

  async unload(): Promise<void> {
    this.ready = false;
  }

  getStats() {
    return {
      modelLoaded: this.ready,
      modelId: this.modelId,
      totalInferences: this.totalInferences,
    };
  }

  private resolveKey(request: CompletionRequest): string {
    const prompt = request.systemPrompt.toLowerCase();
    if (prompt.includes('teacher agent')) return 'teacher';
    if (prompt.includes('planner agent')) return 'planner';
    if (prompt.includes('examiner agent')) {
      return prompt.includes('evaluation mode') ? 'examiner_evaluate' : 'examiner_generate';
    }
    if (prompt.includes('reflection agent')) return 'reflection';
    if (prompt.includes('memory agent')) return 'memory';
    if (prompt.includes('motivation agent')) return 'motivation';
    if (prompt.includes('analytics agent')) return 'analytics';
    return 'teacher';
  }
}

export type { AgentType };
