export interface AgentLLMPort {
  complete(request: {
    systemPrompt: string;
    userMessage: string;
    temperature?: number;
    jsonMode?: boolean;
  }): Promise<{ text: string; tokensUsed: number }>;
}

export type MemoryType = 'episodic' | 'semantic' | 'procedural' | 'error';

export interface MemoryExtraction {
  type: MemoryType;
  content: string;
  conceptIds: string[];
  confidence: number;
  salience: number;
  metadata?: {
    errorPattern?: string;
    correctiveAction?: string;
    sourceExerciseId?: string;
  };
}

export interface MemoryAgentInput {
  learnerId: string;
  sessionId: string;
  reflectionReport: Record<string, unknown>;
  transcript: { phases: unknown[]; teacherInteractions: number; hintsUsed: number; aborts: number };
  exerciseResults: unknown[];
  existingMemoriesSummary: string;
  twinSummary: string;
}

export interface MemoryAgentOutput {
  extractions: MemoryExtraction[];
  rawText: string;
  tokensUsed: number;
  valid: boolean;
}
