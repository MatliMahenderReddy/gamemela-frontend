import { describe, expect, it } from 'vitest';
import { EMOJI_ITEMS } from '../content/emoji';
import { MOVIE_ITEMS } from '../content/movies';
import { PROMPT_CARDS } from '../content/prompts';
import { RAPID_QUESTIONS } from '../content/rapid';
import {
  GAME_MODULES,
  GameError,
  emojiQuiz,
  guessTheMovie,
  normalizeAnswer,
  parseOptions,
  rapidFire,
  spinTheWheel,
  truthOrDare,
  currentItem,
  type Player,
} from './index';

const P = (n: number): Player[] =>
  Array.from({ length: n }, (_, i) => ({ id: `p${i + 1}`, nickname: `Player ${i + 1}` }));
const base = { seed: 7, now: 0 };
const ctx = (now = 0) => ({ now });

describe('content', () => {
  it('has unique ids and non-empty answers', () => {
    for (const list of [EMOJI_ITEMS, MOVIE_ITEMS, RAPID_QUESTIONS, PROMPT_CARDS]) {
      expect(new Set(list.map((x) => x.id)).size).toBe(list.length);
    }
    for (const i of [...EMOJI_ITEMS, ...MOVIE_ITEMS]) {
      expect(i.answers.length).toBeGreaterThan(0);
      expect(i.clues.length).toBeGreaterThan(0);
    }
    for (const q of RAPID_QUESTIONS) expect(q.answers.length).toBeGreaterThan(0);
  });
  it('registers a module for every Phase 3 game', () => {
    expect(Object.keys(GAME_MODULES).sort()).toEqual([
      'emoji-quiz',
      'guess-the-movie',
      'rapid-fire',
      'spin-the-wheel',
      'truth-or-dare',
    ]);
  });
});

describe('normalizeAnswer', () => {
  it('ignores case, articles, punctuation and accents', () => {
    expect(normalizeAnswer('  The Lion  King! ')).toBe('lion king');
    expect(normalizeAnswer('Wall-E')).toBe('wall e');
    expect(normalizeAnswer('Pokémon')).toBe('pokemon');
  });
});

describe('quiz engine (emoji quiz)', () => {
  const start = (players = 2, rounds = 3) =>
    emojiQuiz.init({ ...base, players: P(players), settings: { rounds } });

  it('limits rounds and starts on player 1', () => {
    const s = start();
    expect(s.items).toHaveLength(3);
    expect(emojiQuiz.getActivePlayerId(s)).toBe('p1');
  });

  it('scores a correct typed answer for the active player', () => {
    let s = start();
    const item = currentItem(s);
    s = emojiQuiz.reduce(s, { type: 'answer', text: item.answers[0]!.toUpperCase() }, null, ctx());
    expect(s.resolved).toBe('correct');
    expect(s.scores.p1).toBe(1);
    expect(s.phase).toBe('revealed');
  });

  it('wrong answer scores nothing but can be overridden once', () => {
    let s = start();
    s = emojiQuiz.reduce(s, { type: 'answer', text: 'zzz nope' }, null, ctx());
    expect(s.resolved).toBe('wrong');
    expect(s.scores.p1).toBe(0);
    s = emojiQuiz.reduce(s, { type: 'judge', correct: true }, null, ctx());
    expect(s.scores.p1).toBe(1);
    expect(() => emojiQuiz.reduce(s, { type: 'judge', correct: true }, null, ctx())).toThrow(
      GameError,
    );
  });

  it('reveal + judge, then next passes the turn', () => {
    let s = start();
    s = emojiQuiz.reduce(s, { type: 'reveal' }, null, ctx());
    expect(() => emojiQuiz.reduce(s, { type: 'next' }, null, ctx())).toThrow(/Decide/);
    s = emojiQuiz.reduce(s, { type: 'judge', correct: false }, null, ctx());
    s = emojiQuiz.reduce(s, { type: 'next' }, null, ctx());
    expect(s.index).toBe(1);
    expect(emojiQuiz.getActivePlayerId(s)).toBe('p2');
  });

  it('rejects empty answers and actions in the wrong phase', () => {
    const s = start();
    expect(() => emojiQuiz.reduce(s, { type: 'answer', text: '  ' }, null, ctx())).toThrow(
      GameError,
    );
    expect(() => emojiQuiz.reduce(s, { type: 'next' }, null, ctx())).toThrow(GameError);
    expect(() => emojiQuiz.reduce(s, { type: 'clue' }, null, ctx())).toThrow(/No more clues/);
  });

  it('finishes after the last round with winners', () => {
    let s = start(1, 3);
    for (let i = 0; i < 3; i++) {
      s = emojiQuiz.reduce(s, { type: 'answer', text: currentItem(s).answers[0]! }, null, ctx());
      s = emojiQuiz.reduce(s, { type: 'next' }, null, ctx());
    }
    expect(emojiQuiz.isFinished(s)).toBe(true);
    expect(emojiQuiz.getResults(s)).toEqual({ scores: { p1: 3 }, winnerIds: ['p1'] });
  });

  it('is deterministic for the same seed', () => {
    const a = start();
    const b = start();
    expect(a.items.map((i) => i.id)).toEqual(b.items.map((i) => i.id));
  });

  it('rejects an invalid player count', () => {
    expect(() => emojiQuiz.init({ ...base, players: P(11), settings: { rounds: 3 } })).toThrow(
      GameError,
    );
  });
});

