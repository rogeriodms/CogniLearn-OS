import { createContext, useContext } from 'react';

import type { CogniLearnContextValue } from './context-types.js';

export const CogniLearnContext = createContext<CogniLearnContextValue | null>(null);

export function useCogniLearnContext(): CogniLearnContextValue {
  const ctx = useContext(CogniLearnContext);
  if (!ctx) {
    throw new Error('useCogniLearn hooks must be used within CogniLearnProvider');
  }
  return ctx;
}
