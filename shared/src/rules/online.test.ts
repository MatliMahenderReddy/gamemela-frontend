import { describe, expect, it } from 'vitest';
import {
  GameError,
  ONLINE_GAME_MODULES,
  dumbCharades,
  ticTacToe,
  whoKnowsMeBest,
  wouldYouRather,
  type Player,
} from './index';

const P = (n: number): Player[] =>
  Array.from({ length: n }, (_, i) => ({ id: `p${i + 1}`, nickname: `P${i + 1}` }));
const setup = <S>(players: Player[], settings: S, seed = 3, now = 0) => ({
  players,
  settings,
  seed,
  now,
});
const ctx = (now = 0) => ({ now });
const throwsCode = (fn: () => unknown) => {
  try {
    fn();
  } catch (e) {
    return e instanceof GameError ? e.code : 'OTHER';
  }
  return 'NONE';
};

describe('every online module', () => {
  it('has a schema, defaults that parse, and sane player limits', () => {
    for (const [slug, m] of Object.entries(ONLINE_GAME_MODULES)) {
      expect(m.slug).toBe(slug);
      expect(m.settingsSchema.safeParse(m.defaultSettings).success, slug).toBe(true);
      expect(m.minPlayers).toBeLessThanOrEqual(m.maxPlayers);
      expect(m.actionSchema.safeParse({ type: 'definitely-not-real' }).success).toBe(false);
    }
  });
  it('refuses actions without an identified, seated player', () => {
    const s = wouldYouRather.init(setup(P(2), { rounds: 3, seconds: 20 }));
    expect(
      throwsCode(() => wouldYouRather.reduce(s, { type: 'vote', choice: 'a' }, null, ctx())),
    ).toBe('NO_PLAYER');
    expect(
      throwsCode(() => wouldYouRather.reduce(s, { type: 'vote', choice: 'a' }, 'intruder', ctx())),
    ).toBe('NOT_IN_GAME');
  });
});

describe('tic tac toe', () => {
  const start = () => ticTacToe.init(setup(P(2), {}));
  const other = (s: ReturnType<typeof start>, id: string) => s.players.find((p) => p.id !== id)!.id;

  it('needs exactly two players', () => {
    expect(throwsCode(() => ticTacToe.init(setup(P(3), {})))).toBe('PLAYER_COUNT');
  });

  it('enforces turns, occupied cells and bounds', () => {
    let s = start();
    const first = s.turnId;
    const second = other(s, first);
    expect(throwsCode(() => ticTacToe.reduce(s, { type: 'place', cell: 0 }, second, ctx()))).toBe(
      'NOT_YOUR_TURN',
    );
    s = ticTacToe.reduce(s, { type: 'place', cell: 4 }, first, ctx());
    expect(throwsCode(() => ticTacToe.reduce(s, { type: 'place', cell: 4 }, second, ctx()))).toBe(
      'CELL_TAKEN',
    );
    expect(ticTacToe.actionSchema.safeParse({ type: 'place', cell: 9 }).success).toBe(false);
    expect(ticTacToe.actionSchema.safeParse({ type: 'place', cell: 1.5 }).success).toBe(false);
  });

  it('detects a win and ends the game', () => {
    let s = start();
    const a = s.turnId;
    const b = other(s, a);
    for (const [who, cell] of [
      [a, 0],
      [b, 3],
      [a, 1],
      [b, 4],
      [a, 2],
    ] as const) {
      s = ticTacToe.reduce(s, { type: 'place', cell }, who, ctx());
    }
    expect(s.phase).toBe('finished');
    expect(s.winnerId).toBe(a);
    expect(s.line).toEqual([0, 1, 2]);
    expect(ticTacToe.getResults(s)).toEqual({ scores: { [a]: 1, [b]: 0 }, winnerIds: [a] });
    expect(throwsCode(() => ticTacToe.reduce(s, { type: 'place', cell: 8 }, b, ctx()))).toBe(
      'GAME_OVER',
    );
  });

  it('detects a draw', () => {
    let s = start();
    const a = s.turnId;
    const b = other(s, a);
    // X O X / X O O / O X X  (a = X)
    const moves = [0, 1, 2, 4, 3, 5, 7, 6, 8];
    moves.forEach((cell, i) => {
      s = ticTacToe.reduce(s, { type: 'place', cell }, i % 2 === 0 ? a : b, ctx());
    });
    expect(s.draw).toBe(true);
    expect(s.winnerId).toBeNull();
    expect(ticTacToe.getResults(s).winnerIds).toEqual([]);
  });

  it('resigning hands the win to the opponent, even out of turn', () => {
    let s = start();
    const a = s.turnId;
    const b = other(s, a);
    s = ticTacToe.reduce(s, { type: 'resign' }, b, ctx());
    expect(s.winnerId).toBe(a);
    expect(s.resigned).toBe(b);
  });
});

