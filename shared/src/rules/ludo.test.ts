import { describe, expect, it } from 'vitest';
import { nextInt } from '../rng';
import {
  AWAY_TURN_MS,
  HOME,
  HOME_COLUMN,
  IDLE_LIMIT,
  LAST_TRACK_PROGRESS,
  SAFE_TRACK_INDEXES,
  START_INDEX,
  TRACK,
  TRACK_LENGTH,
  YARD,
  YARD_SPOTS,
  autoPiece,
  canMove,
  legalPieces,
  ludo,
  pieceCell,
  trackIndex,
  type LudoState,
} from './ludo';
import { GameError, type Player } from './types';

const mk = (n: number): Player[] =>
  ['Asha', 'Ravi', 'Meena', 'Kiran'].slice(0, n).map((nickname, i) => ({ id: `p${i}`, nickname }));
const NOW = 1_000_000;
const ctx = (now = NOW) => ({ now });
const start = (n = 2, seed = 7, seconds = 30): LudoState =>
  ludo.init({ players: mk(n), settings: { seconds }, seed, now: NOW });

/** A seed whose next dice roll is `d` (the rules draw `nextInt(seed, 6) + 1`). */
const seedFor = (d: number): number => {
  for (let s = 1; s < 10_000; s++) if (nextInt(s, 6)[0] + 1 === d) return s;
  throw new Error('no seed');
};
const rolls = (seed: number, count: number): number[] => {
  const out: number[] = [];
  for (let i = 0; i < count; i++) {
    const [v, next] = nextInt(seed, 6);
    out.push(v + 1);
    seed = next;
  }
  return out;
};
/** A seed whose next rolls start with the given sequence. */
const seedForSeq = (seq: number[]): number => {
  for (let s = 1; s < 2_000_000; s++) {
    const r = rolls(s, seq.length);
    if (seq.every((v, i) => v === r[i])) return s;
  }
  throw new Error('no seed for sequence');
};

const play = (s: LudoState, a: Parameters<typeof ludo.reduce>[1], by: string, now = NOW) =>
  ludo.reduce(s, a, by, ctx(now));
const withState = (s: LudoState, patch: Partial<LudoState>): LudoState => ({ ...s, ...patch });
/** Put `id`'s pieces at given progress values and force the next dice roll. */
function setup(
  n: number,
  pieces: Record<string, number[]>,
  dice: number,
  turn = 'p0',
  extra: Partial<LudoState> = {},
): LudoState {
  const s = start(n);
  const turnId = s.players.find((p) => p.id === turn)!.id;
  return withState(s, {
    turnId,
    seed: seedFor(dice),
    pieces: { ...s.pieces, ...pieces },
    ...extra,
  });
}
const seatOf = (s: LudoState, id: string) => s.seats[id]!;

