import type { EventId, LearnerId } from '@cognilearn/shared';

export type AnalyticsEventType =
  | 'session_started'
  | 'session_completed'
  | 'session_aborted'
  | 'exercise_attempted'
  | 'attempt_recorded'
  | 'review_completed'
  | 'mastery_updated'
  | 'pack_installed'
  | 'model_loaded'
  | 'custom';

export interface AnalyticsEvent {
  id: EventId;
  type: AnalyticsEventType;
  learnerId: LearnerId;
  timestamp: Date;
  aggregateId: string;
  aggregateType: string;
  properties: Record<string, string | number | boolean>;
  schemaVersion: number;
}

export type AnalyticsEventInput = Omit<AnalyticsEvent, 'id'>;

export interface StudyTimeKpi {
  totalMinutes: number;
  dailyBreakdown: Array<{ date: string; minutes: number }>;
  averagePerDay: number;
}

export interface StreakKpi {
  current: number;
  longest: number;
  lastQualifiedDate: string | null;
  isActiveToday: boolean;
}

export interface MasteryGrowthKpi {
  startScore: number;
  endScore: number;
  absoluteDelta: number;
  percentDelta: number;
  trend: 'up' | 'down' | 'stable';
  points: Array<{ date: string; score: number }>;
}

export interface LearnerKpis {
  studyTime: StudyTimeKpi;
  streak: StreakKpi;
  masteryGrowth: MasteryGrowthKpi;
}

export function toDateKey(date: Date): string {
  return date.toISOString().slice(0, 10);
}

export function addDays(date: Date, days: number): Date {
  const result = new Date(date);
  result.setUTCDate(result.getUTCDate() + days);
  return result;
}

export function daysBetweenDates(from: string, to: string): number {
  const start = new Date(`${from}T00:00:00Z`).getTime();
  const end = new Date(`${to}T00:00:00Z`).getTime();
  return Math.round((end - start) / 86_400_000);
}
