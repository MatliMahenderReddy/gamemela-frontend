import { z } from 'zod';
import { shuffle } from '../rng';
import {
  GameError,
  normalizeAnswer,
  rankResults,
  validatePlayers,
  type GameModule,
  type Player,
  type PlayerId,
} from './types';

export interface QuizItem {
  id: string;
  category: string;
  /** Ordered vague -> obvious. Emoji quiz has one clue. */
  clues: string[];
  /** Accepted typed answers (normalised before comparing). */
  answers: string[];
  /** Display form of the answer. */
  reveal: string;
}

export interface QuizState {
  players: Player[];
  items: QuizItem[];
  index: number;
  cluesShown: number;
  phase: 'asking' | 'revealed' | 'finished';
  resolved: 'pending' | 'correct' | 'wrong' | null;
  overridden: boolean;
  lastGuess: string | null;
  pointsAwarded: number;
  scores: Record<PlayerId, number>;
}

export type QuizAction =
  | { type: 'answer'; text: string }
  | { type: 'clue' }
  | { type: 'reveal' }
  | { type: 'judge'; correct: boolean }
  | { type: 'next' };

export const quizSettingsSchema = z.object({
  rounds: z.coerce.number().int().min(3).max(20).default(10),
});
export type QuizSettings = z.infer<typeof quizSettingsSchema>;

export function currentItem(state: QuizState): QuizItem {
  return state.items[state.index]!;
}

export function createQuizModule(config: {
  slug: string;
  pool: QuizItem[];
  minPlayers: number;
  maxPlayers: number;
}): GameModule<QuizState, QuizAction, QuizSettings> {
  const activePlayer = (s: QuizState) => s.players[s.index % s.players.length]!;

  function award(s: QuizState): QuizState {
    const item = currentItem(s);
    const points = Math.max(1, item.clues.length - s.cluesShown + 1);
    const id = activePlayer(s).id;
    return {
      ...s,
      pointsAwarded: points,
      scores: { ...s.scores, [id]: (s.scores[id] ?? 0) + points },
    };
  }

  return {
    slug: config.slug,
    minPlayers: config.minPlayers,
    maxPlayers: config.maxPlayers,
    competitive: true,
    settingsSchema: quizSettingsSchema,
    defaultSettings: { rounds: 10 },

    init({ players, settings, seed }) {
      validatePlayers(players, config.minPlayers, config.maxPlayers);
      const [shuffled] = shuffle(config.pool, seed);
      const items = shuffled.slice(0, Math.min(settings.rounds, shuffled.length));
      return {
        players,
        items,
        index: 0,
        cluesShown: 1,
        phase: 'asking',
        resolved: null,
        overridden: false,
        lastGuess: null,
        pointsAwarded: 0,
        scores: Object.fromEntries(players.map((p) => [p.id, 0])),
      };
    },

    reduce(s, a) {
      switch (a.type) {
        case 'answer': {
          if (s.phase !== 'asking') throw new GameError('BAD_PHASE', 'Not accepting answers now.');
          const text = a.text.trim();
          if (!text || text.length > 100)
            throw new GameError('BAD_ANSWER', 'Type an answer first.');
          const norm = normalizeAnswer(text);
          const ok = currentItem(s).answers.some((x) => normalizeAnswer(x) === norm);
          const base: QuizState = {
            ...s,
            phase: 'revealed',
            lastGuess: text,
            resolved: ok ? 'correct' : 'wrong',
          };
          return ok ? award(base) : base;
        }
        case 'clue': {
          if (s.phase !== 'asking') throw new GameError('BAD_PHASE', 'Not accepting clues now.');
          if (s.cluesShown >= currentItem(s).clues.length)
            throw new GameError('NO_MORE_CLUES', 'No more clues.');
          return { ...s, cluesShown: s.cluesShown + 1 };
        }
        case 'reveal': {
          if (s.phase !== 'asking') throw new GameError('BAD_PHASE', 'Already revealed.');
          return { ...s, phase: 'revealed', resolved: 'pending', lastGuess: null };
        }
        case 'judge': {
          if (s.phase !== 'revealed') throw new GameError('BAD_PHASE', 'Nothing to judge yet.');
          if (s.resolved === 'pending') {
            return a.correct ? award({ ...s, resolved: 'correct' }) : { ...s, resolved: 'wrong' };
          }
          if (s.resolved === 'wrong' && !s.overridden && a.correct) {
            return award({ ...s, resolved: 'correct', overridden: true });
          }
          throw new GameError('ALREADY_JUDGED', 'This answer was already judged.');
        }
        case 'next': {
          if (s.phase !== 'revealed') throw new GameError('BAD_PHASE', 'Answer first.');
          if (s.resolved === 'pending')
            throw new GameError('JUDGE_FIRST', 'Decide if it was right.');
          const index = s.index + 1;
          const reset = {
            cluesShown: 1,
            resolved: null,
            overridden: false,
            lastGuess: null,
            pointsAwarded: 0,
          } as const;
          return index >= s.items.length
            ? { ...s, ...reset, index: s.items.length - 1, phase: 'finished', resolved: s.resolved }
            : { ...s, ...reset, index, phase: 'asking' };
        }
      }
    },

    getActivePlayerId: (s) => (s.phase === 'finished' ? null : activePlayer(s).id),
    isFinished: (s) => s.phase === 'finished',
    getResults: (s) => rankResults(s.scores),
  };
}
