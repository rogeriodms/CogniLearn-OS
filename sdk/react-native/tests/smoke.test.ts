import { describe, expect, it } from 'vitest';

describe('@cognilearn/sdk-react-native smoke', () => {
  it('exports bootstrap and core hooks', async () => {
    const bootstrap = await import('../src/bootstrap.js');
    const twinHook = await import('../src/hooks/useDigitalTwin.js');
    const sessionHook = await import('../src/hooks/useStartSession.js');
    const analyticsHook = await import('../src/hooks/useAnalytics.js');
    const connection = await import('../src/sqlite/connection.js');

    expect(bootstrap.createCogniLearnServices).toBeDefined();
    expect(bootstrap.bootstrapCogniLearn).toBeDefined();
    expect(twinHook.useDigitalTwin).toBeDefined();
    expect(sessionHook.useStartSession).toBeDefined();
    expect(analyticsHook.useAnalytics).toBeDefined();
    expect(connection.openCogniLearnDatabase).toBeDefined();
  });

  it('bootstraps in-process services', async () => {
    const { createCogniLearnServices } = await import('../src/bootstrap.js');
    const services = await createCogniLearnServices();
    expect(services.eventBus).toBeDefined();
    expect(services.memory).toBeDefined();
    expect(services.twin).toBeDefined();
    expect(services.planner).toBeDefined();
    expect(services.sessions).toBeDefined();
    expect(services.analytics).toBeDefined();
    expect(services.rag).toBeDefined();
    expect(services.llm).toBeDefined();
    expect(services.agentRouter).toBeDefined();
  });

  it('loads bundled english pack when requested', async () => {
    const { createCogniLearnServices } = await import('../src/bootstrap.js');
    const services = await createCogniLearnServices({ useBundledEnglishPack: true });

    expect(services.knowledgePack?.manifest.id).toBe('english');
    expect(services.knowledgePack?.graph.concepts.size).toBe(120);
    expect(services.knowledgePack?.documents).toHaveLength(45);
    expect(services.lessonFacade).toBeDefined();
  });

  it('starts agent-backed lesson flow', async () => {
    const { createCogniLearnServices } = await import('../src/bootstrap.js');
    const { createLearnerId } = await import('@cognilearn/shared');
    const services = await createCogniLearnServices({ useBundledEnglishPack: true });
    const learnerId = createLearnerId('00000000-0000-4000-8000-000000000099');

    const flow = await services.lessonFacade.startLesson({ learnerId });
    expect(flow.session.lessonTitle).toBeTruthy();
    expect(flow.teacherMessage.length).toBeGreaterThan(0);
    expect(flow.motivationMessage.length).toBeGreaterThan(0);
  });

  it('opens sqlite connection with mock driver', async () => {
    const { openCogniLearnDatabase } = await import('../src/sqlite/connection.js');
    const conn = await openCogniLearnDatabase(':memory:');
    expect(conn.db).toBeDefined();
    await conn.exec('SELECT 1');
  });
});
