import { describe, expect, it, afterEach, beforeEach } from 'vitest';
import {
  createConceptId,
  createLearnerId,
  createPackId,
  InProcessEventBus,
} from '@cognilearn/shared';
import {
  ConsolidationOrchestrator,
  MemoryEngineService,
} from '../src/application/services/memory-engine-service.js';
import {
  SqliteMemoryRepository,
  seedTestLearner,
} from '../src/infrastructure/repositories/sqlite-memory-repository.js';

describe('MemoryConsolidationService integration', () => {
  const learnerId = createLearnerId('00000000-0000-4000-8000-000000000003');
  const packId = createPackId('english@1.0.0');
  let repo: SqliteMemoryRepository;

  beforeEach(() => {
    repo = new SqliteMemoryRepository();
    seedTestLearner(repo.sqlite, learnerId, packId);
  });

  afterEach(() => {
    repo.close();
  });

  it('archives low-importance memories during consolidation', async () => {
    const at = new Date('2025-06-01T12:00:00.000Z');
    await repo.memory.save(
      {
        id: 'mem-low',
        learnerId,
        type: 'semantic',
        content: 'Low importance fact to archive during consolidation run.',
        importance: 0.05,
        source: 'test',
        decayRate: 0.01,
      },
      at,
    );

    const orchestrator = new ConsolidationOrchestrator(repo.memory);
    const result = await orchestrator.consolidate({
      learnerId,
      trigger: 'manual',
      scope: 'full',
    });

    expect(result.success).toBe(true);
    expect(result.metrics.archived).toBeGreaterThanOrEqual(1);

    const stored = await repo.memory.findById('mem-low');
    expect(stored?.status).toBe('archived');
  });

  it('deduplicates identical memories', async () => {
    const at = new Date('2025-06-01T12:00:00.000Z');
    const content = 'Duplicate semantic memory content for dedup validation.';

    await repo.memory.save(
      {
        id: 'mem-dup-1',
        learnerId,
        type: 'semantic',
        content,
        source: 'test',
        decayRate: 0.01,
      },
      at,
    );
    await repo.memory.save(
      {
        id: 'mem-dup-2',
        learnerId,
        type: 'semantic',
        content,
        source: 'test',
        decayRate: 0.01,
      },
      at,
    );

    const orchestrator = new ConsolidationOrchestrator(repo.memory);
    const result = await orchestrator.consolidate({
      learnerId,
      trigger: 'post_ingest',
      scope: 'light',
    });

    expect(result.metrics.merged).toBeGreaterThanOrEqual(1);
  });

  it('updates mastery and publishes MasteryUpdated via event bus', async () => {
    const bus = new InProcessEventBus();
    const events: string[] = [];
    bus.subscribe('MasteryUpdated', () => {
      events.push('MasteryUpdated');
    });

    const service = new MemoryEngineService({
      memoryRepo: repo.memory,
      masteryRepo: repo.mastery,
      reviewRepo: repo.review,
      eventBus: bus,
    });

    const conceptId = createConceptId('english', 'greetings');
    await service.updateMastery({
      learnerId,
      conceptId,
      packId,
      topicName: 'Greetings',
      score: 0.9,
      correct: true,
      at: new Date(),
    });

    expect(events).toContain('MasteryUpdated');

    const saved = await repo.mastery.findByLearnerAndConcept(learnerId, conceptId);
    expect(saved?.level).toBeGreaterThan(0);
  });
});
