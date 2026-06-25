import { describe, expect, it } from 'vitest';
import { MEMORY_ENGINE_VERSION, TABLE_COUNT, TABLE_NAMES } from '../src/index.js';

describe('@cognilearn/memory-engine smoke', () => {
  it('exports version', () => {
    expect(MEMORY_ENGINE_VERSION).toBe('0.1.0');
  });

  it('defines all 24 tables', () => {
    expect(TABLE_COUNT).toBe(24);
    expect(TABLE_NAMES).toContain('learners');
    expect(TABLE_NAMES).toContain('schema_migrations');
  });
});
