export interface NativeLlamaLoadOptions {
  modelPath: string;
  contextSize?: number;
  nGpuLayers?: number;
}

export interface NativeLlamaCompleteOptions {
  systemPrompt: string;
  userMessage: string;
  maxTokens?: number;
  temperature?: number;
}

export interface NativeLlamaCompleteResult {
  text: string;
  tokensUsed: number;
  finishReason: 'stop' | 'length' | 'error';
}

export interface CogniLearnLlamaNativeModule {
  isAvailable(): Promise<boolean>;
  loadModel(options: NativeLlamaLoadOptions): Promise<void>;
  complete(options: NativeLlamaCompleteOptions): Promise<NativeLlamaCompleteResult>;
  unloadModel(): Promise<void>;
}
