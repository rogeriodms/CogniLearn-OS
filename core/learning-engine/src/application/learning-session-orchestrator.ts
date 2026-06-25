import type { IEventBus, LearnerId, SessionId } from '@cognilearn/shared';
import { createEnvelope, createSessionId, DOMAIN_EVENT_SCHEMA_VERSION } from '@cognilearn/shared';

export type SessionPhase = 'idle' | 'intro' | 'exercise' | 'summary' | 'completed';

export interface LearningSession {
  readonly sessionId: SessionId;
  readonly learnerId: LearnerId;
  readonly lessonId: string;
  readonly lessonTitle: string;
  readonly phase: SessionPhase;
  readonly step: number;
  readonly totalSteps: number;
}

export interface StartSessionInput {
  readonly learnerId: LearnerId;
  readonly lessonId: string;
  readonly lessonTitle: string;
  readonly totalSteps?: number;
}

export class LearningSessionOrchestrator {
  private activeSession: LearningSession | null = null;

  constructor(private readonly eventBus: IEventBus) {}

  getActiveSession(): LearningSession | null {
    return this.activeSession;
  }

  async startSession(input: StartSessionInput): Promise<LearningSession> {
    const session: LearningSession = {
      sessionId: createSessionId(),
      learnerId: input.learnerId,
      lessonId: input.lessonId,
      lessonTitle: input.lessonTitle,
      phase: 'intro',
      step: 1,
      totalSteps: input.totalSteps ?? 8,
    };

    this.activeSession = session;

    await this.eventBus.publish(
      createEnvelope({
        eventType: 'learning.session_started',
        aggregateId: session.sessionId,
        aggregateType: 'LearningSession',
        payload: session,
        schemaVersion: DOMAIN_EVENT_SCHEMA_VERSION,
      }),
    );

    return session;
  }

  async advancePhase(): Promise<LearningSession | null> {
    if (!this.activeSession) {
      return null;
    }

    const phaseOrder: SessionPhase[] = ['intro', 'exercise', 'summary', 'completed'];
    const currentIndex = phaseOrder.indexOf(this.activeSession.phase);
    const nextPhase = phaseOrder[Math.min(currentIndex + 1, phaseOrder.length - 1)] ?? 'completed';

    this.activeSession = {
      ...this.activeSession,
      phase: nextPhase,
      step: Math.min(this.activeSession.step + 1, this.activeSession.totalSteps),
    };

    return this.activeSession;
  }

  async endSession(): Promise<void> {
    if (!this.activeSession) {
      return;
    }

    const session = this.activeSession;
    this.activeSession = null;

    await this.eventBus.publish(
      createEnvelope({
        eventType: 'learning.session_completed',
        aggregateId: session.sessionId,
        aggregateType: 'LearningSession',
        payload: session,
        schemaVersion: DOMAIN_EVENT_SCHEMA_VERSION,
      }),
    );
  }
}
