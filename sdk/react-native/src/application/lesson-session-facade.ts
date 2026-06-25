import type { AgentResponse } from '@cognilearn/ai-runtime';
import type { RankedChunk } from '@cognilearn/rag-engine';
import type { ActivityPlan, PlanRequest } from '@cognilearn/planner';
import type { LearnerId, SessionId } from '@cognilearn/shared';
import type { SdkLearningSession, SessionPhase } from '@cognilearn/learning-engine';

import type { CogniLearnServices } from '../bootstrap.js';
import { packToPlannerCurriculum } from './curriculum-adapter.js';

type LessonFacadeDeps = Omit<CogniLearnServices, 'lessonFacade'>;

export interface LessonFlowState {
  readonly session: SdkLearningSession;
  readonly plan: ActivityPlan;
  readonly motivationMessage: string;
  readonly teacherMessage: string;
  readonly reflectionMessage: string;
  readonly currentConceptIds: readonly string[];
}

export interface StartLessonInput {
  readonly learnerId: LearnerId;
  readonly timeBudgetMin?: number;
}

const PHASE_MAP: Record<SessionPhase, 'lesson' | 'practice' | 'evaluation'> = {
  idle: 'lesson',
  intro: 'lesson',
  exercise: 'practice',
  summary: 'evaluation',
  completed: 'evaluation',
};

export class LessonSessionFacade {
  private state: LessonFlowState | null = null;

  constructor(private readonly services: LessonFacadeDeps) {}

  getState(): LessonFlowState | null {
    return this.state;
  }

  async startLesson(input: StartLessonInput): Promise<LessonFlowState> {
    const pack = this.services.knowledgePack;
    if (!pack) {
      throw new Error('English knowledge pack is not loaded');
    }

    const curriculum = packToPlannerCurriculum(pack);
    const roots = pack.graph.getRoots().map((node) => node.id);
    const allConceptIds = [...pack.graph.concepts.keys()];
    const primaryConcept =
      roots.find((id) => id.includes('greet-hello')) ?? roots[0] ?? allConceptIds[0]!;

    const session = await this.services.sessions.startSession({
      learnerId: input.learnerId,
      lessonId: primaryConcept,
      lessonTitle: pack.graph.getConcept(primaryConcept)?.label ?? 'English Lesson',
      totalSteps: 4,
    });

    const planRequest: PlanRequest = {
      learnerId: input.learnerId,
      sessionId: session.sessionId,
      packId: curriculum.packId,
      goalIds: [],
      timeBudgetMin: input.timeBudgetMin ?? 30,
      masterySnapshot: new Map(),
      reviewQueue: [],
      errorConceptIds: [],
      blockedConceptIds: [],
      sessionType: 'standard',
      objectiveSelection: {
        sessionId: session.sessionId,
        primaryGoalId: 'default',
        activeGoalIds: ['default'],
        priorityConceptIds: roots.length > 0 ? roots : [primaryConcept],
        ancestorWeight: 0.3,
        rationale: 'MVP default objectives from English pack',
        scores: [],
      },
      curriculum,
    };

    const { plan } = await this.services.planner.createPlan(planRequest);
    const lessonPhase = plan.phases.find((phase) => phase.type === 'lesson');
    const conceptIdsForLesson = lessonPhase?.conceptIds.length
      ? lessonPhase.conceptIds
      : [primaryConcept];

    const twin = await this.services.twin.getTwin(input.learnerId);
    const twinContext = {
      learnerId: input.learnerId,
      summary: twin?.summary ?? 'New learner starting English A1.',
      masteryLevel: twin?.vectors.mastery.global ?? 0.1,
      currentGoal: 'Learn English greetings and present simple',
      language: 'en',
      learningStyle: twin?.vectors.learning.paceTrend ?? 'interactive',
    };

    const ragResult = await this.services.rag.retrieve({
      query: conceptIdsForLesson.map((id) => pack.graph.getConcept(id)?.label ?? id).join(' '),
      packId: pack.manifest.id,
      topK: 4,
    });

    const motivation = await this.invokeAgent(session.sessionId, input.learnerId, 'motivation', {
      trigger: 'session_start',
      motivationContext: { streakDays: twin?.vectors.motivation.streak.current ?? 0 },
    }, twinContext, []);

    const teacher = await this.invokeAgent(session.sessionId, input.learnerId, 'teacher', {
      conceptIds: conceptIdsForLesson,
      phase: 'lesson',
      topic: pack.graph.getConcept(conceptIdsForLesson[0]!)?.domain ?? 'english',
    }, twinContext, ragResult.chunks);

    this.state = {
      session,
      plan,
      motivationMessage: motivation.text,
      teacherMessage: teacher.text,
      reflectionMessage: '',
      currentConceptIds: conceptIdsForLesson,
    };

    await this.services.analytics.trackEvent(
      'lesson_started',
      { sessionId: session.sessionId, conceptIds: conceptIdsForLesson.join(',') },
      input.learnerId,
    );

    return this.state;
  }

