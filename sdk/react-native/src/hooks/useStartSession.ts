import { useCallback, useState } from 'react';

import type { SdkLearningSession } from '@cognilearn/learning-engine';

import { useCogniLearnContext } from '../context.js';

export interface UseStartSessionResult {
  readonly session: SdkLearningSession | null;
  readonly isLoading: boolean;
  readonly error: Error | null;
  readonly startSession: () => Promise<SdkLearningSession>;
}

export function useStartSession(): UseStartSessionResult {
  const { services, config, isReady } = useCogniLearnContext();
  const [session, setSession] = useState<SdkLearningSession | null>(
    () => services.sessions.getActiveSession(),
  );
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<Error | null>(null);

  const startSession = useCallback(async (): Promise<SdkLearningSession> => {
    if (!isReady) {
      throw new Error('CogniLearn is not ready');
    }

    setIsLoading(true);
    try {
      const started = await services.sessions.startSession({
        learnerId: config.learnerId,
        lessonId: 'lesson-3',
        lessonTitle: 'Past Simple',
      });
      setSession(started);
      setError(null);
      return started;
    } catch (cause) {
      const nextError =
        cause instanceof Error ? cause : new Error('Failed to start learning session');
      setError(nextError);
      throw nextError;
    } finally {
      setIsLoading(false);
    }
  }, [config.learnerId, isReady, services.sessions]);

  return { session, isLoading, error, startSession };
}
