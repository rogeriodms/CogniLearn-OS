import { describe, expect, it } from 'vitest';

describe('@cognilearn/mobile smoke', () => {
  it('has app package name', async () => {
    const pkg = await import('../package.json', { assert: { type: 'json' } });
    expect(pkg.default.name).toBe('@cognilearn/mobile');
  });
});
