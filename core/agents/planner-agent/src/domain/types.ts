export interface AgentLLMPort {
  complete(request: {
    systemPrompt: string;
    userMessage: string;
    temperature?: number;
    jsonMode?: boolean;
  }): Promise<{ text: string; tokensUsed: number }>;
}

export interface SessionPhase {
  type: 'warmup' | 'lesson' | 'practice' | 'evaluation' | 'reflection';
  durationMin: number;
  topics: string[];
  style?: 'socratic' | 'direct' | 'interactive';
  exerciseCount?: number;
  format?: 'quiz' | 'freeform' | 'mixed';
}

export interface SessionPlan {
  sessionId: string;
  phases: SessionPhase[];
  rationale: string;
  difficultyLevel: number;
}

export interface PlannerInput {
  sessionId: string;
  learnerId: string;
  timeBudgetMin: number;
  sessionType: string;
  basePlan: { phases: SessionPhase[] };
  reviewQueue: unknown[];
  masteryMap: Record<string, number>;
  currentGoal: string;
  twinSummary: string;
}

export interface PlannerOutput {
  plan: SessionPlan | null;
  rawText: string;
  tokensUsed: number;
  valid: boolean;
}
