/**
 * Pure seeded RNG (mulberry32). State is a single integer so it can live inside
 * serializable game state; every call returns the next seed.
 */
export function nextFloat(seed: number): [value: number, nextSeed: number] {
  const nextSeed = (seed + 0x6d2b79f5) | 0;
  let t = nextSeed;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return [((t ^ (t >>> 14)) >>> 0) / 4294967296, nextSeed];
}

export function nextInt(seed: number, maxExclusive: number): [value: number, nextSeed: number] {
  const [f, s] = nextFloat(seed);
  return [Math.floor(f * maxExclusive), s];
}

/** Fisher-Yates; returns a new array and the next seed. */
export function shuffle<T>(items: readonly T[], seed: number): [T[], number] {
  const out = [...items];
  let s = seed;
  for (let i = out.length - 1; i > 0; i--) {
    const [j, ns] = nextInt(s, i + 1);
    s = ns;
    [out[i], out[j]] = [out[j]!, out[i]!];
  }
  return [out, s];
}
