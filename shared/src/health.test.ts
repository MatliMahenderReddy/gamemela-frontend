import { describe, expect, it } from 'vitest';
import { healthResponseSchema } from './health';

describe('healthResponseSchema', () => {
  it('accepts a valid payload', () => {
    const r = healthResponseSchema.safeParse({
      status: 'ok',
      service: 'gamemela-server',
      version: '0.1.0',
      uptimeSeconds: 1.5,
      timestamp: new Date().toISOString(),
    });
    expect(r.success).toBe(true);
  });

  it('rejects a wrong status', () => {
    expect(healthResponseSchema.safeParse({ status: 'down' }).success).toBe(false);
  });
});
