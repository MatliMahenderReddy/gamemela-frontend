import { z } from 'zod';
import { WYR_PROMPTS, type WyrPrompt } from '../content/online';
import { shuffle } from '../rng';
import {
  GameError,
  requirePlayer,
  validatePlayers,
  type GameContext,
  type OnlineGameModule,
  type Player,
  type PlayerId,
} from './types';

type Choice = 'a' | 'b';

export interface WyrState {
  players: Player[];
  prompts: WyrPrompt[];
  round: number;
  phase: 'voting' | 'reveal' | 'finished';
  votes: Record<PlayerId, Choice>;
  deadlineAt: number | null;
  seconds: number;
}
export type WyrAction = { type: 'vote'; choice: Choice } | { type: 'next'; round: number };

export interface WyrView {
  phase: WyrState['phase'];
  round: number;
  total: number;
  prompt: { a: string; b: string } | null;
  players: Player[];
  /** Who has voted so far (never what they chose until the reveal). */
  voted: PlayerId[];
  myVote: Choice | null;
  /** Only set in the reveal phase. */
  tally: { a: PlayerId[]; b: PlayerId[]; none: PlayerId[] } | null;
}

export const wyrSettingsSchema = z.object({
  rounds: z.coerce.number().int().min(3).max(15).default(8),
  seconds: z.coerce.number().int().min(10).max(90).default(30),
});
export type WyrSettings = z.infer<typeof wyrSettingsSchema>;

const actionSchema = z.discriminatedUnion('type', [
  z.object({ type: z.literal('vote'), choice: z.enum(['a', 'b']) }),
  z.object({ type: z.literal('next'), round: z.number().int().min(0).max(100) }),
]);

const reveal = (s: WyrState): WyrState => ({ ...s, phase: 'reveal', deadlineAt: null });

export const wouldYouRather: OnlineGameModule<WyrState, WyrAction, WyrView, WyrSettings> = {
  slug: 'would-you-rather',
  minPlayers: 2,
  maxPlayers: 10,
  competitive: false,
  settingsSchema: wyrSettingsSchema,
  defaultSettings: { rounds: 8, seconds: 30 },
  actionSchema,

  init({ players, settings, seed, now }) {
    validatePlayers(players, 2, 10);
    const [shuffled] = shuffle(WYR_PROMPTS, seed);
    return {
      players,
      prompts: shuffled.slice(0, Math.min(settings.rounds, shuffled.length)),
      round: 0,
      phase: 'voting',
      votes: {},
      deadlineAt: now + settings.seconds * 1000,
      seconds: settings.seconds,
    };
  },

  reduce(s, a, by, ctx) {
    const me = requirePlayer(s.players, by);
    if (a.type === 'vote') {
      if (s.phase !== 'voting') throw new GameError('BAD_PHASE', 'Voting is closed.');
      if (s.votes[me]) throw new GameError('ALREADY_VOTED', 'You already voted.');
      const next = { ...s, votes: { ...s.votes, [me]: a.choice } };
      return s.players.every((p) => next.votes[p.id]) ? reveal(next) : next;
    }
    // 'next': idempotent. A stale or duplicate request (older round) is ignored.
    if (a.round !== s.round || s.phase !== 'reveal') return s;
    const round = s.round + 1;
    if (round >= s.prompts.length)
      return { ...s, phase: 'finished', round: s.round, deadlineAt: null };
    return {
      ...s,
      round,
      phase: 'voting',
      votes: {},
      deadlineAt: ctx.now + s.seconds * 1000,
    };
  },

  getPublicView(s, viewer) {
    const revealed = s.phase !== 'voting';
    const prompt = s.prompts[s.round];
    const ids = s.players.map((p) => p.id);
    return {
      phase: s.phase,
      round: s.round,
      total: s.prompts.length,
      prompt: prompt ? { a: prompt.a, b: prompt.b } : null,
      players: s.players,
      voted: ids.filter((id) => s.votes[id]),
      myVote: s.votes[viewer] ?? null,
      tally: revealed
        ? {
            a: ids.filter((id) => s.votes[id] === 'a'),
            b: ids.filter((id) => s.votes[id] === 'b'),
            none: ids.filter((id) => !s.votes[id]),
          }
        : null,
    };
  },

  getDeadline: (s) => s.deadlineAt,
  onTimeout(s, ctx: GameContext) {
    return s.phase === 'voting' && s.deadlineAt !== null && ctx.now >= s.deadlineAt ? reveal(s) : s;
  },
  getActivePlayerId: () => null,
  isFinished: (s) => s.phase === 'finished',
  getResults: () => ({ scores: {}, winnerIds: [] }),
};
