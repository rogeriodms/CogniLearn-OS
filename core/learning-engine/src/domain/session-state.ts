import { ConflictError, ValidationError } from '@cognilearn/shared';
import type { SessionStatus } from './types.js';

const VALID_TRANSITIONS: Record<SessionStatus, SessionStatus[]> = {
  idle: ['active'],
  active: ['completed'],
  completed: [],
};

export function assertValidTransition(from: SessionStatus, to: SessionStatus): void {
  if (!VALID_TRANSITIONS[from].includes(to)) {
    throw new ConflictError(`Invalid session transition: ${from} -> ${to}`);
  }
}

export function canTransition(from: SessionStatus, to: SessionStatus): boolean {
  return VALID_TRANSITIONS[from].includes(to);
}

export class SessionStateMachine {
  constructor(private status: SessionStatus) {}

  get current(): SessionStatus {
    return this.status;
  }

  transition(to: SessionStatus): SessionStatus {
    assertValidTransition(this.status, to);
    this.status = to;
    return this.status;
  }
}

export function assertSessionActive(status: SessionStatus): void {
  if (status !== 'active') {
    throw new ValidationError(`Session must be active, got ${status}`);
  }
}

export function assertSessionIdle(status: SessionStatus): void {
  if (status !== 'idle') {
    throw new ValidationError(`Session must be idle, got ${status}`);
  }
}
