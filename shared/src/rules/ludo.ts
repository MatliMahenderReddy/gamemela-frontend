import { z } from 'zod';
import { nextInt, shuffle } from '../rng';
import {
  GameError,
  requirePlayer,
  validatePlayers,
  type GameContext,
  type OnlineGameModule,
  type Player,
  type PlayerId,
} from './types';

// ---------------------------------------------------------------------------------------------
// Board geometry (15 x 15 grid, [row, col]). Shared by the rules, the tests and the UI.
//
//   A piece's `progress` is how far it has travelled from its own start square:
//     -1        in the yard (needs a 6 to come out)
//     0..50     on the 52-square main track (0 = its start square)
//     51..55    in its private home column
//     56        home (finished). It needs the exact roll to land here.
// ---------------------------------------------------------------------------------------------
export const TRACK_LENGTH = 52;
export const PIECES_PER_PLAYER = 4;
export const YARD = -1;
export const LAST_TRACK_PROGRESS = 50;
export const HOME = 56;

/** The 52 main-track squares, clockwise, starting at the first colour's start square. */
export const TRACK: ReadonlyArray<readonly [number, number]> = [
  [6, 1], [6, 2], [6, 3], [6, 4], [6, 5],
  [5, 6], [4, 6], [3, 6], [2, 6], [1, 6], [0, 6],
  [0, 7], [0, 8],
  [1, 8], [2, 8], [3, 8], [4, 8], [5, 8],
  [6, 9], [6, 10], [6, 11], [6, 12], [6, 13], [6, 14],
  [7, 14], [8, 14],
  [8, 13], [8, 12], [8, 11], [8, 10], [8, 9],
  [9, 8], [10, 8], [11, 8], [12, 8], [13, 8], [14, 8],
  [14, 7], [14, 6],
  [13, 6], [12, 6], [11, 6], [10, 6], [9, 6],
  [8, 5], [8, 4], [8, 3], [8, 2], [8, 1], [8, 0],
  [7, 0], [6, 0],
]; // prettier-ignore

/** Board colours in clockwise order. Seat `i` starts at track square `i * 13`. */
export const LUDO_COLORS = ['red', 'green', 'yellow', 'blue'] as const;
export type LudoColor = (typeof LUDO_COLORS)[number];
export const START_INDEX = [0, 13, 26, 39] as const;

/** Home columns (progress 51..55) and the finishing square (56) for each colour. */
export const HOME_COLUMN: ReadonlyArray<ReadonlyArray<readonly [number, number]>> = [
  [[7, 1], [7, 2], [7, 3], [7, 4], [7, 5], [7, 6]],
  [[1, 7], [2, 7], [3, 7], [4, 7], [5, 7], [6, 7]],
  [[7, 13], [7, 12], [7, 11], [7, 10], [7, 9], [7, 8]],
  [[13, 7], [12, 7], [11, 7], [10, 7], [9, 7], [8, 7]],
]; // prettier-ignore

/** Where the four waiting pieces sit in each colour's yard. */
export const YARD_SPOTS: ReadonlyArray<ReadonlyArray<readonly [number, number]>> = [
  [[2, 2], [2, 4], [4, 2], [4, 4]],
  [[2, 10], [2, 12], [4, 10], [4, 12]],
  [[10, 10], [10, 12], [12, 10], [12, 12]],
  [[10, 2], [10, 4], [12, 2], [12, 4]],
]; // prettier-ignore

/** Safe squares: every start square and the star square 8 steps after it. Nobody is captured here. */
export const SAFE_TRACK_INDEXES: ReadonlySet<number> = new Set([0, 8, 13, 21, 26, 34, 39, 47]);

/** Which seats are used for a given number of players (opposite corners when there are two). */
export const SEATS_BY_PLAYER_COUNT: Record<number, number[]> = {
  2: [0, 2],
  3: [0, 1, 2],
  4: [0, 1, 2, 3],
};

/** Index (0..51) of the track square a piece occupies, or null if it is not on the main track. */
export function trackIndex(seat: number, progress: number): number | null {
  if (progress < 0 || progress > LAST_TRACK_PROGRESS) return null;
  return (START_INDEX[seat]! + progress) % TRACK_LENGTH;
}

