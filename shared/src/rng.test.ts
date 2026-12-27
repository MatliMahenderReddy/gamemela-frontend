import { describe, expect, it } from 'vitest';
import { nextFloat, nextInt, shuffle } from './rng';

describe('rng', () => {
  it('is deterministic for a seed', () => {
    expect(nextFloat(42)).toEqual(nextFloat(42));
  });
  it('stays in range', () => {
    let s = 1;
    for (let i = 0; i < 200; i++) {
      const [v, ns] = nextInt(s, 7);
      s = ns;
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThan(7);
    }
  });
  it('shuffle keeps all items and does not mutate', () => {
    const src = [1, 2, 3, 4, 5, 6];
    const [out] = shuffle(src, 9);
    expect([...out].sort()).toEqual(src);
    expect(src).toEqual([1, 2, 3, 4, 5, 6]);
  });
});
