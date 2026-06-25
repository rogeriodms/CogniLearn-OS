import { type LearnerId } from '@cognilearn/shared';
import type { ActivityPlan } from '@cognilearn/planner';
import type { SdkLearningSession } from '@cognilearn/learning-engine';
import type { desktopServices } from './desktop-services-types.js';
export interface DesktopLessonState {
    session: SdkLearningSession;
    plan: ActivityPlan;
    motivationMessage: string;
    teacherMessage: string;
    reflectionMessage: string;
    phase: SdkLearningSession['phase'];
}
export declare class DesktopLessonFacade {
    private readonly services;
    private state;
    constructor(services: desktopServices);
    getState(): DesktopLessonState | null;
    startLesson(learnerId: LearnerId): Promise<DesktopLessonState>;
    advancePhase(): Promise<DesktopLessonState | null>;
}
//# sourceMappingURL=lesson-facade.d.ts.map