/** [row, col] of a piece on the board. */
export function pieceCell(
  seat: number,
  pieceNo: number,
  progress: number,
): readonly [number, number] {
  if (progress === YARD) return YARD_SPOTS[seat]![pieceNo]!;
  if (progress <= LAST_TRACK_PROGRESS) return TRACK[trackIndex(seat, progress)!]!;
  return HOME_COLUMN[seat]![progress - LAST_TRACK_PROGRESS - 1]!;
}

// ---------------------------------------------------------------------------------------------
// State
// ---------------------------------------------------------------------------------------------
export type LudoNote =
  | 'start'
  | 'rolled'
  | 'moved'
  | 'enter'
  | 'captured'
  | 'home'
  | 'noMove'
  | 'tripleSix'
  | 'resigned';

export interface LudoEvent {
  by: PlayerId;
  note: LudoNote;
  roll: number | null;
  piece: number | null;
  /** Players who lost a piece to this move. */
  captured: PlayerId[];
  /** True when the game played this turn because the timer ran out. */
  auto: boolean;
}

export interface LudoState {
  players: Player[];
  /** Board seat (0..3) of each player. */
  seats: Record<PlayerId, number>;
  /** Progress of each player's four pieces. */
  pieces: Record<PlayerId, number[]>;
  turnId: PlayerId;
  phase: 'roll' | 'move' | 'finished';
  dice: number | null;
  /** Piece numbers the current player may move (only while phase is "move"). */
  legal: number[];
  /** Consecutive sixes rolled by the current player. */
  sixes: number;
  seconds: number;
  deadlineAt: number | null;
  /** Turns in a row each player let the timer run out. */
  idle: Record<PlayerId, number>;
  resigned: PlayerId[];
  winnerId: PlayerId | null;
  last: LudoEvent | null;
  /** Private: the server's dice generator. Never sent to clients. */
  seed: number;
}
export type LudoView = Omit<LudoState, 'seed'> & { you: PlayerId };
export type LudoAction = { type: 'roll' } | { type: 'move'; piece: number } | { type: 'resign' };

export const ludoSettingsSchema = z.object({
  seconds: z.coerce.number().int().min(15).max(90).default(30),
});
export type LudoSettings = z.infer<typeof ludoSettingsSchema>;

const actionSchema = z.discriminatedUnion('type', [
  z.object({ type: z.literal('roll') }),
  z.object({
    type: z.literal('move'),
    piece: z
      .number()
      .int()
      .min(0)
      .max(PIECES_PER_PLAYER - 1),
  }),
  z.object({ type: z.literal('resign') }),
]);

/** After this many timeouts in a row a player is treated as away and played quickly for. */
export const IDLE_LIMIT = 2;
export const AWAY_TURN_MS = 4000;

// ---------------------------------------------------------------------------------------------
// Rules
// ---------------------------------------------------------------------------------------------
export const canMove = (progress: number, dice: number): boolean =>
  progress === YARD ? dice === 6 : progress + dice <= HOME;

export const legalPieces = (pieces: readonly number[], dice: number): number[] =>
  pieces.flatMap((p, i) => (canMove(p, dice) ? [i] : []));

const activePlayers = (s: LudoState) => s.players.filter((p) => !s.resigned.includes(p.id));

const homeCount = (s: LudoState, id: PlayerId) => s.pieces[id]!.filter((p) => p === HOME).length;

function nextPlayerId(s: LudoState, from: PlayerId): PlayerId {
  const active = activePlayers(s);
  const at = active.findIndex((p) => p.id === from);
  if (at >= 0) return active[(at + 1) % active.length]!.id;
  // `from` just resigned: continue with whoever is next in seat order after them.
  const order = s.players.map((p) => p.id);
  for (let k = 1; k <= order.length; k++) {
    const id = order[(order.indexOf(from) + k) % order.length]!;
    if (!s.resigned.includes(id)) return id;
  }
  return from;
}

const turnMs = (s: LudoState, id: PlayerId) =>
  (s.idle[id] ?? 0) >= IDLE_LIMIT ? AWAY_TURN_MS : s.seconds * 1000;

