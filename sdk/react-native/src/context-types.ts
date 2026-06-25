import type { LearnerId } from '@cognilearn/shared';

import type { CogniLearnServices } from './bootstrap.js';
import type { SqliteConnection } from './sqlite/connection.js';

export interface CogniLearnConfig {
  readonly locale?: string;
  readonly learnerId?: LearnerId;
  readonly displayName?: string;
  readonly dbName?: string;
}

export interface CogniLearnContextValue {
  readonly config: Required<Pick<CogniLearnConfig, 'locale' | 'dbName'>> &
    Pick<CogniLearnConfig, 'displayName'> & { readonly learnerId: LearnerId };
  readonly services: CogniLearnServices;
  readonly db: SqliteConnection;
  readonly isReady: boolean;
  readonly bootstrapError: Error | null;
}

export type BootstrapPhase = 'idle' | 'bootstrapping' | 'ready' | 'error';
