import { useCallback, useEffect, useState } from 'react';

import { useCogniLearnContext } from '../context.js';
import { mapDigitalTwinToSnapshot, type DigitalTwinSnapshot } from '../types.js';

export interface UseDigitalTwinResult {
  readonly snapshot: DigitalTwinSnapshot | null;
  readonly isLoading: boolean;
  readonly error: Error | null;
  readonly refresh: () => Promise<void>;
}

export function useDigitalTwin(): UseDigitalTwinResult {
  const { services, config, isReady } = useCogniLearnContext();
  const [snapshot, setSnapshot] = useState<DigitalTwinSnapshot | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<Error | null>(null);

  const refresh = useCallback(async () => {
    if (!isReady) {
      return;
    }

    setIsLoading(true);
    try {
      const twin = await services.twin.getTwin(config.learnerId);
      setSnapshot(mapDigitalTwinToSnapshot(twin, config.displayName));
      setError(null);
    } catch (cause) {
      setError(cause instanceof Error ? cause : new Error('Failed to load digital twin'));
    } finally {
      setIsLoading(false);
    }
  }, [config.displayName, config.learnerId, isReady, services.twin]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  return { snapshot, isLoading, error, refresh };
}
