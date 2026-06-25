export interface AgentLLMPort {
  complete(request: {
    systemPrompt: string;
    userMessage: string;
    temperature?: number;
    maxTokens?: number;
    jsonMode?: boolean;
  }): Promise<{ text: string; tokensUsed: number }>;
}

export interface TeacherInput {
  learnerId: string;
  sessionId: string;
  conceptIds: string[];
  userQuestion: string;
  phase: 'lesson' | 'practice' | 'evaluation';
  style?: 'socratic' | 'direct' | 'interactive';
  language: string;
  topic: string;
  masteryLevel: number;
  currentGoal: string;
  learningStyle: string;
  ragContext: string;
  memories: string;
}

export interface TeacherOutput {
  text: string;
  tokensUsed: number;
  phase: TeacherInput['phase'];
}