describe('guess the movie', () => {
  it('awards fewer points as clues are revealed', () => {
    let s = guessTheMovie.init({ ...base, players: P(1), settings: { rounds: 3 } });
    const item = currentItem(s);
    s = guessTheMovie.reduce(s, { type: 'clue' }, null, ctx());
    s = guessTheMovie.reduce(s, { type: 'clue' }, null, ctx());
    s = guessTheMovie.reduce(s, { type: 'answer', text: item.answers[0]! }, null, ctx());
    expect(s.pointsAwarded).toBe(item.clues.length - 3 + 1);
    expect(s.scores.p1).toBe(2);
  });
  it('first-clue answer gets full points', () => {
    let s = guessTheMovie.init({ ...base, players: P(1), settings: { rounds: 3 } });
    s = guessTheMovie.reduce(s, { type: 'answer', text: currentItem(s).answers[0]! }, null, ctx());
    expect(s.scores.p1).toBe(currentItem(s).clues.length);
  });
});

describe('rapid fire', () => {
  const start = (players = 2) =>
    rapidFire.init({ ...base, players: P(players), settings: { seconds: 30 } });

  it('only scores while the clock runs and ignores late taps', () => {
    let s = start();
    s = rapidFire.reduce(s, { type: 'start' }, null, ctx(1000));
    s = rapidFire.reduce(s, { type: 'correct' }, null, ctx(5000));
    s = rapidFire.reduce(s, { type: 'pass' }, null, ctx(6000));
    expect(s.scores.p1).toBe(1);
    expect(s.turnPassed).toBe(1);
    s = rapidFire.reduce(s, { type: 'correct' }, null, ctx(31_000)); // exactly at deadline
    expect(s.phase).toBe('turnOver');
    expect(s.scores.p1).toBe(1);
    s = rapidFire.reduce(s, { type: 'correct' }, null, ctx(32_000));
    expect(s.scores.p1).toBe(1);
  });

  it('timeUp is rejected early and accepted after the deadline', () => {
    let s = start();
    s = rapidFire.reduce(s, { type: 'start' }, null, ctx(0));
    expect(() => rapidFire.reduce(s, { type: 'timeUp' }, null, ctx(10_000))).toThrow(GameError);
    s = rapidFire.reduce(s, { type: 'timeUp' }, null, ctx(30_000));
    expect(s.phase).toBe('turnOver');
  });

  it('rotates players and finishes with a winner', () => {
    let s = start();
    s = rapidFire.reduce(s, { type: 'start' }, null, ctx(0));
    s = rapidFire.reduce(s, { type: 'correct' }, null, ctx(100));
    s = rapidFire.reduce(s, { type: 'timeUp' }, null, ctx(30_000));
    s = rapidFire.reduce(s, { type: 'next' }, null, ctx(30_001));
    expect(rapidFire.getActivePlayerId(s)).toBe('p2');
    s = rapidFire.reduce(s, { type: 'start' }, null, ctx(40_000));
    s = rapidFire.reduce(s, { type: 'timeUp' }, null, ctx(70_000));
    s = rapidFire.reduce(s, { type: 'next' }, null, ctx(70_001));
    expect(rapidFire.isFinished(s)).toBe(true);
    expect(rapidFire.getResults(s).winnerIds).toEqual(['p1']);
  });

  it('keeps drawing questions after the deck is exhausted', () => {
    let s = start(1);
    s = rapidFire.reduce(s, { type: 'start' }, null, ctx(0));
    for (let i = 0; i < RAPID_QUESTIONS.length + 5; i++) {
      s = rapidFire.reduce(s, { type: 'pass' }, null, ctx(1));
    }
    expect(s.deck[s.pos]).toBeDefined();
  });
});