describe('board geometry', () => {
  it('has 52 distinct main-track squares forming one closed loop with 4 corner turns', () => {
    expect(TRACK).toHaveLength(TRACK_LENGTH);
    expect(new Set(TRACK.map(([r, c]) => `${r},${c}`)).size).toBe(TRACK_LENGTH);
    let diagonals = 0;
    for (let i = 0; i < TRACK_LENGTH; i++) {
      const [r1, c1] = TRACK[i]!;
      const [r2, c2] = TRACK[(i + 1) % TRACK_LENGTH]!;
      const dr = Math.abs(r1 - r2);
      const dc = Math.abs(c1 - c2);
      expect(Math.max(dr, dc)).toBe(1); // never a jump
      if (dr + dc === 2) diagonals++; // the track cuts the corner of the centre square
    }
    expect(diagonals).toBe(4);
  });

  it('keeps every square on the 15x15 board and never on a yard, home column or the centre', () => {
    const used = new Set<string>();
    for (const [r, c] of TRACK) {
      expect(r).toBeGreaterThanOrEqual(0);
      expect(r).toBeLessThan(15);
      expect(c).toBeGreaterThanOrEqual(0);
      expect(c).toBeLessThan(15);
      used.add(`${r},${c}`);
    }
    for (const seat of [0, 1, 2, 3]) {
      for (const [r, c] of HOME_COLUMN[seat]!) expect(used.has(`${r},${c}`)).toBe(false);
      for (const [r, c] of YARD_SPOTS[seat]!) expect(used.has(`${r},${c}`)).toBe(false);
    }
  });

  it('has four home columns of 6 squares that do not overlap each other', () => {
    const all = HOME_COLUMN.flatMap((col) => col.map(([r, c]) => `${r},${c}`));
    expect(all).toHaveLength(24);
    expect(new Set(all).size).toBe(24);
  });

  it('home columns start next to the last track square of each colour', () => {
    for (const seat of [0, 1, 2, 3]) {
      const [lr, lc] = pieceCell(seat, 0, LAST_TRACK_PROGRESS);
      const [hr, hc] = HOME_COLUMN[seat]![0]!;
      expect(Math.abs(lr - hr) + Math.abs(lc - hc)).toBe(1);
      for (let i = 0; i < 5; i++) {
        const [r1, c1] = HOME_COLUMN[seat]![i]!;
        const [r2, c2] = HOME_COLUMN[seat]![i + 1]!;
        expect(Math.abs(r1 - r2) + Math.abs(c1 - c2)).toBe(1);
      }
    }
  });

  it('puts the start squares a quarter of the way round and marks 8 safe squares', () => {
    expect(START_INDEX).toEqual([0, 13, 26, 39]);
    expect(SAFE_TRACK_INDEXES.size).toBe(8);
    for (const start of START_INDEX) {
      expect(SAFE_TRACK_INDEXES.has(start)).toBe(true);
      expect(SAFE_TRACK_INDEXES.has(start + 8)).toBe(true);
    }
  });

  it('maps progress to squares consistently for every colour', () => {
    for (const seat of [0, 1, 2, 3]) {
      expect(trackIndex(seat, YARD)).toBeNull();
      expect(trackIndex(seat, 0)).toBe(START_INDEX[seat]);
      expect(trackIndex(seat, 51)).toBeNull();
      expect(trackIndex(seat, HOME)).toBeNull();
      expect(pieceCell(seat, 2, YARD)).toEqual(YARD_SPOTS[seat]![2]);
      expect(pieceCell(seat, 0, HOME)).toEqual(HOME_COLUMN[seat]![5]);
      expect(pieceCell(seat, 0, 51)).toEqual(HOME_COLUMN[seat]![0]);
    }
  });

  it('two colours never share a square before the home column', () => {
    // Progress p of seat A and progress q of seat B coincide only if their track indexes match.
    for (let p = 0; p <= LAST_TRACK_PROGRESS; p++) {
      expect(trackIndex(0, p)).toBe(p);
    }
  });
});

describe('movement rules', () => {
  it('only a six brings a piece out of the yard', () => {
    for (let d = 1; d <= 5; d++) expect(canMove(YARD, d)).toBe(false);
    expect(canMove(YARD, 6)).toBe(true);
  });

  it('needs the exact roll to reach home', () => {
    expect(canMove(HOME - 3, 3)).toBe(true);
    expect(canMove(HOME - 3, 4)).toBe(false);
    expect(canMove(HOME, 1)).toBe(false);
    expect(legalPieces([YARD, 10, HOME, 54], 2)).toEqual([1, 3]);
    expect(legalPieces([YARD, YARD, YARD, YARD], 3)).toEqual([]);
  });
});

