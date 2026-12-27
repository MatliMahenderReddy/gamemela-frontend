import { z } from 'zod';
import { KNOW_QUESTIONS, type KnowQuestion } from '../content/online';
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

export const ANSWER_SECONDS = 45;

export interface WkmbState {
  players: Player[];
  order: PlayerId[]; // subject of each round
  questions: KnowQuestion[];
  turn: number;
  phase: 'answering' | 'guessing' | 'reveal' | 'finished';
  answer: number | null;
  guesses: Record<PlayerId, number>;
  scores: Record<PlayerId, number>;
  deadlineAt: number | null;
  seconds: number;
}
export type WkmbAction =
  | { type: 'answer'; option: number }
  | { type: 'guess'; option: number }
  | { type: 'next'; turn: number };

export interface WkmbView {
  phase: WkmbState['phase'];
  turn: number;
  total: number;
  subjectId: string;
  question: { text: string; options: string[] } | null;
  players: Player[];
  scores: Record<PlayerId, number>;
  /** Players who have guessed (not what). */
  guessed: PlayerId[];
  myGuess: number | null;
  /** Visible to the subject, and to everyone once revealed. */
  answer: number | null;
  /** Reveal only. */
  guesses: Record<PlayerId, number> | null;
  correctIds: PlayerId[] | null;
}

export const wkmbSettingsSchema = z.object({
  seconds: z.coerce.number().int().min(15).max(90).default(30),
  perPlayer: z.coerce.number().int().min(1).max(2).default(1),
});
export type WkmbSettings = z.infer<typeof wkmbSettingsSchema>;

const option = z.number().int().min(0).max(3);
const actionSchema = z.discriminatedUnion('type', [
  z.object({ type: z.literal('answer'), option }),
  z.object({ type: z.literal('guess'), option }),
  z.object({ type: z.literal('next'), turn: z.number().int().min(0).max(100) }),
]);

const subjectOf = (s: WkmbState) => s.order[s.turn]!;
const guessers = (s: WkmbState) => s.players.filter((p) => p.id !== subjectOf(s));

/** Moves to the reveal phase and awards a point to every correct guesser. */
function toReveal(s: WkmbState): WkmbState {
  const scores = { ...s.scores };
  if (s.answer !== null) {
    for (const [id, g] of Object.entries(s.guesses))
      if (g === s.answer) scores[id] = (scores[id] ?? 0) + 1;
  }
  return { ...s, phase: 'reveal', scores, deadlineAt: null };
}

export const whoKnowsMeBest: OnlineGameModule<WkmbState, WkmbAction, WkmbView, WkmbSettings> = {
  slug: 'who-knows-me-best',
  minPlayers: 3,
  maxPlayers: 10,
  competitive: true,
  settingsSchema: wkmbSettingsSchema,
  defaultSettings: { seconds: 30, perPlayer: 1 },
  actionSchema,

  init({ players, settings, seed, now }) {
    validatePlayers(players, 3, 10);
    let s = seed;
    const order: PlayerId[] = [];
    for (let i = 0; i < settings.perPlayer; i++) {
      const [shuffled, ns] = shuffle(players, s);
      s = ns;
      order.push(...shuffled.map((p) => p.id));
    }
    const [questions] = shuffle(KNOW_QUESTIONS, s);
    return {
      players,
      order,
      questions: questions.slice(0, order.length),
      turn: 0,
      phase: 'answering',
      answer: null,
      guesses: {},
      scores: Object.fromEntries(players.map((p) => [p.id, 0])),
      deadlineAt: now + ANSWER_SECONDS * 1000,
      seconds: settings.seconds,
    };
  },

  reduce(s, a, by, ctx) {
    const me = requirePlayer(s.players, by);
    switch (a.type) {
      case 'answer': {
        if (s.phase !== 'answering') throw new GameError('BAD_PHASE', 'Not answering now.');
        if (me !== subjectOf(s))
          throw new GameError('NOT_SUBJECT', 'Only the player in the spotlight answers.');
        return {
          ...s,
          answer: a.option,
          phase: 'guessing',
          deadlineAt: ctx.now + s.seconds * 1000,
        };
      }
      case 'guess': {
        if (s.phase !== 'guessing') throw new GameError('BAD_PHASE', 'Guessing is not open.');
        if (me === subjectOf(s))
          throw new GameError('IS_SUBJECT', 'You cannot guess your own answer.');
        if (s.guesses[me] !== undefined)
          throw new GameError('ALREADY_GUESSED', 'You already guessed.');
        const next = { ...s, guesses: { ...s.guesses, [me]: a.option } };
        return guessers(next).every((p) => next.guesses[p.id] !== undefined)
          ? toReveal(next)
          : next;
      }
      case 'next': {
        if (a.turn !== s.turn || s.phase !== 'reveal') return s; // stale/duplicate: ignore
        const turn = s.turn + 1;
        if (turn >= s.order.length) return { ...s, phase: 'finished', deadlineAt: null };
        return {
          ...s,
          turn,
          phase: 'answering',
          answer: null,
          guesses: {},
          deadlineAt: ctx.now + ANSWER_SECONDS * 1000,
        };
      }
    }
  },

  getPublicView(s, viewer) {
    const q = s.questions[s.turn];
    const revealed = s.phase === 'reveal' || s.phase === 'finished';
    const subject = subjectOf(s);
    const correctIds =
      s.phase === 'reveal' && s.answer !== null
        ? Object.entries(s.guesses)
            .filter(([, g]) => g === s.answer)
            .map(([id]) => id)
        : s.phase === 'reveal'
          ? []
          : null;
    return {
      phase: s.phase,
      turn: s.turn,
      total: s.order.length,
      subjectId: subject,
      question: q ? { text: q.text, options: [...q.options] } : null,
      players: s.players,
      scores: s.scores,
      guessed: Object.keys(s.guesses),
      myGuess: s.guesses[viewer] ?? null,
      answer: viewer === subject || s.phase === 'reveal' ? s.answer : null,
      guesses: revealed && s.phase === 'reveal' ? s.guesses : null,
      correctIds,
    };
  },

  getDeadline: (s) => s.deadlineAt,
  onTimeout(s, ctx: GameContext) {
    if (s.deadlineAt === null || ctx.now < s.deadlineAt) return s;
    if (s.phase === 'answering') return { ...s, phase: 'reveal', deadlineAt: null }; // skipped: no points
    if (s.phase === 'guessing') return toReveal(s);
    return s;
  },
  getActivePlayerId: () => null,
  isFinished: (s) => s.phase === 'finished',
  getResults: (s) => rankResults(s.scores),
};
