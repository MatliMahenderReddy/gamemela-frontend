import { z } from 'zod';
import {
  GameError,
  rankResults,
  requirePlayer,
  validatePlayers,
  type GameContext,
  type OnlineGameModule,
  type Player,
  type PlayerId,
} from './types';

/**
 * Turbo Racing, live. Everyone races the same seeded track at the same moment.
 *
 * The cars themselves run in each browser. The server only owns what decides the result: when the
 * race starts and ends, and how far each player is allowed to have got. A claimed distance is
 * clamped to what a car could physically have driven since the start, so a tampered client cannot
 * jump to the finish line. Moment-to-moment car positions are relayed separately (race:pos).
 */
export const RACE_GOAL = 3000; // metres
export const RACE_SECONDS = 60;
export const RACE_COUNTDOWN_MS = 3000;
/** Extra time after the race clock for the last results to arrive. */
export const RACE_GRACE_MS = 8000;
/** Fastest a car can go (nitro), in m/s. Distances beyond this are clamped. */
export const RACE_MAX_SPEED = 100;
const SLACK_M = 60;

export interface RaceProgress {
  /** Furthest distance the server accepts for this player. */
  d: number;
  /** ms since epoch when the player finished (reached the goal), or null. */
  finishedAt: number | null;
  /** True once the player's own race is over (finished, crashed out or ran out of time). */
  done: boolean;
}

export interface RaceState {
  players: Player[];
  seed: number;
  startsAt: number;
  endsAt: number;
  phase: 'racing' | 'finished';
  progress: Record<PlayerId, RaceProgress>;
}

export type RaceAction = { type: 'progress'; d: number } | { type: 'finish'; d: number };

export interface RaceView {
  phase: RaceState['phase'];
  seed: number;
  startsAt: number;
  endsAt: number;
  goal: number;
  seconds: number;
  players: Player[];
  progress: Record<PlayerId, RaceProgress>;
  you: PlayerId;
}

export const raceSettingsSchema = z.object({});
export type RaceSettings = z.infer<typeof raceSettingsSchema>;

const actionSchema = z.discriminatedUnion('type', [
  z.object({ type: z.literal('progress'), d: z.number().finite().min(0).max(100_000) }),
  z.object({ type: z.literal('finish'), d: z.number().finite().min(0).max(100_000) }),
]);

/** Farthest a car could be at `now`, given the race started at `startsAt`. */
const maxDistance = (s: RaceState, now: number) =>
  Math.min(
    RACE_GOAL,
    Math.max(0, (Math.min(now, s.endsAt) - s.startsAt) / 1000) * RACE_MAX_SPEED + SLACK_M,
  );

const reachedGoal = (p: RaceProgress) => p.d >= RACE_GOAL;

/** Same scoring as solo: distance, plus a finish bonus that shrinks the longer you take. */
function scoreOf(s: RaceState, p: RaceProgress): number {
  const d = Math.floor(Math.min(p.d, RACE_GOAL));
  if (!reachedGoal(p) || p.finishedAt === null) return d;
  const timeLeft = Math.max(0, RACE_SECONDS - (p.finishedAt - s.startsAt) / 1000);
  return d + 1000 + Math.floor(timeLeft) * 20;
}

const allDone = (s: RaceState) => s.players.every((p) => s.progress[p.id]?.done);

export const turboRacing: OnlineGameModule<RaceState, RaceAction, RaceView, RaceSettings> = {
  slug: 'turbo-racing',
  minPlayers: 2,
  maxPlayers: 4,
  competitive: true,
  settingsSchema: raceSettingsSchema,
  defaultSettings: {},
  actionSchema,

  init({ players, seed, now }) {
    validatePlayers(players, 2, 4);
    const startsAt = now + RACE_COUNTDOWN_MS;
    return {
      players,
      seed,
      startsAt,
      endsAt: startsAt + RACE_SECONDS * 1000 + RACE_GRACE_MS,
      phase: 'racing',
      progress: Object.fromEntries(
        players.map((p) => [p.id, { d: 0, finishedAt: null, done: false }]),
      ),
    };
  },

  reduce(s, a, by, ctx: GameContext) {
    const me = requirePlayer(s.players, by);
    if (s.phase !== 'racing') throw new GameError('GAME_OVER', 'The race is over.');
    if (ctx.now < s.startsAt) throw new GameError('NOT_STARTED', 'The race has not started yet.');
    const cur = s.progress[me]!;
    if (cur.done) return s;

    // A car never goes backwards, and never faster than the top speed.
    const d = Math.max(cur.d, Math.min(a.d, maxDistance(s, ctx.now)));
    let next: RaceProgress;
    if (a.type === 'progress') {
      if (d === cur.d) return s; // nothing new: no broadcast
      next = { ...cur, d };
      // Reaching the goal ends your race, whether or not you sent "finish".
      if (reachedGoal(next)) next = { ...next, finishedAt: ctx.now, done: true };
    } else {
      next = { d, finishedAt: d >= RACE_GOAL ? ctx.now : null, done: true };
    }
    const progress = { ...s.progress, [me]: next };
    const state: RaceState = { ...s, progress };
    return allDone(state) ? { ...state, phase: 'finished' } : state;
  },

  getPublicView: (s, viewer) => ({
    phase: s.phase,
    seed: s.seed,
    startsAt: s.startsAt,
    endsAt: s.endsAt,
    goal: RACE_GOAL,
    seconds: RACE_SECONDS,
    players: s.players,
    progress: s.progress,
    you: viewer,
  }),

  getDeadline: (s) => (s.phase === 'racing' ? s.endsAt : null),

  onTimeout(s, ctx) {
    if (s.phase !== 'racing' || ctx.now < s.endsAt) return s;
    const progress = Object.fromEntries(
      s.players.map((p) => [p.id, { ...s.progress[p.id]!, done: true }]),
    );
    return { ...s, progress, phase: 'finished' };
  },

  getActivePlayerId: () => null,
  isFinished: (s) => s.phase === 'finished',
  getResults: (s) =>
    rankResults(Object.fromEntries(s.players.map((p) => [p.id, scoreOf(s, s.progress[p.id]!)]))),
};
