import { describe, expect, it } from 'vitest';

describe('@cognilearn/desktop smoke', () => {
  it('exports a main entry', async () => {
    const main = await import('../src/main.ts');
    expect(main).toBeDefined();
  });
});
