export type {
  CogniLearnLlamaNativeModule,
  NativeLlamaCompleteOptions,
  NativeLlamaCompleteResult,
  NativeLlamaLoadOptions,
} from './CogniLearnLlama.types.js';

import {
  createLlamaBridge,
  MockNativeLlamaBridge,
} from './llama-bridge.js';

export {
  createLlamaBridge,
  ExpoLlamaNativeBridge,
  MockNativeLlamaBridge,
} from './llama-bridge.js';
export type { NativeLlamaBridge } from './llama-bridge.js';

export { getCogniLearnLlamaNativeModule } from './native-module.js';

declare global {
  // eslint-disable-next-line no-var
  var __COGNILEARN_LLAMA_BRIDGE__: import('./llama-bridge.js').NativeLlamaBridge | undefined;
}

/**
 * Registers the llama bridge on globalThis for @cognilearn/sdk-react-native.
 * Call once at app startup (e.g. in root _layout).
 */
export async function installLlamaBridge(
  options: { preferMock?: boolean; forceMock?: boolean } = {},
): Promise<boolean> {
  if (options.forceMock || options.preferMock) {
    const { MockNativeLlamaBridge } = await import('./llama-bridge.js');
    globalThis.__COGNILEARN_LLAMA_BRIDGE__ = new MockNativeLlamaBridge();
    return true;
  }

  const bridge = await createLlamaBridge(options);
  if (bridge) {
    globalThis.__COGNILEARN_LLAMA_BRIDGE__ = bridge;
    return true;
  }

  const { MockNativeLlamaBridge } = await import('./llama-bridge.js');
  globalThis.__COGNILEARN_LLAMA_BRIDGE__ = new MockNativeLlamaBridge();
  return true;
}
