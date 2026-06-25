import { type LearnerId } from '@cognilearn/shared';
import { DesktopLessonFacade } from './lesson-facade.js';
export interface DesktopServices {
    readonly lessonFacade: DesktopLessonFacade;
    readonly packTitle: string;
    readonly llmModelId: string;
}
export declare function createDesktopServices(): Promise<DesktopServices>;
export declare function getDefaultLearnerId(): LearnerId;
//# sourceMappingURL=desktop-services.d.ts.map