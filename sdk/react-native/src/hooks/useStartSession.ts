import { useCallback, useState } from 'react';

import type { SdkLearningSession } from '@cognilearn/learning-engine';

import { useCogniLearnContext } from '../context.js';

export interface UseStartSessionResult {
  readonly session: SdkLearningSession | null;
  readonly isLoading: boolean;
  readonly error: Error | null;
  readonly startSession: () => Promise<SdkLearningSession>;
}

/** @deprecated Prefer `useLessonFlow` for agent-backed lesson sessions. */
export function useStartSession(): UseStartSessionResult {
  const { services, config, isReady } = useCogniLearnContext();
  const [session, setSession] = useState<SdkLearningSession | null>(
    () => services.lessonFacade.getState()?.session ?? services.sessions.getActiveSession(),
  );
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<Error | null>(null);

  const startSession = useCallback(async (): Promise<SdkLearningSession> => {
    if (!isReady) {
      throw new Error('CogniLearn is not ready');
    }

    setIsLoading(true);
    try {
      const flow = await services.lessonFacade.startLesson({ learnerId: config.learnerId });
      setSession(flow.session);
      setError(null);
      return flow.session;
    } catch (cause) {
      const nextError =
        cause instanceof Error ? cause : new Error('Failed to start learning session');
      setError(nextError);
      throw nextError;
    } finally {
      setIsLoading(false);
    }
  }, [config.learnerId, isReady, services.lessonFacade]);

  return { session, isLoading, error, startSession };
}
