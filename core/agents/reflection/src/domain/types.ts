export interface AgentLLMPort {
  complete(request: {
    systemPrompt: string;
    userMessage: string;
    temperature?: number;
    jsonMode?: boolean;
  }): Promise<{ text: string; tokensUsed: number }>;
}

export interface SessionTranscript {
  phases: Array<{ type: string; durationMin: number; conceptIds: string[]; notes?: string }>;
  teacherInteractions: number;
  hintsUsed: number;
  aborts: number;
}

export interface ReflectionInput {
  sessionId: string;
  learnerId: string;
  transcript: SessionTranscript;
  exerciseResults: unknown[];
  sessionScore: { overall: number };
  plan: { phases: unknown[] };
  language: string;
  twinSummary: string;
}

export interface ReflectionReport {
  sessionId: string;
  summary: string;
  strengths: string[];
  weaknesses: string[];
  breakthroughs: string[];
  recommendedFocus: string[];
  emotionalTone: 'positive' | 'neutral' | 'frustrated' | 'confident';
  metacognitiveInsights: string[];
  nextSessionSuggestions: {
    sessionType?: string;
    difficultyBias?: number;
    priorityConcepts: string[];
  };
}

export interface ReflectionOutput {
  report: ReflectionReport | null;
  rawText: string;
  tokensUsed: number;
  valid: boolean;
}
