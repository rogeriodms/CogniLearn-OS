import { AnalyticsAgent } from '@cognilearn/analytics-agent';
import { ExaminerAgent } from '@cognilearn/examiner';
import { MemoryAgent } from '@cognilearn/memory-agent';
import { MotivationAgent } from '@cognilearn/motivation';
import { PlannerAgent, type PlannerInput } from '@cognilearn/planner-agent';
import { ReflectionAgent } from '@cognilearn/reflection';
import { TeacherAgent } from '@cognilearn/teacher';

import type { AgentRequest, AgentResponse } from '../domain/types.js';
import type { ILLMProvider } from '../ports/illm-provider.js';

export interface AgentRouterDeps {
  llm: ILLMProvider;
}

export class AgentRouter {
  private readonly teacher = new TeacherAgent();
  private readonly planner = new PlannerAgent();
  private readonly examiner = new ExaminerAgent();
  private readonly reflection = new ReflectionAgent();
  private readonly memory = new MemoryAgent();
  private readonly motivation = new MotivationAgent();
  private readonly analytics = new AnalyticsAgent();

  constructor(private readonly deps: AgentRouterDeps) {}

  async invoke(request: AgentRequest): Promise<AgentResponse> {
    const start = Date.now();
    const llm = this.deps.llm;
    const specific = request.context.agentSpecific ?? {};

    switch (request.agent) {
      case 'teacher': {
        const output = await this.teacher.execute(
          {
            learnerId: request.learnerId,
            sessionId: request.sessionId ?? 'session',
            conceptIds: (specific.conceptIds as string[]) ?? [],
            userQuestion: request.userMessage ?? '',
            phase: (specific.phase as 'lesson' | 'practice' | 'evaluation') ?? 'lesson',
            language: request.context.digitalTwin.language ?? 'en',
            topic: (specific.topic as string) ?? 'general',
            masteryLevel: request.context.digitalTwin.masteryLevel ?? 0.3,
            currentGoal: request.context.digitalTwin.currentGoal ?? '',
            learningStyle: request.context.digitalTwin.learningStyle ?? 'interactive',
            ragContext: request.context.ragChunks?.map((c) => c.content).join('\n') ?? '',
            memories: request.context.memories?.map((m) => m.content).join('\n') ?? '',
          },
          llm,
        );
        return {
          agent: 'teacher',
          text: output.text,
          tokensUsed: output.tokensUsed,
          durationMs: Date.now() - start,
          valid: true,
        };
      }
      case 'planner': {
        const output = await this.planner.execute(
          {
            sessionId: request.sessionId ?? 'session',
            learnerId: request.learnerId,
            timeBudgetMin: (specific.timeBudgetMin as number) ?? 30,
            sessionType: (specific.sessionType as string) ?? 'standard',
            basePlan: (specific.basePlan as PlannerInput['basePlan'] | undefined) ?? { phases: [] },
            reviewQueue: (specific.reviewQueue as unknown[]) ?? [],
            masteryMap: (specific.masteryMap as Record<string, number>) ?? {},
            currentGoal: request.context.digitalTwin.currentGoal ?? '',
            twinSummary: request.context.digitalTwin.summary,
          },
          llm,
        );
        return {
          agent: 'planner',
          text: output.rawText,
          structured: output.plan,
          tokensUsed: output.tokensUsed,
          durationMs: Date.now() - start,
          valid: output.valid,
        };
      }
      case 'examiner': {
        const output = await this.examiner.execute(
          {
            ...(specific as Record<string, unknown>),
            mode: (specific.mode as 'generate' | 'evaluate') ?? 'generate',
          } as Parameters<ExaminerAgent['execute']>[0],
          llm,
        );
        return {
          agent: 'examiner',
          text: output.rawText,
          structured: output.result,
          tokensUsed: output.tokensUsed,
          durationMs: Date.now() - start,
          valid: output.valid,
        };
      }
      case 'reflection': {
        const output = await this.reflection.execute(
          {
            sessionId: request.sessionId ?? 'session',
            learnerId: request.learnerId,
            transcript: specific.transcript ?? { phases: [], teacherInteractions: 0, hintsUsed: 0, aborts: 0 },
            exerciseResults: (specific.exerciseResults as unknown[]) ?? [],
            sessionScore: specific.sessionScore ?? { overall: 0.7 },
            plan: specific.plan ?? { phases: [] },
            language: request.context.digitalTwin.language ?? 'en',
            twinSummary: request.context.digitalTwin.summary,
          } as Parameters<ReflectionAgent['execute']>[0],
          llm,
        );
        return {
          agent: 'reflection',
          text: output.rawText,
          structured: output.report,
          tokensUsed: output.tokensUsed,
          durationMs: Date.now() - start,
          valid: output.valid,
        };
      }
      case 'memory': {
        const output = await this.memory.execute(
          {
            learnerId: request.learnerId,
            sessionId: request.sessionId ?? 'session',
            reflectionReport: specific.reflectionReport ?? {},
            transcript: specific.transcript ?? { phases: [], teacherInteractions: 0, hintsUsed: 0, aborts: 0 },
            exerciseResults: (specific.exerciseResults as unknown[]) ?? [],
            existingMemoriesSummary: (specific.existingMemoriesSummary as string) ?? '',
            twinSummary: request.context.digitalTwin.summary,
          } as Parameters<MemoryAgent['execute']>[0],
          llm,
        );
        return {
          agent: 'memory',
          text: output.rawText,
          structured: output.extractions,
          tokensUsed: output.tokensUsed,
          durationMs: Date.now() - start,
          valid: output.valid,
        };
      }
      case 'motivation': {
        const output = await this.motivation.execute(
          {
            learnerId: request.learnerId,
            trigger: (specific.trigger as 'session_start') ?? 'session_start',
            context: (specific.motivationContext as Record<string, unknown>) ?? {},
            language: request.context.digitalTwin.language ?? 'en',
            twinSummary: request.context.digitalTwin.summary,
          } as Parameters<MotivationAgent['execute']>[0],
          llm,
        );
        return {
          agent: 'motivation',
          text: output.text,
          structured: output,
          tokensUsed: output.tokensUsed,
          durationMs: Date.now() - start,
          valid: output.wordCount <= 100,
        };
      }
      case 'analytics': {
        const output = await this.analytics.execute(
          {
            learnerId: request.learnerId,
            timeRange: specific.timeRange ?? { from: new Date(), to: new Date() },
            aggregates: specific.aggregates ?? {
              sessionCount: 0,
              avgSessionScore: 0,
              totalStudyMinutes: 0,
              masteryDelta: {},
              accuracyByPhase: {},
              retentionRate: 0,
              streakDays: 0,
              topWeakConcepts: [],
              topStrongConcepts: [],
              abortRate: 0,
            },
            twinSummary: request.context.digitalTwin.summary,
            language: request.context.digitalTwin.language ?? 'en',
          } as Parameters<AnalyticsAgent['execute']>[0],
          llm,
        );
        return {
          agent: 'analytics',
          text: output.rawText,
          structured: output.insights,
          tokensUsed: output.tokensUsed,
          durationMs: Date.now() - start,
          valid: output.valid,
        };
      }
      default: {
        const _exhaustive: never = request.agent;
        throw new Error(`Unknown agent: ${String(_exhaustive)}`);
      }
    }
  }
}
