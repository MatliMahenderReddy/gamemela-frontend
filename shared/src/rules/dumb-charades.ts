import { z } from 'zod';
import { CHARADES_ITEMS, type CharadesItem } from '../content/online';
import { shuffle } from '../rng';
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

export interface CharadesState {
  players: Player[];
  items: CharadesItem[];
  turn: number;
  phase: 'ready' | 'acting' | 'result' | 'finished';
  scores: Record<PlayerId, number>;
  deadlineAt: number | null;
  seconds: number;
  outcome: 'guessed' | 'skipped' | 'timeout' | null;
  guesserId: PlayerId | null;
}
export type CharadesAction =
  | { type: 'start' }
  | { type: 'guessed'; guesserId: string }
  | { type: 'skip' }
  | { type: 'next'; turn: number };

export interface CharadesView {
  phase: CharadesState['phase'];
  turn: number;
  total: number;
  actorId: string;
  players: Player[];
  scores: Record<PlayerId, number>;
  category: string | null;
  wordCount: number | null;
  /** The secret title: only the actor while acting, everyone once the turn is over. */
  title: string | null;
  outcome: CharadesState['outcome'];
  guesserId: PlayerId | null;
}

export const charadesSettingsSchema = z.object({
  rounds: z.coerce.number().int().min(1).max(3).default(1),
  seconds: z.coerce.number().int().min(30).max(120).default(60),
});
export type CharadesSettings = z.infer<typeof charadesSettingsSchema>;

const actionSchema = z.discriminatedUnion('type', [
  z.object({ type: z.literal('start') }),
  z.object({ type: z.literal('guessed'), guesserId: z.string().min(1).max(64) }),
  z.object({ type: z.literal('skip') }),
  z.object({ type: z.literal('next'), turn: z.number().int().min(0).max(200) }),
]);

const actorOf = (s: CharadesState) => s.players[s.turn % s.players.length]!.id;

export const dumbCharades: OnlineGameModule<
  CharadesState,
  CharadesAction,
  CharadesView,
  CharadesSettings
> = {
  slug: 'dumb-charades',
  minPlayers: 2,
  maxPlayers: 10,
  competitive: true,
  settingsSchema: charadesSettingsSchema,
  defaultSettings: { rounds: 1, seconds: 60 },
  actionSchema,

  init({ players, settings, seed }) {
    validatePlayers(players, 2, 10);
    const turns = players.length * settings.rounds;
    const [items] = shuffle(CHARADES_ITEMS, seed);
    return {
      players,
      items: items.slice(0, turns),
      turn: 0,
      phase: 'ready',
      scores: Object.fromEntries(players.map((p) => [p.id, 0])),
      deadlineAt: null,
      seconds: settings.seconds,
      outcome: null,
      guesserId: null,
    };
  },

  reduce(s, a, by, ctx) {
    const me = requirePlayer(s.players, by);
    switch (a.type) {
      case 'start': {
        if (s.phase !== 'ready') throw new GameError('BAD_PHASE', 'The turn already started.');
        if (me !== actorOf(s)) throw new GameError('NOT_ACTOR', "It's not your turn to act.");
        return { ...s, phase: 'acting', deadlineAt: ctx.now + s.seconds * 1000 };
      }
      case 'guessed': {
        if (s.phase !== 'acting') throw new GameError('BAD_PHASE', 'Nobody is acting right now.');
        if (me !== actorOf(s))
          throw new GameError('NOT_ACTOR', 'Only the actor can award a point.');
        if (a.guesserId === me || !s.players.some((p) => p.id === a.guesserId))
          throw new GameError('BAD_GUESSER', 'Pick one of the other players.');
        return {
          ...s,
          phase: 'result',
          outcome: 'guessed',
          guesserId: a.guesserId,
          deadlineAt: null,
          scores: {
            ...s.scores,
            [me]: (s.scores[me] ?? 0) + 1,
            [a.guesserId]: (s.scores[a.guesserId] ?? 0) + 1,
          },
        };
      }
      case 'skip': {
        if (s.phase !== 'acting') throw new GameError('BAD_PHASE', 'Nobody is acting right now.');
        if (me !== actorOf(s)) throw new GameError('NOT_ACTOR', 'Only the actor can skip.');
        return { ...s, phase: 'result', outcome: 'skipped', deadlineAt: null };
      }
      case 'next': {
        if (a.turn !== s.turn || s.phase !== 'result') return s; // stale/duplicate: ignore
        const turn = s.turn + 1;
        if (turn >= s.items.length) return { ...s, phase: 'finished', deadlineAt: null };
        return { ...s, turn, phase: 'ready', outcome: null, guesserId: null, deadlineAt: null };
      }
    }
  },

  getPublicView(s, viewer) {
    const item = s.items[s.turn];
    const actor = actorOf(s);
    const showTitle = s.phase === 'result' || (s.phase === 'acting' && viewer === actor);
    return {
      phase: s.phase,
      turn: s.turn,
      total: s.items.length,
      actorId: actor,
      players: s.players,
      scores: s.scores,
      category: item && s.phase !== 'finished' ? item.category : null,
      wordCount: item && s.phase !== 'finished' ? item.text.split(/\s+/).length : null,
      title: item && showTitle ? item.text : null,
      outcome: s.outcome,
      guesserId: s.guesserId,
    };
  },

  getDeadline: (s) => s.deadlineAt,
  onTimeout(s, ctx: GameContext) {
    return s.phase === 'acting' && s.deadlineAt !== null && ctx.now >= s.deadlineAt
      ? { ...s, phase: 'result', outcome: 'timeout', deadlineAt: null }
      : s;
  },
  getActivePlayerId: (s) => (s.phase === 'finished' ? null : actorOf(s)),
  isFinished: (s) => s.phase === 'finished',
  getResults: (s) => rankResults(s.scores),
};
