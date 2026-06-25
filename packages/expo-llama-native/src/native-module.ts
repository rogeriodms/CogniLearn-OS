import { requireOptionalNativeModule } from 'expo-modules-core';

import type { CogniLearnLlamaNativeModule } from './CogniLearnLlama.types.js';

export function getCogniLearnLlamaNativeModule(): CogniLearnLlamaNativeModule | null {
  try {
    return requireOptionalNativeModule<CogniLearnLlamaNativeModule>('CogniLearnLlama');
  } catch {
    return null;
  }
}