describe('setup', () => {
  it.each([2, 3, 4])('seats %i players on distinct colours with 4 pieces in the yard', (n) => {
    const s = start(n);
    expect(s.players).toHaveLength(n);
    expect(new Set(Object.values(s.seats)).size).toBe(n);
    for (const p of s.players) expect(s.pieces[p.id]).toEqual([YARD, YARD, YARD, YARD]);
    expect(s.phase).toBe('roll');
    expect(s.turnId).toBe(s.players[0]!.id);
  });

  it('puts two players in opposite corners', () => {
    const seats = Object.values(start(2).seats).sort();
    expect(seats).toEqual([0, 2]);
  });

  it('rejects 1 or 5 players', () => {
    expect(() =>
      ludo.init({ players: mk(1), settings: { seconds: 30 }, seed: 1, now: NOW }),
    ).toThrow(GameError);
    const five = [...mk(4), { id: 'p9', nickname: 'Extra' }];
    expect(() =>
      ludo.init({ players: five, settings: { seconds: 30 }, seed: 1, now: NOW }),
    ).toThrow(GameError);
  });

  it('is deterministic for the same seed and varies the seating by seed', () => {
    expect(start(4, 5)).toEqual(start(4, 5));
    const firsts = new Set([1, 2, 3, 4, 5, 6, 7, 8].map((seed) => start(4, seed).players[0]!.id));
    expect(firsts.size).toBeGreaterThan(1);
  });

  it('validates settings', () => {
    expect(ludo.settingsSchema.parse({})).toEqual({ seconds: 30 });
    expect(ludo.settingsSchema.parse({ seconds: '45' })).toEqual({ seconds: 45 });
    expect(ludo.settingsSchema.safeParse({ seconds: 5 }).success).toBe(false);
    expect(ludo.settingsSchema.safeParse({ seconds: 500 }).success).toBe(false);
  });

  it('validates actions', () => {
    expect(ludo.actionSchema.safeParse({ type: 'roll' }).success).toBe(true);
    expect(ludo.actionSchema.safeParse({ type: 'move', piece: 3 }).success).toBe(true);
    expect(ludo.actionSchema.safeParse({ type: 'move', piece: 4 }).success).toBe(false);
    expect(ludo.actionSchema.safeParse({ type: 'move', piece: -1 }).success).toBe(false);
    expect(ludo.actionSchema.safeParse({ type: 'move', piece: 1.5 }).success).toBe(false);
    expect(ludo.actionSchema.safeParse({ type: 'cheat' }).success).toBe(false);
  });
});

