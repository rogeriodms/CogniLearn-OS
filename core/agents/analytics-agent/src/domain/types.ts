export interface AgentLLMPort {
  complete(request: {
    systemPrompt: string;
    userMessage: string;
    temperature?: number;
    jsonMode?: boolean;
  }): Promise<{ text: string; tokensUsed: number }>;
}

export interface AnalyticsAggregates {
  sessionCount: number;
  avgSessionScore: number;
  totalStudyMinutes: number;
  masteryDelta: Record<string, number>;
  accuracyByPhase: Record<string, number>;
  retentionRate: number;
  streakDays: number;
  topWeakConcepts: string[];
  topStrongConcepts: string[];
  abortRate: number;
}

export interface AnalyticsInput {
  learnerId: string;
  timeRange: { from: Date; to: Date };
  aggregates: AnalyticsAggregates;
  twinSummary: string;
  language: string;
}

export interface AnalyticsInsight {
  id: string;
  type: 'trend' | 'alert' | 'recommendation' | 'milestone';
  title: string;
  description: string;
  severity: 'info' | 'warning' | 'success';
  metric?: {
    name: string;
    value: number;
    unit: string;
    changePercent?: number;
  };
}

export interface AnalyticsOutput {
  insights: AnalyticsInsight[];
  rawText: string;
  tokensUsed: number;
  valid: boolean;
}
