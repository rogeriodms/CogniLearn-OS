import type { AgentRouter } from '@cognilearn/ai-runtime';
import type { LocalAnalyticsService } from '@cognilearn/analytics';
import type { LoadedKnowledgePack } from '@cognilearn/content-engine';
import type { DigitalTwinService } from '@cognilearn/digital-twin';
import type { LearningSessionOrchestrator } from '@cognilearn/learning-engine';
import type { LessonPlannerService } from '@cognilearn/planner';
import type { RagEngineService } from '@cognilearn/rag-engine';
import type { InProcessEventBus } from '@cognilearn/shared';
import type { ILLMProvider } from '@cognilearn/ai-runtime';
export interface desktopServices {
    eventBus: InProcessEventBus;
    twin: DigitalTwinService;
    planner: LessonPlannerService;
    sessions: LearningSessionOrchestrator;
    analytics: LocalAnalyticsService;
    rag: RagEngineService;
    llm: ILLMProvider;
    agentRouter: AgentRouter;
    knowledgePack: LoadedKnowledgePack;
}
//# sourceMappingURL=desktop-services-types.d.ts.map