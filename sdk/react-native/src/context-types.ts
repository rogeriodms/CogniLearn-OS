import type { LearnerId } from '@cognilearn/shared';
import type { LLMRuntimeMode } from '@cognilearn/ai-runtime';

import type { CogniLearnServices } from './bootstrap.js';
import type { SqliteConnection } from './sqlite/connection.js';

export interface CogniLearnConfig {
  readonly locale?: string;
  readonly learnerId?: LearnerId;
  readonly displayName?: string;
  readonly dbName?: string;
  /** LLM runtime: mock (default) or llama-cpp for local GGUF */
  readonly llmMode?: LLMRuntimeMode;
  readonly modelPath?: string;
  readonly contextSize?: number;
  readonly nGpuLayers?: number;
  /** Path to english knowledge pack directory */
  readonly englishPackPath?: string;
  /** Load embedded English pack (default on React Native) */
  readonly useBundledEnglishPack?: boolean;
  /** Enable SQLCipher with per-device key from SecureStore */
  readonly useSqlCipher?: boolean;
}

export type ResolvedCogniLearnConfig = Required<Pick<CogniLearnConfig, 'locale' | 'dbName' | 'llmMode'>> &
  Pick<
    CogniLearnConfig,
    | 'displayName'
    | 'modelPath'
    | 'contextSize'
    | 'nGpuLayers'
    | 'englishPackPath'
    | 'useBundledEnglishPack'
    | 'useSqlCipher'
  > & {
    readonly learnerId: LearnerId;
  };

export interface CogniLearnContextValue {
  readonly config: ResolvedCogniLearnConfig;
  readonly services: CogniLearnServices;
  readonly db: SqliteConnection;
  readonly isReady: boolean;
  readonly bootstrapError: Error | null;
}

export type BootstrapPhase = 'idle' | 'bootstrapping' | 'ready' | 'error';