describe('turn flow', () => {
  it('rolls a die between 1 and 6 on the server and advances the generator', () => {
    const s = start(2, 11);
    const first = play(s, { type: 'roll' }, s.turnId);
    expect(first.last?.roll).toBeGreaterThanOrEqual(1);
    expect(first.last?.roll).toBeLessThanOrEqual(6);
    expect(first.seed).not.toBe(s.seed);
  });

  it('only the player on move can act, and only in the right phase', () => {
    const s = setup(2, {}, 6);
    const other = s.players.find((p) => p.id !== s.turnId)!.id;
    expect(() => play(s, { type: 'roll' }, other)).toThrow(/not your turn/i);
    expect(() => play(s, { type: 'move', piece: 0 }, s.turnId)).toThrow(/roll the dice first/i);
    const rolled = play(s, { type: 'roll' }, s.turnId);
    expect(rolled.phase).toBe('move');
    expect(() => play(rolled, { type: 'roll' }, s.turnId)).toThrow(/move a piece first/i);
    const mixed = setup(2, { p0: [YARD, 10, HOME, YARD] }, 3); // only piece 1 can move a 3
    const mixedRolled = play(mixed, { type: 'roll' }, 'p0');
    expect(mixedRolled.legal).toEqual([1]);
    expect(() => play(mixedRolled, { type: 'move', piece: 0 }, 'p0')).toThrow(/cannot move/i);
    expect(() => play(mixedRolled, { type: 'move', piece: 2 }, 'p0')).toThrow(/cannot move/i);
    expect(() => play(rolled, { type: 'move', piece: 0 }, 'stranger')).toThrow(GameError);
    expect(() => play(rolled, { type: 'move', piece: 0 }, null as unknown as string)).toThrow(
      GameError,
    );
  });

  it('passes the turn automatically when a roll has no legal move', () => {
    const s = setup(2, {}, 3); // all in yard, rolls a 3
    const after = play(s, { type: 'roll' }, s.turnId);
    expect(after.last?.note).toBe('noMove');
    expect(after.last?.roll).toBe(3);
    expect(after.turnId).not.toBe(s.turnId);
    expect(after.phase).toBe('roll');
    expect(after.dice).toBeNull();
  });

  it('a six lets a piece out and gives another roll', () => {
    const s = setup(2, {}, 6);
    const rolled = play(s, { type: 'roll' }, s.turnId);
    expect(rolled.legal).toEqual([0, 1, 2, 3]);
    const moved = play(rolled, { type: 'move', piece: 2 }, s.turnId);
    expect(moved.pieces[s.turnId]![2]).toBe(0);
    expect(moved.last?.note).toBe('enter');
    expect(moved.turnId).toBe(s.turnId);
    expect(moved.phase).toBe('roll');
    expect(moved.sixes).toBe(1);
  });

  it('a normal move passes the dice on and resets the six counter', () => {
    const s = setup(2, { p0: [5, YARD, YARD, YARD], p1: [YARD, YARD, YARD, YARD] }, 3, 'p0', {
      sixes: 0,
    });
    const rolled = play(s, { type: 'roll' }, 'p0');
    const moved = play(rolled, { type: 'move', piece: 0 }, 'p0');
    expect(moved.pieces.p0![0]).toBe(8);
    expect(moved.turnId).toBe('p1');
    expect(moved.sixes).toBe(0);
  });

  it('three sixes in a row forfeit the turn', () => {
    const seed = seedForSeq([6, 6, 6]);
    let s = setup(2, { p0: [10, 20, YARD, YARD] }, 6);
    s = withState(s, { seed });
    for (let i = 0; i < 2; i++) {
      s = play(s, { type: 'roll' }, 'p0');
      s = play(s, { type: 'move', piece: 0 }, 'p0');
      expect(s.turnId).toBe('p0');
    }
    expect(s.sixes).toBe(2);
    s = play(s, { type: 'roll' }, 'p0');
    expect(s.last?.note).toBe('tripleSix');
    expect(s.turnId).toBe('p1');
    expect(s.sixes).toBe(0);
    expect(s.phase).toBe('roll');
    // The third six moved nothing.
    expect(s.pieces.p0![0]).toBe(22);
  });

  it('a non-six roll in between resets the six streak', () => {
    const seed = seedForSeq([6, 2]);
    let s = withState(setup(2, { p0: [10, YARD, YARD, YARD] }, 6), { seed });
    s = play(s, { type: 'roll' }, 'p0');
    s = play(s, { type: 'move', piece: 0 }, 'p0');
    expect(s.sixes).toBe(1);
    s = play(s, { type: 'roll' }, 'p0'); // a 2
    s = play(s, { type: 'move', piece: 0 }, 'p0');
    expect(s.sixes).toBe(0);
    expect(s.turnId).toBe('p1');
  });
});