describe('spin the wheel', () => {
  it('builds options from presets, players and custom text', () => {
    const mk = (
      settings: { preset: 'players' | 'challenges' | 'yesno' | 'custom'; custom: string },
      n = 3,
    ) => spinTheWheel.init({ ...base, players: P(n), settings });
    expect(mk({ preset: 'players', custom: '' }).options).toEqual([
      'Player 1',
      'Player 2',
      'Player 3',
    ]);
    expect(mk({ preset: 'custom', custom: 'a, b\nc,,a' }).options).toEqual(['a', 'b', 'c']);
    expect(mk({ preset: 'yesno', custom: '' }).options.length).toBeGreaterThan(1);
  });

  it('rejects too few options (single player on "players" preset)', () => {
    expect(() =>
      spinTheWheel.init({ ...base, players: P(1), settings: { preset: 'players', custom: '' } }),
    ).toThrow(GameError);
    expect(() =>
      spinTheWheel.init({
        ...base,
        players: P(1),
        settings: { preset: 'custom', custom: 'only one' },
      }),
    ).toThrow(GameError);
  });

  it('spins deterministically within range and records history', () => {
    const init = () =>
      spinTheWheel.init({ ...base, players: P(2), settings: { preset: 'yesno', custom: '' } });
    const a = spinTheWheel.reduce(init(), { type: 'spin' }, null, ctx());
    const b = spinTheWheel.reduce(init(), { type: 'spin' }, null, ctx());
    expect(a.resultIndex).toBe(b.resultIndex);
    expect(a.resultIndex).toBeGreaterThanOrEqual(0);
    expect(a.resultIndex).toBeLessThan(a.options.length);
    expect(a.spinCount).toBe(1);
    expect(a.history).toEqual([a.options[a.resultIndex!]]);
  });

  it('setOptions validates and parseOptions caps length', () => {
    const s = spinTheWheel.init({
      ...base,
      players: P(2),
      settings: { preset: 'yesno', custom: '' },
    });
    expect(() =>
      spinTheWheel.reduce(s, { type: 'setOptions', options: ['x'] }, null, ctx()),
    ).toThrow(GameError);
    expect(parseOptions('x'.repeat(100))[0]).toHaveLength(40);
    expect(
      spinTheWheel.reduce(s, { type: 'setOptions', options: ['a', 'b'] }, null, ctx()).options,
    ).toEqual(['a', 'b']);
  });
});

