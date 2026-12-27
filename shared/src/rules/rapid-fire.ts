import { z } from 'zod';
import { RAPID_QUESTIONS } from '../content/rapid';
import { shuffle } from '../rng';
import {
  GameError,
  rankResults,
  validatePlayers,
  type GameModule,
  type Player,
  type PlayerId,
} from './types';

export interface RapidQuestion {
  id: string;
  topic: string;
  question: string;
  answers: string[];
}

export interface RapidState {
  players: Player[];
  turn: number;
  phase: 'ready' | 'playing' | 'turnOver' | 'finished';
  deadlineAt: number | null;
  deck: RapidQuestion[];
  pos: number;
  seed: number;
  turnCorrect: number;
  turnPassed: number;
  seconds: number;
  scores: Record<PlayerId, number>;
}

export type RapidAction =
  | { type: 'start' }
  | { type: 'correct' }
  | { type: 'pass' }
  | { type: 'timeUp' }
  | { type: 'next' };

export const rapidSettingsSchema = z.object({
  seconds: z.coerce.number().int().min(15).max(120).default(30),
});
export type RapidSettings = z.infer<typeof rapidSettingsSchema>;

export function currentQuestion(s: RapidState): RapidQuestion {
  return s.deck[s.pos]!;
}

function advance(s: RapidState): RapidState {
  if (s.pos + 1 < s.deck.length) return { ...s, pos: s.pos + 1 };
  const [deck, seed] = shuffle(RAPID_QUESTIONS, s.seed);
  return { ...s, deck, seed, pos: 0 };
}

export const rapidFire: GameModule<RapidState, RapidAction, RapidSettings> = {
  slug: 'rapid-fire',
  minPlayers: 1,
  maxPlayers: 10,
  competitive: true,
  settingsSchema: rapidSettingsSchema,
  defaultSettings: { seconds: 30 },

  init({ players, settings, seed }) {
    validatePlayers(players, 1, 10);
    const [deck, nextSeed] = shuffle(RAPID_QUESTIONS, seed);
    return {
      players,
      turn: 0,
      phase: 'ready',
      deadlineAt: null,
      deck,
      pos: 0,
      seed: nextSeed,
      turnCorrect: 0,
      turnPassed: 0,
      seconds: settings.seconds,
      scores: Object.fromEntries(players.map((p) => [p.id, 0])),
    };
  },

  reduce(s, a, _by, ctx) {
    const expired = s.phase === 'playing' && s.deadlineAt !== null && ctx.now >= s.deadlineAt;
    switch (a.type) {
      case 'start': {
        if (s.phase !== 'ready') throw new GameError('BAD_PHASE', 'Turn already started.');
        return {
          ...s,
          phase: 'playing',
          deadlineAt: ctx.now + s.seconds * 1000,
          turnCorrect: 0,
          turnPassed: 0,
        };
      }
      case 'correct':
      case 'pass': {
        if (s.phase === 'turnOver') return s; // late tap after the buzzer: ignore safely
        if (s.phase !== 'playing') throw new GameError('BAD_PHASE', 'The turn is not running.');
        if (expired) return { ...s, phase: 'turnOver' };
        const id = s.players[s.turn]!.id;
        const scored =
          a.type === 'correct'
            ? {
                ...s,
                turnCorrect: s.turnCorrect + 1,
                scores: { ...s.scores, [id]: (s.scores[id] ?? 0) + 1 },
              }
            : { ...s, turnPassed: s.turnPassed + 1 };
        return advance(scored);
      }
      case 'timeUp': {
        if (s.phase === 'turnOver') return s;
        if (s.phase !== 'playing') throw new GameError('BAD_PHASE', 'The turn is not running.');
        if (!expired) throw new GameError('NOT_YET', 'Time is not up yet.');
        return { ...s, phase: 'turnOver' };
      }
      case 'next': {
        if (s.phase !== 'turnOver') throw new GameError('BAD_PHASE', 'Turn is not over.');
        const turn = s.turn + 1;
        return turn >= s.players.length
          ? { ...s, phase: 'finished', deadlineAt: null }
          : { ...s, turn, phase: 'ready', deadlineAt: null };
      }
    }
  },

  getActivePlayerId: (s) => (s.phase === 'finished' ? null : s.players[s.turn]!.id),
  isFinished: (s) => s.phase === 'finished',
  getResults: (s) => rankResults(s.scores),
};