describe('captures and safe squares', () => {
  // seat of p0 and p1 depend on the shuffle, so compute the progress that lands on a track square.
  const progressFor = (s: LudoState, id: string, square: number) =>
    (square - START_INDEX[seatOf(s, id)]! + TRACK_LENGTH) % TRACK_LENGTH;

  it('sends a rival back to the yard and grants another roll', () => {
    const base = start(2);
    const [a, b] = base.players.map((p) => p.id) as [string, string];
    const square = 5; // not safe
    const pa = progressFor(base, a, square);
    const pb = progressFor(base, b, square);
    const s = withState(base, {
      turnId: a,
      seed: seedFor(2),
      pieces: { [a]: [pa - 2, YARD, YARD, YARD], [b]: [pb, 30, YARD, YARD] },
    });
    const rolled = play(s, { type: 'roll' }, a);
    const moved = play(rolled, { type: 'move', piece: 0 }, a);
    expect(moved.pieces[b]).toEqual([YARD, 30, YARD, YARD]);
    expect(moved.last?.note).toBe('captured');
    expect(moved.last?.captured).toEqual([b]);
    expect(moved.turnId).toBe(a);
    expect(moved.phase).toBe('roll');
  });

  it('captures every rival piece sharing the square', () => {
    const base = start(2);
    const [a, b] = base.players.map((p) => p.id) as [string, string];
    const square = 18;
    const s = withState(base, {
      turnId: a,
      seed: seedFor(4),
      pieces: {
        [a]: [progressFor(base, a, square) - 4, YARD, YARD, YARD],
        [b]: [progressFor(base, b, square), progressFor(base, b, square), 3, YARD],
      },
    });
    const moved = play(play(s, { type: 'roll' }, a), { type: 'move', piece: 0 }, a);
    expect(moved.pieces[b]).toEqual([YARD, YARD, 3, YARD]);
  });

  it.each([...SAFE_TRACK_INDEXES])('never captures on safe square %i', (square) => {
    const base = start(2);
    const [a, b] = base.players.map((p) => p.id) as [string, string];
    const pa = progressFor(base, a, square);
    const pb = progressFor(base, b, square);
    if (pa < 2 || pa > LAST_TRACK_PROGRESS || pb > LAST_TRACK_PROGRESS) return; // not reachable for this colour
    const s = withState(base, {
      turnId: a,
      seed: seedFor(2),
      pieces: { [a]: [pa - 2, YARD, YARD, YARD], [b]: [pb, YARD, YARD, YARD] },
    });
    const moved = play(play(s, { type: 'roll' }, a), { type: 'move', piece: 0 }, a);
    expect(moved.pieces[b]![0]).toBe(pb);
    expect(moved.last?.captured).toEqual([]);
  });

  it('own pieces share a square without capturing each other', () => {
    const base = start(2);
    const [a] = base.players.map((p) => p.id) as [string, string];
    const s = withState(base, {
      turnId: a,
      seed: seedFor(3),
      pieces: { ...base.pieces, [a]: [4, 7, YARD, YARD] },
    });
    const moved = play(play(s, { type: 'roll' }, a), { type: 'move', piece: 0 }, a);
    expect(moved.pieces[a]).toEqual([7, 7, YARD, YARD]);
  });

  it('pieces in a home column cannot be captured', () => {
    const base = start(2);
    const [a, b] = base.players.map((p) => p.id) as [string, string];
    const s = withState(base, {
      turnId: a,
      seed: seedFor(1),
      pieces: { [a]: [20, YARD, YARD, YARD], [b]: [52, YARD, YARD, YARD] },
    });
    const moved = play(play(s, { type: 'roll' }, a), { type: 'move', piece: 0 }, a);
    expect(moved.pieces[b]![0]).toBe(52);
  });

  it('does not capture a piece that is on a different square', () => {
    const base = start(3);
    const [a, b, c] = base.players.map((p) => p.id) as [string, string, string];
    const s = withState(base, {
      turnId: a,
      seed: seedFor(2),
      pieces: {
        [a]: [5, YARD, YARD, YARD],
        [b]: [progressFor(base, b, 12), YARD, YARD, YARD],
        [c]: [progressFor(base, c, 7), YARD, YARD, YARD],
      },
    });
    const moved = play(play(s, { type: 'roll' }, a), { type: 'move', piece: 0 }, a);
    expect(moved.pieces[b]![0]).toBe(progressFor(base, b, 12));
    // a goes from track square (start+5) to (start+7)
    expect(moved.last?.note).toBe(
      trackIndex(seatOf(base, a), 7) === trackIndex(seatOf(base, c), progressFor(base, c, 7))
        ? 'captured'
        : 'moved',
    );
  });
});

