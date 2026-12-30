import { z } from 'zod';

/**
 * One reward system for every game (party games, board games and arcade games alike).
 * Pure functions only: the client keeps the Progress object in localStorage, and the same code is
 * unit-tested here. There are no accounts, so progress belongs to the device.
 */

export const XP_PER_LEVEL = 1000;
const MAX_SESSIONS = 300;

export const levelOf = (xp: number): number => Math.floor(Math.max(0, xp) / XP_PER_LEVEL) + 1;

const gameStatsSchema = z.object({
  plays: z.number().int().min(0),
  wins: z.number().int().min(0),
  best: z.number().int().min(0),
  lastPlayed: z.number().min(0),
});
export type GameStats = z.infer<typeof gameStatsSchema>;

export const progressSchema = z.object({
  v: z.literal(1),
  coins: z.number().int().min(0),
  xp: z.number().int().min(0),
  games: z.record(z.string(), gameStatsSchema),
  /** achievement id -> unlocked at (ms) */
  achievements: z.record(z.string(), z.number()),
  /** Session ids already rewarded (newest last, capped). Stops the same finished game paying twice. */
  sessions: z.array(z.string()).max(MAX_SESSIONS),
});
export type Progress = z.infer<typeof progressSchema>;

export const emptyProgress = (): Progress => ({
  v: 1,
  coins: 0,
  xp: 0,
  games: {},
  achievements: {},
  sessions: [],
});

/** Reads whatever was stored; anything corrupt or from a tampered store falls back to empty. */
export function parseProgress(raw: unknown): Progress {
  const r = progressSchema.safeParse(raw);
  return r.success ? r.data : emptyProgress();
}

export interface SessionResult {
  /** Unique per played game. The same id is never rewarded twice. */
  sessionId: string;
  slug: string;
  /** Final score, 0 if the game has no score. */
  score: number;
  won: boolean;
  /** Only finished games earn rewards; quitting early earns nothing. */
  finished: boolean;
  now: number;
}

export interface Reward {
  coins: number;
  xp: number;
  /** True when this session was already rewarded; nothing was added. */
  duplicate: boolean;
  newBest: boolean;
  leveledUp: boolean;
  level: number;
  newAchievements: string[];
}

const cleanScore = (n: number) =>
  Number.isFinite(n) ? Math.min(1_000_000, Math.max(0, Math.floor(n))) : 0;

/** Same formula for every game. Caps keep a huge score from minting unlimited coins. */
export function computeReward(score: number, won: boolean): { coins: number; xp: number } {
  const s = cleanScore(score);
  return {
    coins: 10 + (won ? 40 : 0) + Math.min(Math.floor(s / 10), 200),
    xp: Math.min(Math.floor(s / 2), 500) + (won ? 100 : 25),
  };
}

export interface Achievement {
  id: string;
  title: string;
  emoji: string;
  description: string;
  test: (p: Progress) => boolean;
}

const totals = (p: Progress) => {
  const all = Object.values(p.games);
  return {
    plays: all.reduce((a, g) => a + g.plays, 0),
    wins: all.reduce((a, g) => a + g.wins, 0),
    distinct: all.filter((g) => g.plays > 0).length,
    best: all.reduce((a, g) => Math.max(a, g.best), 0),
  };
};

export const ACHIEVEMENTS: readonly Achievement[] = [
  {
    id: 'first-game',
    title: 'First steps',
    emoji: '👣',
    description: 'Finish your first game.',
    test: (p) => totals(p).plays >= 1,
  },
  {
    id: 'first-win',
    title: 'Winner',
    emoji: '🏆',
    description: 'Win a game.',
    test: (p) => totals(p).wins >= 1,
  },
  {
    id: 'ten-games',
    title: 'Regular',
    emoji: '🔟',
    description: 'Finish 10 games.',
    test: (p) => totals(p).plays >= 10,
  },
  {
    id: 'five-wins',
    title: 'On a roll',
    emoji: '🔥',
    description: 'Win 5 games.',
    test: (p) => totals(p).wins >= 5,
  },
  {
    id: 'explorer',
    title: 'Explorer',
    emoji: '🧭',
    description: 'Finish 5 different games.',
    test: (p) => totals(p).distinct >= 5,
  },
  {
    id: 'all-rounder',
    title: 'All-rounder',
    emoji: '🌟',
    description: 'Finish 10 different games.',
    test: (p) => totals(p).distinct >= 10,
  },
  {
    id: 'high-scorer',
    title: 'High scorer',
    emoji: '🎯',
    description: 'Score 1000 or more in a game.',
    test: (p) => totals(p).best >= 1000,
  },
  {
    id: 'saver',
    title: 'Saver',
    emoji: '🪙',
    description: 'Collect 500 coins.',
    test: (p) => p.coins >= 500,
  },
  {
    id: 'level-5',
    title: 'Level 5',
    emoji: '👑',
    description: 'Reach level 5.',
    test: (p) => levelOf(p.xp) >= 5,
  },
];

/**
 * Applies one finished game to the progress. Returns the same object (unchanged) if the game was not
 * finished or its session id was already rewarded.
 */
export function applyResult(p: Progress, r: SessionResult): { progress: Progress; reward: Reward } {
  const level = levelOf(p.xp);
  const none: Reward = {
    coins: 0,
    xp: 0,
    duplicate: false,
    newBest: false,
    leveledUp: false,
    level,
    newAchievements: [],
  };
  if (!r.finished || !r.sessionId || !r.slug) return { progress: p, reward: none };
  if (p.sessions.includes(r.sessionId))
    return { progress: p, reward: { ...none, duplicate: true } };

  const score = cleanScore(r.score);
  const { coins, xp } = computeReward(score, r.won);
  const prev = p.games[r.slug] ?? { plays: 0, wins: 0, best: 0, lastPlayed: 0 };
  const stats: GameStats = {
    plays: prev.plays + 1,
    wins: prev.wins + (r.won ? 1 : 0),
    best: Math.max(prev.best, score),
    lastPlayed: r.now,
  };
  const next: Progress = {
    ...p,
    coins: p.coins + coins,
    xp: p.xp + xp,
    games: { ...p.games, [r.slug]: stats },
    sessions: [...p.sessions, r.sessionId].slice(-MAX_SESSIONS),
  };
  const newAchievements: string[] = [];
  const unlocked = { ...next.achievements };
  for (const a of ACHIEVEMENTS) {
    if (!unlocked[a.id] && a.test(next)) {
      unlocked[a.id] = r.now;
      newAchievements.push(a.id);
    }
  }
  next.achievements = unlocked;
  return {
    progress: next,
    reward: {
      coins,
      xp,
      duplicate: false,
      newBest: score > prev.best && score > 0,
      leveledUp: levelOf(next.xp) > level,
      level: levelOf(next.xp),
      newAchievements,
    },
  };
}