  async advancePhase(): Promise<LessonFlowState | null> {
    if (!this.state) return null;

    const advanced = await this.services.sessions.advancePhase();
    if (!advanced) return null;

    const twin = await this.services.twin.getTwin(advanced.learnerId);
    const twinContext = {
      learnerId: advanced.learnerId,
      summary: twin?.summary ?? '',
      masteryLevel: twin?.vectors.mastery.global ?? 0.1,
      currentGoal: 'Continue English practice',
      language: 'en',
      learningStyle: twin?.vectors.learning.paceTrend ?? 'interactive',
    };

    let teacherMessage = this.state.teacherMessage;
    let reflectionMessage = this.state.reflectionMessage;

    if (advanced.phase === 'exercise') {
      const examiner = await this.invokeAgent(advanced.sessionId, advanced.learnerId, 'examiner', {
        mode: 'generate',
        conceptIds: this.state.currentConceptIds,
        difficulty: 0.4,
        count: 1,
      }, twinContext, []);
      teacherMessage = examiner.text || 'Complete the practice exercise for this concept.';
    }

    if (advanced.phase === 'summary') {
      const reflection = await this.invokeAgent(advanced.sessionId, advanced.learnerId, 'reflection', {
        transcript: { phases: ['intro', 'exercise'], teacherInteractions: 2, hintsUsed: 0, aborts: 0 },
        exerciseResults: [],
        sessionScore: { overall: 0.75 },
        plan: this.state.plan,
      }, twinContext, []);
      reflectionMessage = reflection.text;
      teacherMessage = reflection.text;
    }

    if (advanced.phase === 'completed') {
      await this.services.sessions.endSession();
    }

    this.state = {
      ...this.state,
      session: advanced,
      teacherMessage,
      reflectionMessage,
    };

    return this.state;
  }

  private async invokeAgent(
    sessionId: SessionId,
    learnerId: LearnerId,
    agent: 'teacher' | 'motivation' | 'examiner' | 'reflection',
    agentSpecific: Record<string, unknown>,
    digitalTwin: {
      summary: string;
      masteryLevel: number;
      currentGoal: string;
      language: string;
      learningStyle: string;
    },
    ragChunks: RankedChunk[],
  ): Promise<AgentResponse> {
    const userQuestion = agentSpecific.userQuestion as string | undefined;

    return this.services.agentRouter.invoke({
      agent,
      learnerId,
      sessionId,
      ...(userQuestion !== undefined ? { userMessage: userQuestion } : {}),
      context: {
        digitalTwin: {
          learnerId,
          summary: digitalTwin.summary,
          masteryLevel: digitalTwin.masteryLevel,
          currentGoal: digitalTwin.currentGoal,
          language: digitalTwin.language,
          learningStyle: digitalTwin.learningStyle,
        },
        ragChunks: ragChunks.map((ranked, index) => ({
          chunkId: ranked.chunk.chunkId ?? `chunk-${index}`,
          content: ranked.chunk.content,
          score: ranked.score,
        })),
        memories: [],
        agentSpecific,
      },
    });
  }
}

export function mapOrchestratorPhaseToAgentPhase(
  phase: SessionPhase,
): 'lesson' | 'practice' | 'evaluation' {
  return PHASE_MAP[phase];
}
