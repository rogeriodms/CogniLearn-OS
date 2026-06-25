import type { GeneratedExercise, ExerciseGenerationRequest } from '../../domain/types.js';

export interface ExerciseGenerator {
  generate(request: ExerciseGenerationRequest): GeneratedExercise;
  generateBatch(requests: ExerciseGenerationRequest[]): GeneratedExercise[];
}
