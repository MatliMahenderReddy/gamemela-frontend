import { describe, expect, it } from 'vitest';
import { turboRacing as m, RACE_GOAL, RACE_GRACE_MS, RACE_SECONDS } from './turbo-racing';
import { GameError } from './types';

const players = [
  { id: 'a', nickname: 'Ann' },
  { id: 'b', nickname: 'Bob' },
];
const T0 = 1_000_000;
const start = () => m.init({ players, settings: {}, seed: 7, now: T0 });
const at = (secs: number) => ({ now: T0 + 3000 + secs * 1000 });

describe('turbo racing rules', () => {
  it('needs 2-4 players', () => {
    expect(() => m.init({ players: players.slice(0, 1), settings: {}, seed: 1, now: 0 })).toThrow(
      GameError,
    );
  });

  it('starts after a 3 second countdown and rejects early moves', () => {
    const s = start();
    expect(s.startsAt).toBe(T0 + 3000);
    expect(() => m.reduce(s, { type: 'progress', d: 5 }, 'a', { now: T0 + 1000 })).toThrow(
      GameError,
    );
  });

  it('accepts plausible progress and never moves backwards', () => {
    let s = start();
    s = m.reduce(s, { type: 'progress', d: 400 }, 'a', at(10));
    expect(s.progress.a!.d).toBe(400);
    s = m.reduce(s, { type: 'progress', d: 100 }, 'a', at(12));
    expect(s.progress.a!.d).toBe(400);
  });

  it('clamps an impossible distance to what a car could have driven', () => {
    const s = m.reduce(start(), { type: 'progress', d: 3000 }, 'a', at(2));
    expect(s.progress.a!.d).toBeLessThan(300);
    expect(s.progress.a!.done).toBe(false);
  });

  it('returns the same state when nothing changed (no broadcast)', () => {
    const s = start();
    expect(m.reduce(s, { type: 'progress', d: 0 }, 'a', at(1))).toBe(s);
  });

  it('only players in the race can act', () => {
    expect(() => m.reduce(start(), { type: 'progress', d: 1 }, 'zzz', at(1))).toThrow(GameError);
    expect(() => m.reduce(start(), { type: 'progress', d: 1 }, null, at(1))).toThrow(GameError);
  });

  it('a player who reaches the goal finishes with a time bonus; faster wins', () => {
    let s = start();
    s = m.reduce(s, { type: 'finish', d: RACE_GOAL }, 'a', at(40));
    expect(s.progress.a).toMatchObject({ done: true });
    expect(s.phase).toBe('racing');
    s = m.reduce(s, { type: 'finish', d: RACE_GOAL }, 'b', at(50));
    expect(s.phase).toBe('finished');
    const r = m.getResults(s);
    expect(r.scores.a).toBe(RACE_GOAL + 1000 + (RACE_SECONDS - 40) * 20);
    expect(r.scores.b).toBe(RACE_GOAL + 1000 + (RACE_SECONDS - 50) * 20);
    expect(r.winnerIds).toEqual(['a']);
  });

  it('a finish claimed too early is clamped and does not count as reaching the goal', () => {
    const s = m.reduce(start(), { type: 'finish', d: RACE_GOAL }, 'a', at(5));
    expect(s.progress.a!.done).toBe(true);
    expect(s.progress.a!.finishedAt).toBeNull();
    expect(m.getResults(s).scores.a!).toBeLessThan(600);
  });

  it('ignores further moves once a player is done', () => {
    let s = m.reduce(start(), { type: 'finish', d: 100 }, 'a', at(5));
    const before = s;
    s = m.reduce(s, { type: 'progress', d: 900 }, 'a', at(30));
    expect(s).toBe(before);
  });

  it('is secret-free: the view only holds public race data', () => {
    const v = m.getPublicView(start(), 'a');
    expect(v.you).toBe('a');
    expect(Object.keys(v.progress)).toEqual(['a', 'b']);
  });

  it('times out: ranks by distance when nobody finished', () => {
    let s = start();
    s = m.reduce(s, { type: 'progress', d: 900 }, 'a', at(20));
    s = m.reduce(s, { type: 'progress', d: 1500 }, 'b', at(30));
    expect(m.onTimeout(s, { now: s.endsAt - 1 })).toBe(s);
    const done = m.onTimeout(s, { now: s.endsAt });
    expect(m.isFinished(done)).toBe(true);
    expect(m.getResults(done).winnerIds).toEqual(['b']);
    expect(done.endsAt - done.startsAt).toBe(RACE_SECONDS * 1000 + RACE_GRACE_MS);
  });

  it('exposes the deadline only while racing', () => {
    const s = start();
    expect(m.getDeadline(s)).toBe(s.endsAt);
    expect(m.getDeadline({ ...s, phase: 'finished' })).toBeNull();
  });

  it('rejects malformed actions at the schema', () => {
    expect(m.actionSchema.safeParse({ type: 'progress', d: -1 }).success).toBe(false);
    expect(m.actionSchema.safeParse({ type: 'progress', d: Number.NaN }).success).toBe(false);
    expect(m.actionSchema.safeParse({ type: 'finish', d: 'far' }).success).toBe(false);
    expect(m.actionSchema.safeParse({ type: 'teleport', d: 1 }).success).toBe(false);
  });
});