describe('would you rather', () => {
  const settings = { rounds: 3, seconds: 20 };
  const start = (n = 3) => wouldYouRather.init(setup(P(n), settings, 3, 1000));

  it('hides votes until everyone has voted, then reveals', () => {
    let s = start();
    s = wouldYouRather.reduce(s, { type: 'vote', choice: 'a' }, 'p1', ctx(1100));
    const peek = wouldYouRather.getPublicView(s, 'p2');
    expect(peek.voted).toEqual(['p1']);
    expect(peek.myVote).toBeNull();
    expect(peek.tally).toBeNull();
    expect(JSON.stringify(peek)).not.toContain('"choice"');
    expect(wouldYouRather.getPublicView(s, 'p1').myVote).toBe('a');

    s = wouldYouRather.reduce(s, { type: 'vote', choice: 'b' }, 'p2', ctx(1200));
    s = wouldYouRather.reduce(s, { type: 'vote', choice: 'a' }, 'p3', ctx(1300));
    expect(s.phase).toBe('reveal');
    expect(wouldYouRather.getPublicView(s, 'p2').tally).toEqual({
      a: ['p1', 'p3'],
      b: ['p2'],
      none: [],
    });
  });

  it('rejects double votes and votes after the reveal', () => {
    let s = start(2);
    s = wouldYouRather.reduce(s, { type: 'vote', choice: 'a' }, 'p1', ctx(1100));
    expect(
      throwsCode(() => wouldYouRather.reduce(s, { type: 'vote', choice: 'b' }, 'p1', ctx(1100))),
    ).toBe('ALREADY_VOTED');
    s = wouldYouRather.reduce(s, { type: 'vote', choice: 'b' }, 'p2', ctx(1100));
    expect(
      throwsCode(() => wouldYouRather.reduce(s, { type: 'vote', choice: 'a' }, 'p1', ctx(1100))),
    ).toBe('BAD_PHASE');
  });

  it('the server timer forces the reveal and counts non-voters as abstaining', () => {
    let s = start();
    s = wouldYouRather.reduce(s, { type: 'vote', choice: 'a' }, 'p1', ctx(1100));
    expect(wouldYouRather.getDeadline(s)).toBe(21_000);
    expect(wouldYouRather.onTimeout(s, ctx(20_999))).toBe(s);
    s = wouldYouRather.onTimeout(s, ctx(21_000));
    expect(s.phase).toBe('reveal');
    expect(wouldYouRather.getPublicView(s, 'p1').tally!.none).toEqual(['p2', 'p3']);
    expect(wouldYouRather.getDeadline(s)).toBeNull();
  });

  it('next is idempotent for duplicates and ignores stale rounds; game finishes', () => {
    let s = start(2);
    for (let round = 0; round < 3; round++) {
      s = wouldYouRather.reduce(s, { type: 'vote', choice: 'a' }, 'p1', ctx(2000));
      s = wouldYouRather.reduce(s, { type: 'vote', choice: 'a' }, 'p2', ctx(2000));
      s = wouldYouRather.reduce(s, { type: 'next', round }, 'p1', ctx(3000));
      const again = wouldYouRather.reduce(s, { type: 'next', round }, 'p2', ctx(3000)); // duplicate
      expect(again).toBe(s);
    }
    expect(wouldYouRather.isFinished(s)).toBe(true);
    expect(wouldYouRather.getResults(s)).toEqual({ scores: {}, winnerIds: [] });
  });
});

