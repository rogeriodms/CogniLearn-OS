import { useCallback, useState } from 'react';

import type { SdkLearningSession } from '@cognilearn/learning-engine';

import type { LessonFlowState } from '../application/lesson-session-facade.js';
import { useCogniLearnContext } from '../context.js';

export interface UseLessonFlowResult {
  readonly session: SdkLearningSession | null;
  readonly plan: LessonFlowState['plan'] | null;
  readonly motivationMessage: string;
  readonly teacherMessage: string;
  readonly reflectionMessage: string;
  readonly isLoading: boolean;
  readonly error: Error | null;
  readonly startLesson: () => Promise<LessonFlowState>;
  readonly advancePhase: () => Promise<LessonFlowState | null>;
}

export function useLessonFlow(): UseLessonFlowResult {
  const { services, config, isReady } = useCogniLearnContext();
  const [flow, setFlow] = useState<LessonFlowState | null>(() => services.lessonFacade.getState());
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<Error | null>(null);

  const startLesson = useCallback(async (): Promise<LessonFlowState> => {
    if (!isReady) {
      throw new Error('CogniLearn is not ready');
    }

    setIsLoading(true);
    try {
      const state = await services.lessonFacade.startLesson({ learnerId: config.learnerId });
      setFlow(state);
      setError(null);
      return state;
    } catch (cause) {
      const nextError = cause instanceof Error ? cause : new Error('Failed to start lesson');
      setError(nextError);
      throw nextError;
    } finally {
      setIsLoading(false);
    }
  }, [config.learnerId, isReady, services.lessonFacade]);

  const advancePhase = useCallback(async (): Promise<LessonFlowState | null> => {
    setIsLoading(true);
    try {
      const state = await services.lessonFacade.advancePhase();
      setFlow(state);
      setError(null);
      return state;
    } catch (cause) {
      const nextError = cause instanceof Error ? cause : new Error('Failed to advance lesson');
      setError(nextError);
      throw nextError;
    } finally {
      setIsLoading(false);
    }
  }, [services.lessonFacade]);

  return {
    session: flow?.session ?? null,
    plan: flow?.plan ?? null,
    motivationMessage: flow?.motivationMessage ?? '',
    teacherMessage: flow?.teacherMessage ?? '',
    reflectionMessage: flow?.reflectionMessage ?? '',
    isLoading,
    error,
    startLesson,
    advancePhase,
  };
}