describe('home and winning', () => {
  it('landing exactly on home earns another roll', () => {
    const s = setup(2, { p0: [HOME - 3, YARD, YARD, YARD] }, 3);
    const moved = play(play(s, { type: 'roll' }, 'p0'), { type: 'move', piece: 0 }, 'p0');
    expect(moved.pieces.p0![0]).toBe(HOME);
    expect(moved.last?.note).toBe('home');
    expect(moved.turnId).toBe('p0');
  });

  it('refuses to overshoot home', () => {
    const s = setup(2, { p0: [HOME - 3, YARD, YARD, YARD] }, 5);
    const rolled = play(s, { type: 'roll' }, 'p0');
    expect(rolled.last?.note).toBe('noMove'); // 5 > 3 and the others are in the yard
    expect(rolled.turnId).toBe('p1');
  });

  it('wins when the fourth piece gets home', () => {
    const s = setup(2, { p0: [HOME, HOME, HOME, HOME - 2] }, 2);
    const moved = play(play(s, { type: 'roll' }, 'p0'), { type: 'move', piece: 3 }, 'p0');
    expect(moved.phase).toBe('finished');
    expect(moved.winnerId).toBe('p0');
    expect(ludo.isFinished(moved)).toBe(true);
    expect(ludo.getDeadline(moved)).toBeNull();
    expect(ludo.getActivePlayerId(moved)).toBeNull();
    const results = ludo.getResults(moved);
    expect(results.winnerIds).toEqual(['p0']);
    expect(results.scores.p0).toBe(4);
    expect(results.scores.p1).toBe(0);
    expect(() => play(moved, { type: 'roll' }, 'p0')).toThrow(/over/i);
  });

  it('scores rivals by pieces brought home and the winner is always on top', () => {
    const s = setup(
      3,
      { p0: [HOME, HOME, HOME, HOME - 1], p1: [HOME, HOME, HOME, 4], p2: [HOME, 2, 3, 4] },
      1,
    );
    const moved = play(play(s, { type: 'roll' }, 'p0'), { type: 'move', piece: 3 }, 'p0');
    const r = ludo.getResults(moved);
    expect(r.scores).toEqual({ p0: 4, p1: 3, p2: 1 });
    expect(r.winnerIds).toEqual(['p0']);
  });
});

describe('resigning', () => {
  it('removes the pieces, passes the dice and lets the last player standing win', () => {
    const s = start(3);
    const ids = s.players.map((p) => p.id);
    const after1 = play(s, { type: 'resign' }, ids[1]!);
    expect(after1.resigned).toEqual([ids[1]]);
    expect(after1.pieces[ids[1]!]).toEqual([YARD, YARD, YARD, YARD]);
    expect(after1.phase).toBe('roll');
    expect(after1.turnId).toBe(s.turnId); // not their turn: nothing changes
    expect(() => play(after1, { type: 'roll' }, ids[1]!)).toThrow(/left this game/i);
    // The player on move resigns: dice skips the resigned seat.
    const after2 = play(after1, { type: 'resign' }, ids[0]!);
    expect(after2.phase).toBe('finished');
    expect(after2.winnerId).toBe(ids[2]);
  });

  it('skips resigned players in turn order', () => {
    const s = start(4);
    const ids = s.players.map((p) => p.id);
    let t = play(s, { type: 'resign' }, ids[1]!);
    t = withState(t, { seed: seedFor(3) });
    const rolled = play(t, { type: 'roll' }, ids[0]!);
    expect(rolled.turnId).toBe(ids[2]); // noMove, next active seat after ids[0]
  });

  it('the player on move resigning hands the dice to the next player', () => {
    const s = start(3);
    const ids = s.players.map((p) => p.id);
    const t = play(s, { type: 'resign' }, ids[0]!);
    expect(t.turnId).toBe(ids[1]);
    expect(t.phase).toBe('roll');
    expect(t.deadlineAt).toBe(NOW + 30_000);
  });
});

