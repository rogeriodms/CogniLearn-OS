import { createPackId } from '@cognilearn/shared';
function toPlannerCurriculum(pack) {
    const concepts = new Map();
    const edges = [];
    const domains = new Map();
    for (const [id, node] of pack.graph.concepts) {
        const domainId = node.domain ?? 'general';
        if (!domains.has(domainId))
            domains.set(domainId, { id: domainId, title: domainId });
        concepts.set(id, {
            id,
            title: node.label,
            importance: 1,
            estimatedMinutes: 5,
            domainId,
            unlockThreshold: (node.prerequisites?.length ?? 0) > 0 ? 50 : 0,
        });
        for (const prereq of node.prerequisites ?? []) {
            edges.push({ fromConceptId: prereq, toConceptId: id });
        }
    }
    return {
        packId: createPackId(`${pack.manifest.id}@${pack.manifest.version}`),
        concepts,
        edges,
        domains,
    };
}
export class DesktopLessonFacade {
    services;
    state = null;
    constructor(services) {
        this.services = services;
    }
    getState() {
        return this.state;
    }
    async startLesson(learnerId) {
        const pack = this.services.knowledgePack;
        const roots = pack.graph.getRoots().map((n) => n.id);
        const primary = roots.find((id) => id.includes('greet-hello')) ?? roots[0];
        const curriculum = toPlannerCurriculum(pack);
        const session = await this.services.sessions.startSession({
            learnerId,
            lessonId: primary,
            lessonTitle: pack.graph.getConcept(primary)?.label ?? 'English Lesson',
            totalSteps: 4,
        });
        const { plan } = await this.services.planner.createPlan({
            learnerId,
            sessionId: session.sessionId,
            packId: curriculum.packId,
            goalIds: [],
            timeBudgetMin: 30,
            masterySnapshot: new Map(),
            reviewQueue: [],
            errorConceptIds: [],
            blockedConceptIds: [],
            sessionType: 'standard',
            objectiveSelection: {
                sessionId: session.sessionId,
                primaryGoalId: 'desktop',
                activeGoalIds: ['desktop'],
                priorityConceptIds: roots,
                ancestorWeight: 0.3,
                rationale: 'Desktop lesson',
                scores: [],
            },
            curriculum,
        });
        const lessonConcepts = plan.phases.find((p) => p.type === 'lesson')?.conceptIds ?? [primary];
        const twin = await this.services.twin.getTwin(learnerId);
        const rag = await this.services.rag.retrieve({
            query: lessonConcepts.map((id) => pack.graph.getConcept(id)?.label ?? id).join(' '),
            packId: pack.manifest.id,
            topK: 4,
        });
        const twinCtx = {
            learnerId,
            summary: twin.summary,
            masteryLevel: twin.vectors.mastery.global,
            currentGoal: 'Learn English',
            language: 'en',
            learningStyle: twin.vectors.learning.paceTrend,
        };
        const motivation = await this.services.agentRouter.invoke({
            agent: 'motivation',
            learnerId,
            sessionId: session.sessionId,
            context: {
                digitalTwin: twinCtx,
                memories: [],
                agentSpecific: { trigger: 'session_start', motivationContext: {} },
            },
        });
        const teacher = await this.services.agentRouter.invoke({
            agent: 'teacher',
            learnerId,
            sessionId: session.sessionId,
            context: {
                digitalTwin: twinCtx,
                ragChunks: rag.chunks.map((c, i) => ({
                    chunkId: c.chunk.chunkId ?? `c-${i}`,
                    content: c.chunk.content,
                    score: c.score,
                })),
                memories: [],
                agentSpecific: {
                    conceptIds: lessonConcepts,
                    phase: 'lesson',
                    topic: 'english',
                },
            },
        });
        this.state = {
            session,
            plan,
            motivationMessage: motivation.text,
            teacherMessage: teacher.text,
            reflectionMessage: '',
            phase: session.phase,
        };
        return this.state;
    }
    async advancePhase() {
        if (!this.state)
            return null;
        const advanced = await this.services.sessions.advancePhase();
        if (!advanced)
            return null;
        let teacherMessage = this.state.teacherMessage;
        let reflectionMessage = this.state.reflectionMessage;
        if (advanced.phase === 'exercise') {
            const examiner = await this.services.agentRouter.invoke({
                agent: 'examiner',
                learnerId: advanced.learnerId,
                sessionId: advanced.sessionId,
                context: {
                    digitalTwin: { learnerId: advanced.learnerId, summary: '' },
                    memories: [],
                    agentSpecific: {
                        mode: 'generate',
                        conceptIds: this.state.plan.targetConceptIds.slice(0, 1),
                        difficulty: 0.4,
                        count: 1,
                    },
                },
            });
            teacherMessage = examiner.text;
        }
        if (advanced.phase === 'summary') {
            const reflection = await this.services.agentRouter.invoke({
                agent: 'reflection',
                learnerId: advanced.learnerId,
                sessionId: advanced.sessionId,
                context: {
                    digitalTwin: { learnerId: advanced.learnerId, summary: '' },
                    memories: [],
                    agentSpecific: {
                        transcript: { phases: [], teacherInteractions: 1, hintsUsed: 0, aborts: 0 },
                        exerciseResults: [],
                        sessionScore: { overall: 0.8 },
                        plan: this.state.plan,
                    },
                },
            });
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
            phase: advanced.phase,
        };
        return this.state;
    }
}
//# sourceMappingURL=lesson-facade.js.map