import type { LearnerId, ConceptId } from '@cognilearn/shared';
import type { DigitalTwin, TwinRefreshTrigger } from '../domain/digital-twin.js';

export interface ITwinRepository {
  get(learnerId: LearnerId): Promise<DigitalTwin | null>;
  upsert(twin: DigitalTwin): Promise<DigitalTwin>;
}

export interface ProcessedEventStore {
  hasProcessed(eventId: string): Promise<boolean>;
  markProcessed(eventId: string): Promise<void>;
}

export interface SessionCompletedPayload {
  readonly sessionId: string;
  readonly durationMin: number;
  readonly engagementScore: number;
  readonly topics: string[];
  readonly attempts: Array<{
    readonly conceptId: ConceptId;
    readonly correct: boolean;
    readonly difficulty: number;
    readonly score: number;
  }>;
}

export interface AttemptPayload {
  readonly conceptId: ConceptId;
  readonly correct: boolean;
  readonly difficulty: number;
  readonly score: number;
}

export interface MasteryUpdatedPayload {
  readonly learnerId: LearnerId;
  readonly conceptId: ConceptId;
  readonly previousScore: number;
  readonly newScore: number;
  readonly delta: number;
}

export interface SessionCompletedBusPayload {
  readonly sessionId: string;
  readonly learnerId: LearnerId;
  readonly totalDurationMs: number;
  readonly sessionScore: number;
}

export interface AttemptRecordedBusPayload {
  readonly learnerId: LearnerId;
  readonly conceptId: ConceptId;
  readonly score: number;
  readonly outcome: string;
}

export interface MemoryConsolidatedBusPayload {
  readonly learnerId: LearnerId;
}

export type TwinUpdateEvent =
  | {
      readonly eventId: string;
      readonly type: 'session.completed';
      readonly learnerId: LearnerId;
      readonly occurredAt: string;
      readonly payload: SessionCompletedPayload;
    }
  | {
      readonly eventId: string;
      readonly type: 'exercise.attempted';
      readonly learnerId: LearnerId;
      readonly occurredAt: string;
      readonly payload: AttemptPayload;
    }
  | {
      readonly eventId: string;
      readonly type: 'memory.consolidated';
      readonly learnerId: LearnerId;
      readonly occurredAt: string;
      readonly payload: MemoryConsolidatedBusPayload;
    }
  | {
      readonly eventId: string;
      readonly type: 'review.completed' | 'reflection.completed' | 'streak.updated' | 'goal.updated';
      readonly learnerId: LearnerId;
      readonly occurredAt: string;
      readonly payload: Record<string, unknown>;
    };

export interface DigitalTwinServicePort {
  getTwin(learnerId: LearnerId): Promise<DigitalTwin>;
  applyEvent(event: TwinUpdateEvent): Promise<DigitalTwin>;
  refresh(learnerId: LearnerId, trigger: TwinRefreshTrigger): Promise<DigitalTwin>;
}