describe('truth or dare', () => {
  const start = (level: 'kids' | 'family' = 'family', rounds = 1, n = 2) =>
    truthOrDare.init({ ...base, players: P(n), settings: { level, rounds } });

  it('kids level only ever draws kids cards', () => {
    let s = start('kids', 10);
    for (let i = 0; i < 40; i++) {
      s = truthOrDare.reduce(s, { type: 'choose', kind: i % 2 ? 'truth' : 'dare' }, null, ctx());
      expect(s.card!.level).toBe('kids');
      s = truthOrDare.reduce(s, { type: 'skip' }, null, ctx());
      if (s.phase === 'finished') break;
    }
  });

  it('every card can be skipped without penalty and turns rotate', () => {
    let s = start();
    s = truthOrDare.reduce(s, { type: 'choose', kind: 'truth' }, null, ctx());
    expect(s.card!.kind).toBe('truth');
    s = truthOrDare.reduce(s, { type: 'skip' }, null, ctx());
    expect(s.skipped.p1).toBe(1);
    expect(s.completed.p1).toBe(0);
    expect(truthOrDare.getActivePlayerId(s)).toBe('p2');
  });

  it('counts completed cards and finishes after the configured rounds', () => {
    let s = start('family', 1);
    for (const kind of ['truth', 'dare'] as const) {
      s = truthOrDare.reduce(s, { type: 'choose', kind }, null, ctx());
      s = truthOrDare.reduce(s, { type: 'done' }, null, ctx());
    }
    expect(truthOrDare.isFinished(s)).toBe(true);
    expect(truthOrDare.getResults(s)).toEqual({ scores: { p1: 1, p2: 1 }, winnerIds: [] });
  });

  it('rejects out-of-order actions and allows ending early', () => {
    const s = start();
    expect(() => truthOrDare.reduce(s, { type: 'done' }, null, ctx())).toThrow(GameError);
    expect(truthOrDare.isFinished(truthOrDare.reduce(s, { type: 'end' }, null, ctx()))).toBe(true);
  });

  it('needs at least two players', () => {
    expect(() => start('family', 1, 1)).toThrow(GameError);
  });
});

describe('Guess the Movie (Telugu films)', () => {
  it('has exactly 18 movies, each with 4 clues that never give the title away early', () => {
    expect(MOVIE_ITEMS).toHaveLength(18);
    for (const item of MOVIE_ITEMS) {
      expect(item.clues).toHaveLength(4);
      expect(item.category).toBe('Telugu movie');
      const title = normalizeAnswer(item.reveal);
      for (const clue of item.clues.slice(0, 2)) {
        expect(normalizeAnswer(clue)).not.toContain(title);
      }
    }
  });
  it('accepts the English title, a common spelling and the Telugu title', () => {
    const bahu = MOVIE_ITEMS.find((i) => i.id === 'baahubali')!;
    const ok = (g: string) => bahu.answers.some((a) => normalizeAnswer(a) === normalizeAnswer(g));
    expect(ok('baahubali')).toBe(true);
    expect(ok('BAHUBALI!')).toBe(true);
    expect(ok('బాహుబలి')).toBe(true);
    expect(ok('Titanic')).toBe(false);
  });
  it('every film accepts its own title and a Telugu-script answer', () => {
    for (const item of MOVIE_ITEMS) {
      expect(item.answers.map(normalizeAnswer)).toContain(normalizeAnswer(item.reveal));
      expect(item.answers.some((a) => /[\u0C00-\u0C7F]/.test(a))).toBe(true);
    }
  });
});

describe('Emoji Quiz includes Telugu movies', () => {
  it('has at least 12 Telugu movies, each answerable in English and Telugu', () => {
    const telugu = EMOJI_ITEMS.filter((i) => i.category === 'Telugu movie');
    expect(telugu.length).toBeGreaterThanOrEqual(12);
    for (const item of telugu) {
      expect(item.answers.some((a) => /[\u0C00-\u0C7F]/.test(a))).toBe(true);
      expect(item.clues[0]).toMatch(/\p{Extended_Pictographic}/u);
    }
  });
});
