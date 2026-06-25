import { DomainError } from '@cognilearn/shared';

export type PlannerErrorCode = 'NO_UNLOCKED_CONCEPTS' | 'NO_CANDIDATES' | 'INVALID_BUDGET';

export class PlannerError extends DomainError {
  readonly plannerCode: PlannerErrorCode;
  readonly packId: string;

  constructor(code: PlannerErrorCode, packId: string, message?: string) {
    super('DOMAIN_ERROR', message ?? `Planner error: ${code} for pack ${packId}`, {
      plannerCode: code,
      packId,
    });
    this.name = 'PlannerError';
    this.plannerCode = code;
    this.packId = packId;
  }
}
