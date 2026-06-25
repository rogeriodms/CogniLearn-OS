import { describe, expect, it } from 'vitest';
import { createEnvelope, DOMAIN_EVENT_SCHEMA_VERSION } from '../src/index.js';

describe('smoke', () => {
  it('exports shared kernel', () => {
    const envelope = createEnvelope({
      eventType: 'SmokeTest',
      aggregateId: 'agg-1',
      aggregateType: 'AnalyticsStream',
      payload: { ok: true },
      schemaVersion: DOMAIN_EVENT_SCHEMA_VERSION,
    });

    expect(envelope.eventType).toBe('SmokeTest');
  });
});
