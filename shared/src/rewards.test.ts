import { describe, expect, it } from 'vitest';
import {
  ACHIEVEMENTS,
  applyResult,
  computeReward,
  emptyProgress,
  levelOf,
  parseProgress,
  type SessionResult,
} from './rewards';

const res = (o: Partial<SessionResult> = {}): SessionResult => ({
  sessionId: 's1',
  slug: 'color-sort',
  score: 300,
  won: true,
  finished: true,
  now: 1000,
  ...o,
});

describe('computeReward', () => {
  it('pays more for a win than a loss with the same score', () => {
    const w = computeReward(300, true);
    const l = computeReward(300, false);
    expect(w.coins).toBeGreaterThan(l.coins);
    expect(w.xp).toBeGreaterThan(l.xp);
  });
  it('gives a small participation reward for a zero score', () => {
    expect(computeReward(0, false)).toEqual({ coins: 10, xp: 25 });
  });
  it('caps huge or invalid scores', () => {
    expect(computeReward(10_000_000, true).coins).toBe(10 + 40 + 200);
    expect(computeReward(10_000_000, true).xp).toBe(500 + 100);
    expect(computeReward(Number.NaN, false)).toEqual({ coins: 10, xp: 25 });
    expect(computeReward(-50, false)).toEqual({ coins: 10, xp: 25 });
  });
});

describe('applyResult', () => {
  it('adds coins, xp and stats for a finished game', () => {
    const { progress, reward } = applyResult(emptyProgress(), res());
    expect(reward.duplicate).toBe(false);
    expect(progress.coins).toBe(reward.coins);
    expect(progress.xp).toBe(reward.xp);
    expect(progress.games['color-sort']).toMatchObject({ plays: 1, wins: 1, best: 300 });
    expect(reward.newBest).toBe(true);
  });

  it('never rewards the same session twice', () => {
    const first = applyResult(emptyProgress(), res());
    const again = applyResult(first.progress, res());
    expect(again.reward.duplicate).toBe(true);
    expect(again.reward.coins).toBe(0);
    expect(again.progress).toBe(first.progress);
  });

  it('rewards a different session id for the same game', () => {
    const first = applyResult(emptyProgress(), res());
    const second = applyResult(first.progress, res({ sessionId: 's2', score: 100, won: false }));
    expect(second.progress.coins).toBeGreaterThan(first.progress.coins);
    expect(second.progress.games['color-sort']).toMatchObject({ plays: 2, wins: 1, best: 300 });
    expect(second.reward.newBest).toBe(false);
  });

  it('gives nothing for an unfinished game', () => {
    const p = emptyProgress();
    const { progress, reward } = applyResult(p, res({ finished: false }));
    expect(progress).toBe(p);
    expect(reward.coins).toBe(0);
    expect(reward.duplicate).toBe(false);
  });

  it('ignores results without a session id or game', () => {
    const p = emptyProgress();
    expect(applyResult(p, res({ sessionId: '' })).progress).toBe(p);
    expect(applyResult(p, res({ slug: '' })).progress).toBe(p);
  });

  it('does not mutate the previous progress', () => {
    const p = emptyProgress();
    applyResult(p, res());
    expect(p).toEqual(emptyProgress());
  });

  it('unlocks achievements once and reports them', () => {
    const a = applyResult(emptyProgress(), res());
    expect(a.reward.newAchievements).toEqual(expect.arrayContaining(['first-game', 'first-win']));
    const b = applyResult(a.progress, res({ sessionId: 's2' }));
    expect(b.reward.newAchievements).not.toContain('first-game');
  });

  it('flags a level-up when xp crosses the threshold', () => {
    const p = { ...emptyProgress(), xp: 990 };
    const { reward, progress } = applyResult(p, res());
    expect(reward.leveledUp).toBe(true);
    expect(levelOf(progress.xp)).toBe(2);
  });

  it('caps the remembered session ids', () => {
    let p = emptyProgress();
    for (let i = 0; i < 350; i++) p = applyResult(p, res({ sessionId: `s${i}` })).progress;
    expect(p.sessions.length).toBe(300);
    expect(p.sessions.at(-1)).toBe('s349');
    expect(p.games['color-sort']!.plays).toBe(350);
  });

  it('has unique achievement ids', () => {
    expect(new Set(ACHIEVEMENTS.map((a) => a.id)).size).toBe(ACHIEVEMENTS.length);
  });
});

describe('parseProgress', () => {
  it('falls back to empty for corrupt data', () => {
    expect(parseProgress(null)).toEqual(emptyProgress());
    expect(parseProgress({ v: 1, coins: -5 })).toEqual(emptyProgress());
    expect(parseProgress('x')).toEqual(emptyProgress());
  });
  it('accepts valid data', () => {
    const { progress } = applyResult(emptyProgress(), res());
    expect(parseProgress(JSON.parse(JSON.stringify(progress)))).toEqual(progress);
  });
});
