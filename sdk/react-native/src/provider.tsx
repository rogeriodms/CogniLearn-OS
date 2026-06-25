import type { PropsWithChildren } from 'react';
import { useContext, useEffect, useMemo, useState } from 'react';

import { createLearnerId } from '@cognilearn/shared';

import { bootstrapCogniLearn, createCogniLearnServices } from './bootstrap.js';
import type { BootstrapPhase, CogniLearnConfig, CogniLearnContextValue } from './context-types.js';
import { CogniLearnContext, useCogniLearnContext } from './context.js';
import { openCogniLearnDatabase } from './sqlite/connection.js';

const DEFAULT_LEARNER_ID = createLearnerId('00000000-0000-4000-8000-000000000001');

export interface CogniLearnProviderProps extends PropsWithChildren {
  readonly config?: CogniLearnConfig;
}

export function CogniLearnProvider({ children, config = {} }: CogniLearnProviderProps) {
  const [phase, setPhase] = useState<BootstrapPhase>('idle');
  const [contextValue, setContextValue] = useState<CogniLearnContextValue | null>(null);

  const resolvedConfig = useMemo(
    () => ({
      locale: config.locale ?? 'pt-PT',
      dbName: config.dbName ?? 'cognilearn.db',
      learnerId: config.learnerId ?? DEFAULT_LEARNER_ID,
      ...(config.displayName !== undefined ? { displayName: config.displayName } : {}),
    }),
    [config.dbName, config.displayName, config.learnerId, config.locale],
  );

  useEffect(() => {
    let cancelled = false;

    (async () => {
      setPhase('bootstrapping');
      try {
        const { db, services } = await bootstrapCogniLearn(() =>
          openCogniLearnDatabase(resolvedConfig.dbName),
        );

        if (cancelled) {
          return;
        }

        setContextValue({
          config: resolvedConfig,
          services,
          db,
          isReady: true,
          bootstrapError: null,
        });
        setPhase('ready');
      } catch (cause) {
        if (cancelled) {
          return;
        }

        const bootstrapError =
          cause instanceof Error ? cause : new Error('Failed to bootstrap CogniLearn');
        setContextValue({
          config: resolvedConfig,
          services: createCogniLearnServices(),
          db: {
            db: null as never,
            exec: async () => {
              throw bootstrapError;
            },
            getFirst: async () => {
              throw bootstrapError;
            },
            run: async () => {
              throw bootstrapError;
            },
          },
          isReady: false,
          bootstrapError,
        });
        setPhase('error');
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [resolvedConfig]);

  if ((phase === 'idle' || phase === 'bootstrapping') && !contextValue) {
    return null;
  }

  if (!contextValue) {
    return null;
  }

  return <CogniLearnContext.Provider value={contextValue}>{children}</CogniLearnContext.Provider>;
}

export function useCogniLearnConfig(): CogniLearnContextValue['config'] {
  return useCogniLearnContext().config;
}

export function useCogniLearnLocale(): string {
  return useCogniLearnConfig().locale;
}

export function useCogniLearnReady(): boolean {
  const ctx = useContext(CogniLearnContext);
  return ctx?.isReady ?? false;
}

export type { CogniLearnConfig };
