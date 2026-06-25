package expo.modules.cognilearnllama

import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

/**
 * Android stub — replace loadModel/complete with llama.cpp JNI bindings.
 * See: https://github.com/ggerganov/llama.cpp
 */
class CogniLearnLlamaModule : Module() {
  override fun definition() = ModuleDefinition {
    Name("CogniLearnLlama")

    AsyncFunction("isAvailable") {
      false
    }

    AsyncFunction("loadModel") { _: Map<String, Any?> ->
      throw UnsupportedOperationException("llama.cpp native bindings not yet linked")
    }

    AsyncFunction("complete") { _: Map<String, Any?> ->
      throw UnsupportedOperationException("llama.cpp native bindings not yet linked")
    }

    AsyncFunction("unloadModel") {
      Unit
    }
  }
}
