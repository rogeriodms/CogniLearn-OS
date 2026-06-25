import { useCallback, useEffect, useState } from 'react';

import type { AnalyticsSummary, LearnerKpis } from '@cognilearn/analytics';

import { useCogniLearnContext } from '../context.js';

export interface UseAnalyticsResult {
  readonly summary: AnalyticsSummary | null;
  readonly kpis: LearnerKpis | null;
  readonly isLoading: boolean;
  readonly error: Error | null;
  readonly refresh: () => Promise<void>;
  readonly trackEvent: (eventType: string, payload?: Record<string, unknown>) => Promise<void>;
}

export function useAnalytics(): UseAnalyticsResult {
  const { services, config, isReady } = useCogniLearnContext();
  const [kpis, setKpis] = useState<LearnerKpis | null>(null);
  const [summary, setSummary] = useState<AnalyticsSummary | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<Error | null>(null);

  const refresh = useCallback(async () => {
    if (!isReady) {
      return;
    }

    setIsLoading(true);
    try {
      const [nextKpis, nextSummary] = await Promise.all([
        services.analytics.getKpis(config.learnerId),
        services.analytics.getSummary(config.learnerId),
      ]);
      setKpis(nextKpis);
      setSummary(nextSummary);
      setError(null);
    } catch (cause) {
      setError(cause instanceof Error ? cause : new Error('Failed to load analytics'));
    } finally {
      setIsLoading(false);
    }
  }, [config.learnerId, isReady, services.analytics]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const trackEvent = useCallback(
    async (eventType: string, payload: Record<string, unknown> = {}) => {
      await services.analytics.trackEvent(eventType, payload, config.learnerId);
      await refresh();
    },
    [config.learnerId, refresh, services.analytics],
  );

  return { summary, kpis, isLoading, error, refresh, trackEvent };
}
