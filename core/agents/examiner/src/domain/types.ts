export interface AgentLLMPort {
  complete(request: {
    systemPrompt: string;
    userMessage: string;
    temperature?: number;
    jsonMode?: boolean;
  }): Promise<{ text: string; tokensUsed: number }>;
}

export type ExerciseType =
  | 'multiple_choice'
  | 'fill_blank'
  | 'short_answer'
  | 'true_false'
  | 'ordering';

export interface GeneratedExercise {
  id: string;
  type: ExerciseType;
  question: string;
  options?: string[];
  correctAnswer: string | string[];
  explanation: string;
  difficulty: number;
  topicId: string;
  hints: string[];
}

export interface EvaluationResult {
  exerciseId: string;
  isCorrect: boolean;
  score: number;
  feedback: string;
  misconception?: string;
  suggestedReview: string[];
}

export interface ExaminerGenerateInput {
  mode: 'generate';
  conceptId: string;
  topic: string;
  difficulty: number;
  phase: 'warmup' | 'practice' | 'evaluation';
  language: string;
  errorMemories: string[];
  recentExerciseIds: string[];
  ragContext: string;
}

export interface ExaminerEvaluateInput {
  mode: 'evaluate';
  exerciseId: string;
  question: string;
  correctAnswer: string;
  studentAnswer: string;
  conceptId: string;
  language: string;
}

export type ExaminerInput = ExaminerGenerateInput | ExaminerEvaluateInput;

export interface ExaminerOutput {
  result: GeneratedExercise | EvaluationResult | null;
  rawText: string;
  tokensUsed: number;
  valid: boolean;
}
