import { z } from 'zod';
import { PROMPT_CARDS, type PromptCard, type PromptLevel } from '../content/prompts';
import { shuffle } from '../rng';
import {
  GameError,
  rankResults,
  validatePlayers,
  type GameModule,
  type Player,
  type PlayerId,
} from './types';

type Kind = 'truth' | 'dare';

export interface TodState {
  players: Player[];
  level: PromptLevel;
  rounds: number;
  turn: number;
  phase: 'choose' | 'card' | 'finished';
  card: PromptCard | null;
  decks: Record<Kind, PromptCard[]>;
  pos: Record<Kind, number>;
  seed: number;
  completed: Record<PlayerId, number>;
  skipped: Record<PlayerId, number>;
}

export type TodAction =
  { type: 'choose'; kind: Kind } | { type: 'done' } | { type: 'skip' } | { type: 'end' };

export const todSettingsSchema = z.object({
  level: z.enum(['kids', 'family']).default('family'),
  rounds: z.coerce.number().int().min(1).max(10).default(3),
});
export type TodSettings = z.infer<typeof todSettingsSchema>;

function pool(kind: Kind, level: PromptLevel): PromptCard[] {
  // "family" includes the kids cards too; "kids" never shows family-level cards.
  return PROMPT_CARDS.filter((c) => c.kind === kind && (level === 'family' || c.level === 'kids'));
}

function nextTurn(s: TodState): TodState {
  const turn = s.turn + 1;
  return turn >= s.players.length * s.rounds
    ? { ...s, turn, card: null, phase: 'finished' }
    : { ...s, turn, card: null, phase: 'choose' };
}

export const truthOrDare: GameModule<TodState, TodAction, TodSettings> = {
  slug: 'truth-or-dare',
  minPlayers: 2,
  maxPlayers: 10,
  competitive: false,
  settingsSchema: todSettingsSchema,
  defaultSettings: { level: 'family', rounds: 3 },

  init({ players, settings, seed }) {
    validatePlayers(players, 2, 10);
    const [truths, s1] = shuffle(pool('truth', settings.level), seed);
    const [dares, s2] = shuffle(pool('dare', settings.level), s1);
    return {
      players,
      level: settings.level,
      rounds: settings.rounds,
      turn: 0,
      phase: 'choose',
      card: null,
      decks: { truth: truths, dare: dares },
      pos: { truth: 0, dare: 0 },
      seed: s2,
      completed: Object.fromEntries(players.map((p) => [p.id, 0])),
      skipped: Object.fromEntries(players.map((p) => [p.id, 0])),
    };
  },

  reduce(s, a) {
    const player = s.players[s.turn % s.players.length]!;
    switch (a.type) {
      case 'choose': {
        if (s.phase !== 'choose')
          throw new GameError('BAD_PHASE', 'Finish the current card first.');
        let { decks, seed } = s;
        let at = s.pos[a.kind];
        if (at >= decks[a.kind].length) {
          const [reshuffled, ns] = shuffle(decks[a.kind], seed);
          decks = { ...decks, [a.kind]: reshuffled };
          seed = ns;
          at = 0;
        }
        return {
          ...s,
          decks,
          seed,
          phase: 'card',
          card: decks[a.kind][at]!,
          pos: { ...s.pos, [a.kind]: at + 1 },
        };
      }
      case 'done': {
        if (s.phase !== 'card') throw new GameError('BAD_PHASE', 'Pick Truth or Dare first.');
        return nextTurn({
          ...s,
          completed: { ...s.completed, [player.id]: (s.completed[player.id] ?? 0) + 1 },
        });
      }
      case 'skip': {
        if (s.phase !== 'card') throw new GameError('BAD_PHASE', 'Pick Truth or Dare first.');
        return nextTurn({
          ...s,
          skipped: { ...s.skipped, [player.id]: (s.skipped[player.id] ?? 0) + 1 },
        });
      }
      case 'end':
        return { ...s, phase: 'finished', card: null };
    }
  },

  getActivePlayerId: (s) =>
    s.phase === 'finished' ? null : s.players[s.turn % s.players.length]!.id,
  isFinished: (s) => s.phase === 'finished',
  getResults: (s) => rankResults(s.completed, false),
};