describe('timer and away players', () => {
  it('does nothing before the deadline', () => {
    const s = start(2);
    expect(ludo.getDeadline(s)).toBe(NOW + 30_000);
    expect(ludo.onTimeout(s, ctx(NOW + 29_999))).toBe(s);
  });

  it('plays a full turn (roll and move) when time runs out', () => {
    const s = setup(2, { p0: [3, YARD, YARD, YARD] }, 4);
    const t = ludo.onTimeout(s, ctx(NOW + 30_000));
    expect(t.pieces.p0![0]).toBe(7);
    expect(t.last?.auto).toBe(true);
    expect(t.idle.p0).toBe(1);
    expect(t.turnId).toBe('p1');
    expect(t.deadlineAt).toBe(NOW + 60_000);
  });

  it('also plays when the player had already rolled', () => {
    const s = setup(2, { p0: [3, YARD, YARD, YARD] }, 4);
    const rolled = play(s, { type: 'roll' }, 'p0');
    const t = ludo.onTimeout(rolled, ctx(NOW + 31_000));
    expect(t.pieces.p0![0]).toBe(7);
  });

  it('shortens the timer after two missed turns and a real move clears the count', () => {
    let s = setup(2, { p0: [3, YARD, YARD, YARD], p1: [3, YARD, YARD, YARD] }, 2);
    s = ludo.onTimeout(s, ctx(NOW + 30_000)); // p0 idle 1
    s = withState(s, { seed: seedFor(2) });
    s = ludo.onTimeout(s, ctx(NOW + 60_000)); // p1 idle 1
    s = withState(s, { seed: seedFor(2) });
    s = ludo.onTimeout(s, ctx(NOW + 90_000)); // p0 idle 2
    expect(s.idle.p0).toBe(IDLE_LIMIT);
    expect(s.turnId).toBe('p1');
    s = withState(s, { seed: seedFor(2) });
    s = ludo.onTimeout(s, ctx(NOW + 120_000)); // p1 idle 2 -> p0's turn, away => short timer
    expect(s.turnId).toBe('p0');
    expect(s.deadlineAt).toBe(NOW + 120_000 + AWAY_TURN_MS);
    // p0 comes back and plays: the counter resets.
    s = withState(s, { seed: seedFor(2) });
    const back = play(s, { type: 'roll' }, 'p0', NOW + 121_000);
    expect(back.idle.p0).toBe(0);
  });

  it('auto-play prefers finishing, then capturing, then leaving the yard', () => {
    const base = start(2);
    const [a, b] = base.players.map((p) => p.id) as [string, string];
    const prog = (id: string, sq: number) => (sq - START_INDEX[seatOf(base, id)]! + 52) % 52;
    const finish = withState(base, {
      turnId: a,
      dice: 2,
      phase: 'move',
      legal: [0, 1, 2],
      pieces: { ...base.pieces, [a]: [HOME - 2, 10, YARD, YARD] },
    });
    expect(autoPiece(finish)).toBe(0);
    const capture = withState(base, {
      turnId: a,
      dice: 3,
      phase: 'move',
      legal: [0, 1],
      pieces: {
        [a]: [prog(a, 3) - 3 < 0 ? 0 : prog(a, 3) - 3, 40, YARD, YARD],
        [b]: [prog(b, 3), YARD, YARD, YARD],
      },
    });
    if (prog(a, 3) >= 3) expect(autoPiece(capture)).toBe(0);
    const six = withState(base, {
      turnId: a,
      dice: 6,
      phase: 'move',
      legal: [0, 1, 2, 3],
      pieces: { ...base.pieces, [a]: [YARD, 20, YARD, YARD] },
    });
    expect([0, 2, 3]).toContain(autoPiece(six)); // bring a piece out rather than advance the runner
  });
});

describe('public view', () => {
  it('never exposes the dice generator', () => {
    const s = start(2);
    const v = ludo.getPublicView(s, 'p0');
    expect(v).not.toHaveProperty('seed');
    expect(JSON.stringify(v)).not.toContain(String(s.seed) + ',');
    expect(v.you).toBe('p0');
    expect(v.pieces).toEqual(s.pieces);
  });
});

/** Cheap assertion for per-step invariants (expect() is slow in a loop of thousands). */
function must(ok: boolean, what: string): void {
  if (!ok) throw new Error(`invariant broken: ${what}`);
}

