import { createAttemptId } from '@cognilearn/shared';
import type { ExerciseGenerator } from '../application/ports/exercise-generator.port.js';
import type { ExerciseGenerationRequest, GeneratedExercise } from '../domain/types.js';

const TEMPLATES: Record<string, { prompt: string; answer: string; options: string[] }> = {
  warmup: {
    prompt: 'Quick recall: define {concept}',
    answer: 'correct definition',
    options: ['correct definition', 'incorrect A', 'incorrect B'],
  },
  lesson: {
    prompt: 'Study concept {concept}',
    answer: 'understood',
    options: ['understood'],
  },
  practice: {
    prompt: 'Apply {concept} in context',
    answer: 'applied correctly',
    options: ['applied correctly', 'partially applied', 'not applied'],
  },
  evaluation: {
    prompt: 'Evaluate mastery of {concept}',
    answer: 'mastered',
    options: ['mastered', 'needs review', 'unknown'],
  },
  reflection: {
    prompt: 'Reflect on learning {concept}',
    answer: 'reflected',
    options: ['reflected'],
  },
};

export class TemplateExerciseGenerator implements ExerciseGenerator {
  generate(request: ExerciseGenerationRequest): GeneratedExercise {
    const template = TEMPLATES[request.phase] ?? TEMPLATES.practice!;
    const conceptLabel = request.conceptId;

    return {
      exerciseId: createAttemptId(crypto.randomUUID()),
      conceptId: request.conceptId,
      phase: request.phase,
      prompt: template.prompt.replace('{concept}', conceptLabel),
      options: template.options,
      correctAnswer: template.answer,
      difficulty: request.difficulty,
      templateId: `template_${request.phase}_v1`,
    };
  }

  generateBatch(requests: ExerciseGenerationRequest[]): GeneratedExercise[] {
    return requests.map((request) => this.generate(request));
  }
}