describe('who knows me best', () => {
  const settings = { seconds: 30, perPlayer: 1 };
  const start = (n = 3) => whoKnowsMeBest.init(setup(P(n), settings, 11, 0));
  const subject = (s: ReturnType<typeof start>) => s.order[s.turn]!;
  const others = (s: ReturnType<typeof start>) =>
    s.players.map((p) => p.id).filter((id) => id !== subject(s));

  it('needs at least three players and gives each one a turn as subject', () => {
    expect(throwsCode(() => start(2))).toBe('PLAYER_COUNT');
    const s = start(4);
    expect([...s.order].sort()).toEqual(['p1', 'p2', 'p3', 'p4']);
    expect(s.questions).toHaveLength(4);
  });

  it('keeps the subject answer and guesses secret until the reveal', () => {
    let s = start();
    const [g1, g2] = others(s) as [string, string];
    expect(
      throwsCode(() => whoKnowsMeBest.reduce(s, { type: 'answer', option: 1 }, g1, ctx(1))),
    ).toBe('NOT_SUBJECT');
    expect(
      throwsCode(() => whoKnowsMeBest.reduce(s, { type: 'guess', option: 1 }, g1, ctx(1))),
    ).toBe('BAD_PHASE');
    s = whoKnowsMeBest.reduce(s, { type: 'answer', option: 2 }, subject(s), ctx(1000));
    expect(s.phase).toBe('guessing');

    expect(whoKnowsMeBest.getPublicView(s, g1).answer).toBeNull();
    expect(whoKnowsMeBest.getPublicView(s, subject(s)).answer).toBe(2);

    s = whoKnowsMeBest.reduce(s, { type: 'guess', option: 2 }, g1, ctx(2000));
    const peek = whoKnowsMeBest.getPublicView(s, g2);
    expect(peek.guessed).toEqual([g1]);
    expect(peek.guesses).toBeNull();
    expect(peek.answer).toBeNull();
    expect(
      throwsCode(() => whoKnowsMeBest.reduce(s, { type: 'guess', option: 0 }, g1, ctx(2000))),
    ).toBe('ALREADY_GUESSED');
    expect(
      throwsCode(() =>
        whoKnowsMeBest.reduce(s, { type: 'guess', option: 0 }, subject(s), ctx(2000)),
      ),
    ).toBe('IS_SUBJECT');

    s = whoKnowsMeBest.reduce(s, { type: 'guess', option: 0 }, g2, ctx(3000));
    expect(s.phase).toBe('reveal');
    const v = whoKnowsMeBest.getPublicView(s, g2);
    expect(v.answer).toBe(2);
    expect(v.correctIds).toEqual([g1]);
    expect(s.scores[g1]).toBe(1);
    expect(s.scores[g2]).toBe(0);
  });

  it('timers: a silent subject skips the round, silent guessers just miss out', () => {
    let s = start();
    expect(whoKnowsMeBest.getDeadline(s)).toBe(45_000);
    s = whoKnowsMeBest.onTimeout(s, ctx(45_000));
    expect(s.phase).toBe('reveal');
    expect(Object.values(s.scores).every((v) => v === 0)).toBe(true);

    s = whoKnowsMeBest.reduce(s, { type: 'next', turn: 0 }, 'p1', ctx(46_000));
    expect(s.turn).toBe(1);
    s = whoKnowsMeBest.reduce(s, { type: 'answer', option: 0 }, subject(s), ctx(47_000));
    const [g1] = others(s) as [string];
    s = whoKnowsMeBest.reduce(s, { type: 'guess', option: 0 }, g1, ctx(48_000));
    expect(whoKnowsMeBest.onTimeout(s, ctx(70_000))).toBe(s); // not yet (deadline 77_000)
    s = whoKnowsMeBest.onTimeout(s, ctx(77_000));
    expect(s.phase).toBe('reveal');
    expect(s.scores[g1]).toBe(1);
  });

  it('plays through to a ranked finish; duplicate next is ignored', () => {
    let s = start();
    for (let t = 0; t < 3; t++) {
      s = whoKnowsMeBest.reduce(s, { type: 'answer', option: 1 }, subject(s), ctx(100));
      for (const id of others(s))
        s = whoKnowsMeBest.reduce(s, { type: 'guess', option: 1 }, id, ctx(100));
      s = whoKnowsMeBest.reduce(s, { type: 'next', turn: t }, 'p1', ctx(100));
      expect(whoKnowsMeBest.reduce(s, { type: 'next', turn: t }, 'p2', ctx(100))).toBe(s);
    }
    expect(whoKnowsMeBest.isFinished(s)).toBe(true);
    const r = whoKnowsMeBest.getResults(s);
    expect(Object.values(r.scores)).toEqual([2, 2, 2]);
    expect(r.winnerIds).toHaveLength(3);
  });

  it('rejects out-of-range options in the schema', () => {
    expect(whoKnowsMeBest.actionSchema.safeParse({ type: 'guess', option: 4 }).success).toBe(false);
    expect(whoKnowsMeBest.actionSchema.safeParse({ type: 'guess', option: -1 }).success).toBe(
      false,
    );
  });
});