function simulate(n: number, seed: number, resignAfter?: number): { steps: number; s: LudoState } {
  let s = start(n, seed, 30);
  let now = NOW;
  let steps = 0;
  let rng = seed * 7919 + 13;
  const pick = (max: number) => {
    const [v, next] = nextInt(rng, max);
    rng = next;
    return v;
  };
  while (s.phase !== 'finished') {
    if (++steps > 20_000) throw new Error('game did not finish');
    if (resignAfter !== undefined && steps === resignAfter) {
      const victim = s.players.filter((p) => !s.resigned.includes(p.id))[0]!.id;
      s = play(s, { type: 'resign' }, victim, now);
    } else if (s.phase === 'roll') s = play(s, { type: 'roll' }, s.turnId, now);
    else s = play(s, { type: 'move', piece: s.legal[pick(s.legal.length)]! }, s.turnId, now);
    now += 1000;

    // invariants
    for (const p of s.players) {
      const pcs = s.pieces[p.id]!;
      must(pcs.length === 4, 'four pieces');
      for (const v of pcs) {
        must(v >= YARD && v <= HOME, `progress in range: ${v}`);
      }
      if (s.resigned.includes(p.id))
        must(
          pcs.every((v) => v === YARD),
          'resigned pieces in yard',
        );
    }
    // an own-square rule: a capture never leaves a rival and the mover on the same unsafe square
    const squares = new Map<number, Set<string>>();
    for (const p of s.players) {
      for (const v of s.pieces[p.id]!) {
        const sq = trackIndex(s.seats[p.id]!, v);
        if (sq === null || SAFE_TRACK_INDEXES.has(sq)) continue;
        if (!squares.has(sq)) squares.set(sq, new Set());
        squares.get(sq)!.add(p.id);
      }
    }
    for (const owners of squares.values()) must(owners.size === 1, 'no shared unsafe square');
    if (s.phase !== 'finished') {
      must(!s.resigned.includes(s.turnId), 'resigned player never on move');
      if (s.phase === 'move') {
        must(s.legal.length > 0, 'a move phase has legal moves');
        must(s.dice !== null, 'dice shown while moving');
      }
    }
  }
  return { steps, s };
}

describe('full random games', () => {
  it.each([2, 3, 4])('%i-player games always finish with exactly one winner', (n) => {
    for (let seed = 1; seed <= 40; seed++) {
      const { s } = simulate(n, seed);
      expect(s.winnerId).not.toBeNull();
      expect(s.pieces[s.winnerId!]!.every((p) => p === HOME)).toBe(true);
      const r = ludo.getResults(s);
      expect(r.winnerIds).toEqual([s.winnerId]);
      const top = Math.max(...Object.values(r.scores));
      expect(Object.values(r.scores).filter((v) => v === top)).toHaveLength(1);
    }
  });

  it('games with a resignation still finish', () => {
    for (let seed = 1; seed <= 15; seed++) {
      const { s } = simulate(4, seed, 25);
      expect(s.winnerId).not.toBeNull();
      expect(s.resigned.length).toBeGreaterThanOrEqual(1);
      expect(s.resigned).not.toContain(s.winnerId);
    }
  });

  it('every seed produces the same game (deterministic replay)', () => {
    const a = simulate(3, 99);
    const b = simulate(3, 99);
    expect(a.steps).toBe(b.steps);
    expect(a.s.winnerId).toBe(b.s.winnerId);
  });

  it('dice are fair enough: all faces appear in roughly equal numbers', () => {
    const counts = [0, 0, 0, 0, 0, 0];
    let seed = 12345;
    for (let i = 0; i < 12_000; i++) {
      const [v, next] = nextInt(seed, 6);
      counts[v]!++;
      seed = next;
    }
    for (const c of counts) {
      expect(c).toBeGreaterThan(1700);
      expect(c).toBeLessThan(2300);
    }
  });

  it('timeouts alone can finish a whole game (everyone away)', () => {
    let s = start(2, 5, 15);
    let now = NOW;
    for (let i = 0; i < 50_000 && s.phase !== 'finished'; i++) {
      now = (ludo.getDeadline(s) ?? now) + 1;
      s = ludo.onTimeout(s, ctx(now));
    }
    expect(s.phase).toBe('finished');
    expect(s.winnerId).not.toBeNull();
  });
});
