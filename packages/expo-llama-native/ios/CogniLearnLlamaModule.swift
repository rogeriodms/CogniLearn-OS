import ExpoModulesCore

/**
 * iOS stub — replace with llama.cpp Metal/CPU bindings via JSI.
 */
public class CogniLearnLlamaModule: Module {
  public func definition() -> ModuleDefinition {
    Name("CogniLearnLlama")

    AsyncFunction("isAvailable") { () -> Bool in
      return false
    }

    AsyncFunction("loadModel") { (_: [String: Any]) in
      throw GenericException("llama.cpp native bindings not yet linked")
    }

    AsyncFunction("complete") { (_: [String: Any]) -> [String: Any] in
      throw GenericException("llama.cpp native bindings not yet linked")
    }

    AsyncFunction("unloadModel") { () in
      // no-op
    }
  }
}