describe('dumb charades', () => {
  const settings = { rounds: 1, seconds: 60 };
  const start = (n = 3) => dumbCharades.init(setup(P(n), settings, 5, 0));
  const actor = (s: ReturnType<typeof start>) => s.players[s.turn % s.players.length]!.id;

  it('only the actor ever sees the secret title while acting', () => {
    let s = start();
    const a = actor(s);
    const guesser = s.players.find((p) => p.id !== a)!.id;
    const title = s.items[0]!.text;

    for (const id of s.players.map((p) => p.id)) {
      expect(JSON.stringify(dumbCharades.getPublicView(s, id))).not.toContain(title); // ready phase
    }
    expect(throwsCode(() => dumbCharades.reduce(s, { type: 'start' }, guesser, ctx(0)))).toBe(
      'NOT_ACTOR',
    );
    s = dumbCharades.reduce(s, { type: 'start' }, a, ctx(1000));
    expect(dumbCharades.getPublicView(s, a).title).toBe(title);
    const spec = dumbCharades.getPublicView(s, guesser);
    expect(spec.title).toBeNull();
    expect(JSON.stringify(spec)).not.toContain(title);
    expect(spec.category).toBe(s.items[0]!.category);
    expect(spec.wordCount).toBe(title.split(/\s+/).length);
  });

  it('awards the actor and the guesser, then reveals the title to everyone', () => {
    let s = start();
    const a = actor(s);
    const g = s.players.find((p) => p.id !== a)!.id;
    s = dumbCharades.reduce(s, { type: 'start' }, a, ctx(0));
    expect(
      throwsCode(() => dumbCharades.reduce(s, { type: 'guessed', guesserId: a }, a, ctx(1))),
    ).toBe('BAD_GUESSER');
    expect(
      throwsCode(() => dumbCharades.reduce(s, { type: 'guessed', guesserId: 'nobody' }, a, ctx(1))),
    ).toBe('BAD_GUESSER');
    expect(
      throwsCode(() => dumbCharades.reduce(s, { type: 'guessed', guesserId: g }, g, ctx(1))),
    ).toBe('NOT_ACTOR');
    s = dumbCharades.reduce(s, { type: 'guessed', guesserId: g }, a, ctx(5000));
    expect(s.scores[a]).toBe(1);
    expect(s.scores[g]).toBe(1);
    expect(dumbCharades.getPublicView(s, g).title).toBe(s.items[0]!.text);
  });

  it('timer ends the turn with no points; skip also scores nothing', () => {
    let s = start();
    const a = actor(s);
    s = dumbCharades.reduce(s, { type: 'start' }, a, ctx(1000));
    expect(dumbCharades.getDeadline(s)).toBe(61_000);
    expect(dumbCharades.onTimeout(s, ctx(60_999))).toBe(s);
    const t = dumbCharades.onTimeout(s, ctx(61_000));
    expect(t.phase).toBe('result');
    expect(t.outcome).toBe('timeout');
    expect(Object.values(t.scores).every((v) => v === 0)).toBe(true);
    const sk = dumbCharades.reduce(s, { type: 'skip' }, a, ctx(2000));
    expect(sk.outcome).toBe('skipped');
  });

  it('rotates actors, ignores stale next, and finishes after every turn', () => {
    let s = start();
    const seen: string[] = [];
    for (let t = 0; t < 3; t++) {
      seen.push(actor(s));
      s = dumbCharades.reduce(s, { type: 'start' }, actor(s), ctx(0));
      s = dumbCharades.reduce(s, { type: 'skip' }, actor(s), ctx(0));
      s = dumbCharades.reduce(s, { type: 'next', turn: t }, 'p1', ctx(0));
      expect(dumbCharades.reduce(s, { type: 'next', turn: t }, 'p2', ctx(0))).toBe(s);
    }
    expect(seen).toEqual(['p1', 'p2', 'p3']);
    expect(dumbCharades.isFinished(s)).toBe(true);
    expect(dumbCharades.getPublicView(s, 'p1').title).toBeNull();
  });
});
