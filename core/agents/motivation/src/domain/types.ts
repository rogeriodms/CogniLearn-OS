export interface AgentLLMPort {
  complete(request: {
    systemPrompt: string;
    userMessage: string;
    temperature?: number;
  }): Promise<{ text: string; tokensUsed: number }>;
}

export type MotivationTrigger =
  | 'session_start'
  | 'session_complete'
  | 'streak_milestone'
  | 'failure_recovery'
  | 'concept_mastered';

export interface MotivationContext {
  currentGoal?: string;
  sessionScore?: number;
  streakDays?: number;
  recentMastery?: string;
  failedConcept?: string;
  emotionalTone?: string;
}

export interface MotivationInput {
  learnerId: string;
  trigger: MotivationTrigger;
  context: MotivationContext;
  language: string;
  twinSummary: string;
}

export interface MotivationOutput {
  text: string;
  wordCount: number;
  trigger: MotivationTrigger;
  tokensUsed: number;
}
