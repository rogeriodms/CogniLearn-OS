import { AggregateRoot, nowTimestampMs } from '@cognilearn/shared';
import type { LearnerId, PackId, SessionId } from '@cognilearn/shared';
import type { ActivityPlan } from '@cognilearn/planner';
import { SessionStateMachine, assertSessionActive, assertSessionIdle } from './session-state.js';
import type {
  AttemptRecord,
  LearningSessionProps,
  OrchestratorPhaseType,
  SessionStatus,
} from './types.js';
import { ORCHESTRATOR_PHASES, isOrchestratorPhase } from './types.js';

export class LearningSession extends AggregateRoot<LearningSessionProps> {
  private readonly stateMachine: SessionStateMachine;

  private constructor(props: LearningSessionProps) {
    super(props);
    this.stateMachine = new SessionStateMachine(props.status);
  }

  static create(params: {
    id: SessionId;
    learnerId: LearnerId;
    packId: PackId;
    plan: ActivityPlan;
  }): LearningSession {
    const now = nowTimestampMs();
    return new LearningSession({
      id: params.id,
      learnerId: params.learnerId,
      packId: params.packId,
      plan: params.plan,
      status: 'idle',
      currentPhaseIndex: 0,
      attempts: [],
      masteryDeltas: new Map(),
      startedAt: null,
      completedAt: null,
      createdAt: now,
      updatedAt: now,
    });
  }

  get sessionId(): SessionId {
    return this.props.id;
  }

  get learnerId(): LearnerId {
    return this.props.learnerId;
  }

  get packId(): PackId {
    return this.props.packId;
  }

  get plan(): ActivityPlan {
    return this.props.plan;
  }

  get status(): SessionStatus {
    return this.props.status;
  }

  get currentPhase(): OrchestratorPhaseType | null {
    const phase = this.getOrchestratorPhases()[this.props.currentPhaseIndex];
    return phase ?? null;
  }

  get attempts(): readonly AttemptRecord[] {
    return this.props.attempts;
  }

  get startedAt(): Date | null {
    return this.props.startedAt;
  }

  get completedAt(): Date | null {
    return this.props.completedAt;
  }

  get masteryDeltas(): ReadonlyMap<string, number> {
    return this.props.masteryDeltas;
  }

  start(): void {
    assertSessionIdle(this.props.status);
    this.stateMachine.transition('active');
    this.patch({
      status: 'active',
      startedAt: new Date(),
    });
    this.incrementVersion();
  }

  advancePhase(): OrchestratorPhaseType | null {
    assertSessionActive(this.props.status);
    const phases = this.getOrchestratorPhases();
    const nextIndex = this.props.currentPhaseIndex + 1;

    if (nextIndex >= phases.length) {
      this.complete();
      return null;
    }

    this.patch({ currentPhaseIndex: nextIndex });
    this.incrementVersion();
    return phases[nextIndex] ?? null;
  }

  recordAttempt(attempt: AttemptRecord): void {
    assertSessionActive(this.props.status);
    this.props.attempts.push(attempt);
    this.patch({ attempts: [...this.props.attempts] });
    this.incrementVersion();
  }

  recordMasteryDelta(conceptId: string, delta: number): void {
    const current = this.props.masteryDeltas.get(conceptId) ?? 0;
    this.props.masteryDeltas.set(conceptId, current + delta);
    this.patch({ masteryDeltas: new Map(this.props.masteryDeltas) });
    this.incrementVersion();
  }

  complete(): void {
    assertSessionActive(this.props.status);
    this.stateMachine.transition('completed');
    this.patch({
      status: 'completed',
      completedAt: new Date(),
    });
    this.incrementVersion();
  }

  getOrchestratorPhases(): OrchestratorPhaseType[] {
    return this.props.plan.phases
      .map((phase) => phase.type)
      .filter(isOrchestratorPhase);
  }

  getPhasesCompleted(): number {
    if (this.props.status === 'completed') {
      return this.getOrchestratorPhases().length;
    }
    return this.props.currentPhaseIndex;
  }

  private patch(partial: Partial<LearningSessionProps>): void {
    Object.assign(this.props, partial, { updatedAt: nowTimestampMs() });
  }
}

export { ORCHESTRATOR_PHASES };