const event = (
  by: PlayerId,
  note: LudoNote,
  roll: number | null = null,
  piece: number | null = null,
  captured: PlayerId[] = [],
): LudoEvent => ({ by, note, roll, piece, captured, auto: false });

/** Pass the dice to the next player. */
function passTurn(s: LudoState, now: number, last: LudoEvent): LudoState {
  const turnId = nextPlayerId(s, s.turnId);
  const next = { ...s, turnId, phase: 'roll' as const, dice: null, legal: [], sixes: 0, last };
  return { ...next, deadlineAt: now + turnMs(next, turnId) };
}

function doRoll(s: LudoState, now: number): LudoState {
  const [r, seed] = nextInt(s.seed, 6);
  const dice = r + 1;
  const me = s.turnId;
  const sixes = dice === 6 ? s.sixes + 1 : 0;
  const base = { ...s, seed, dice, sixes };
  if (sixes >= 3) return passTurn({ ...base, sixes: 0 }, now, event(me, 'tripleSix', dice));
  const legal = legalPieces(s.pieces[me]!, dice);
  if (legal.length === 0) return passTurn(base, now, event(me, 'noMove', dice));
  return {
    ...base,
    phase: 'move',
    legal,
    last: event(me, 'rolled', dice),
    deadlineAt: now + turnMs(s, me),
  };
}

function doMove(s: LudoState, piece: number, now: number): LudoState {
  const me = s.turnId;
  const dice = s.dice!;
  const seat = s.seats[me]!;
  const mine = [...s.pieces[me]!];
  const from = mine[piece]!;
  const to = from === YARD ? 0 : from + dice;
  mine[piece] = to;
  const pieces = { ...s.pieces, [me]: mine };

  // Captures: only on the shared main track, and never on a safe square.
  const captured: PlayerId[] = [];
  const square = trackIndex(seat, to);
  if (square !== null && !SAFE_TRACK_INDEXES.has(square)) {
    for (const other of activePlayers(s)) {
      if (other.id === me) continue;
      const otherSeat = s.seats[other.id]!;
      const next = pieces[other.id]!.map((p) => (trackIndex(otherSeat, p) === square ? YARD : p));
      if (next.some((p, i) => p !== pieces[other.id]![i])) {
        pieces[other.id] = next;
        captured.push(other.id);
      }
    }
  }

  const note: LudoNote =
    to === HOME ? 'home' : captured.length ? 'captured' : from === YARD ? 'enter' : 'moved';
  const last = event(me, note, dice, piece, captured);
  const moved: LudoState = { ...s, pieces, dice: null, legal: [], last };

  if (mine.every((p) => p === HOME)) {
    return { ...moved, phase: 'finished', winnerId: me, deadlineAt: null, sixes: 0 };
  }
  // A six, a capture or reaching home earns another roll.
  if (dice === 6 || captured.length > 0 || to === HOME) {
    return { ...moved, phase: 'roll', deadlineAt: now + turnMs(moved, me) };
  }
  return passTurn({ ...moved, sixes: 0 }, now, last);
}

/** What the game plays for someone who ran out of time: finish > capture > leave yard > furthest. */
export function autoPiece(s: LudoState): number {
  const me = s.turnId;
  const seat = s.seats[me]!;
  const dice = s.dice!;
  const score = (piece: number): number => {
    const from = s.pieces[me]![piece]!;
    const to = from === YARD ? 0 : from + dice;
    if (to === HOME) return 1000;
    const square = trackIndex(seat, to);
    let value = from === YARD ? 300 : to;
    if (square !== null && !SAFE_TRACK_INDEXES.has(square)) {
      const hit = activePlayers(s).some(
        (o) => o.id !== me && s.pieces[o.id]!.some((p) => trackIndex(s.seats[o.id]!, p) === square),
      );
      if (hit) value += 500;
    }
    return value;
  };
  return [...s.legal].sort((a, b) => score(b) - score(a) || b - a)[0]!;
}

