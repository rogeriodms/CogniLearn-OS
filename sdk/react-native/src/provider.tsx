import type { PropsWithChildren } from 'react';
import { useContext, useEffect, useMemo, useState } from 'react';

import { createLearnerId } from '@cognilearn/shared';

import { bootstrapCogniLearn, createCogniLearnServices } from './bootstrap.js';
import type { BootstrapPhase, CogniLearnConfig, CogniLearnContextValue, ResolvedCogniLearnConfig } from './context-types.js';
import { CogniLearnContext, useCogniLearnContext } from './context.js';
import { isReactNativeRuntime } from './llm/react-native-llm-provider.js';
import { openCogniLearnDatabase } from './sqlite/connection.js';

const DEFAULT_LEARNER_ID = createLearnerId('00000000-0000-4000-8000-000000000001');

async function initializeNativeModules(config: CogniLearnConfig): Promise<void> {
  if (!isReactNativeRuntime()) {
    return;
  }

  try {
    const { registerExpoSqlCipherAdapter } = await import('./sqlite/expo-sqlcipher-adapter.js');
    await registerExpoSqlCipherAdapter();
  } catch {
    // SecureStore optional until installed in host app.
  }

  try {
    const { installLlamaBridge } = await import('@cognilearn/expo-llama-native');
    await installLlamaBridge({ preferMock: config.llmMode === 'mock' });
  } catch {
    // Native module optional — ReactNativeLlamaProvider falls back to mock.
  }
}

export interface CogniLearnProviderProps extends PropsWithChildren {
  readonly config?: CogniLearnConfig;
}

export function CogniLearnProvider({ children, config = {} }: CogniLearnProviderProps) {
  const [phase, setPhase] = useState<BootstrapPhase>('idle');
  const [contextValue, setContextValue] = useState<CogniLearnContextValue | null>(null);

  const resolvedConfig = useMemo(
    (): ResolvedCogniLearnConfig => ({
      locale: config.locale ?? 'pt-PT',
      dbName: config.dbName ?? 'cognilearn.db',
      learnerId: config.learnerId ?? DEFAULT_LEARNER_ID,
      llmMode: config.llmMode ?? 'mock',
      useSqlCipher: config.useSqlCipher ?? false,
      ...(config.useBundledEnglishPack !== undefined
        ? { useBundledEnglishPack: config.useBundledEnglishPack }
        : isReactNativeRuntime()
          ? { useBundledEnglishPack: true }
          : {}),
      ...(config.displayName !== undefined ? { displayName: config.displayName } : {}),
      ...(config.modelPath !== undefined ? { modelPath: config.modelPath } : {}),
      ...(config.contextSize !== undefined ? { contextSize: config.contextSize } : {}),
      ...(config.nGpuLayers !== undefined ? { nGpuLayers: config.nGpuLayers } : {}),
      ...(config.englishPackPath !== undefined ? { englishPackPath: config.englishPackPath } : {}),
    }),
    [config],
  );

  useEffect(() => {
    let cancelled = false;

    (async () => {
      setPhase('bootstrapping');
      try {
        await initializeNativeModules(config);

        const { db, services } = await bootstrapCogniLearn(
          () =>
            openCogniLearnDatabase({
              dbName: resolvedConfig.dbName,
              ...(resolvedConfig.useSqlCipher ? { useDeviceKey: true } : {}),
            }),
          resolvedConfig,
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
        const fallbackServices = await createCogniLearnServices();
        setContextValue({
          config: resolvedConfig,
          services: fallbackServices,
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
  }, [config, resolvedConfig]);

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