export const ludo: OnlineGameModule<LudoState, LudoAction, LudoView, LudoSettings> = {
  slug: 'ludo',
  minPlayers: 2,
  maxPlayers: 4,
  competitive: true,
  settingsSchema: ludoSettingsSchema,
  defaultSettings: { seconds: 30 },
  actionSchema,

  init({ players, settings, seed, now }) {
    validatePlayers(players, 2, 4);
    const [ordered, rest] = shuffle(players, seed);
    const seatList = SEATS_BY_PLAYER_COUNT[players.length]!;
    const seats: Record<PlayerId, number> = {};
    const pieces: Record<PlayerId, number[]> = {};
    ordered.forEach((p, i) => {
      seats[p.id] = seatList[i]!;
      pieces[p.id] = Array<number>(PIECES_PER_PLAYER).fill(YARD);
    });
    const first = ordered[0]!.id;
    return {
      players: ordered,
      seats,
      pieces,
      turnId: first,
      phase: 'roll',
      dice: null,
      legal: [],
      sixes: 0,
      seconds: settings.seconds,
      deadlineAt: now + settings.seconds * 1000,
      idle: Object.fromEntries(ordered.map((p) => [p.id, 0])),
      resigned: [],
      winnerId: null,
      last: event(first, 'start'),
      seed: rest,
    };
  },

  reduce(s, a, by, ctx) {
    const me = requirePlayer(s.players, by);
    if (s.phase === 'finished') throw new GameError('GAME_OVER', 'The game is over.');
    if (s.resigned.includes(me)) throw new GameError('NOT_IN_GAME', 'You have left this game.');

    if (a.type === 'resign') return resign(s, me, ctx.now);

    if (s.turnId !== me) throw new GameError('NOT_YOUR_TURN', "It's not your turn.");
    const active: LudoState = { ...s, idle: { ...s.idle, [me]: 0 } };
    if (a.type === 'roll') {
      if (s.phase !== 'roll') throw new GameError('BAD_PHASE', 'Move a piece first.');
      return doRoll(active, ctx.now);
    }
    if (s.phase !== 'move') throw new GameError('BAD_PHASE', 'Roll the dice first.');
    if (!s.legal.includes(a.piece)) throw new GameError('BAD_MOVE', 'That piece cannot move.');
    return doMove(active, a.piece, ctx.now);
  },

  getPublicView(s, viewer) {
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    const { seed, ...open } = s; // the dice generator stays on the server
    return { ...open, you: viewer };
  },
  getDeadline: (s) => (s.phase === 'finished' ? null : s.deadlineAt),

  onTimeout(s, ctx: GameContext) {
    if (s.phase === 'finished' || s.deadlineAt === null || ctx.now < s.deadlineAt) return s;
    const me = s.turnId;
    let next: LudoState = { ...s, idle: { ...s.idle, [me]: (s.idle[me] ?? 0) + 1 } };
    if (next.phase === 'roll') next = doRoll(next, ctx.now);
    // Same player still on move (they rolled a legal move): play it for them.
    if (next.phase === 'move' && next.turnId === me) next = doMove(next, autoPiece(next), ctx.now);
    return next.last ? { ...next, last: { ...next.last, auto: true } } : next;
  },

  getActivePlayerId: (s) => (s.phase === 'finished' ? null : s.turnId),
  isFinished: (s) => s.phase === 'finished',
  getResults: (s) => ({
    scores: Object.fromEntries(
      s.players.map((p) => [p.id, p.id === s.winnerId ? PIECES_PER_PLAYER : homeCount(s, p.id)]),
    ),
    winnerIds: s.winnerId ? [s.winnerId] : [],
  }),
};

function resign(s: LudoState, me: PlayerId, now: number): LudoState {
  const pieces = { ...s.pieces, [me]: Array<number>(PIECES_PER_PLAYER).fill(YARD) };
  const resigned = [...s.resigned, me];
  const left = s.players.filter((p) => !resigned.includes(p.id));
  const last = event(me, 'resigned');
  const base: LudoState = { ...s, pieces, resigned, last };
  if (left.length === 1) {
    return {
      ...base,
      phase: 'finished',
      winnerId: left[0]!.id,
      deadlineAt: null,
      dice: null,
      legal: [],
    };
  }
  if (s.turnId === me) return passTurn({ ...base, dice: null, legal: [] }, now, last);
  return base;
}
