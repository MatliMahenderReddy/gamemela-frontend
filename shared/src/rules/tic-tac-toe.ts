import { z } from 'zod';
import { shuffle } from '../rng';
import {
  GameError,
  requirePlayer,
  validatePlayers,
  type OnlineGameModule,
  type Player,
  type PlayerId,
} from './types';

export type Mark = 'X' | 'O';
const LINES = [
  [0, 1, 2],
  [3, 4, 5],
  [6, 7, 8],
  [0, 3, 6],
  [1, 4, 7],
  [2, 5, 8],
  [0, 4, 8],
  [2, 4, 6],
] as const;

export interface TttState {
  players: Player[];
  marks: Record<PlayerId, Mark>;
  board: Array<PlayerId | null>;
  turnId: PlayerId;
  phase: 'playing' | 'finished';
  winnerId: PlayerId | null;
  draw: boolean;
  line: number[] | null;
  resigned: PlayerId | null;
}
export type TttAction = { type: 'place'; cell: number } | { type: 'resign' };
export type TttView = TttState & { you: PlayerId };

export const tttSettingsSchema = z.object({});
export type TttSettings = z.infer<typeof tttSettingsSchema>;

const actionSchema = z.discriminatedUnion('type', [
  z.object({ type: z.literal('place'), cell: z.number().int().min(0).max(8) }),
  z.object({ type: z.literal('resign') }),
]);

export const ticTacToe: OnlineGameModule<TttState, TttAction, TttView, TttSettings> = {
  slug: 'tic-tac-toe',
  minPlayers: 2,
  maxPlayers: 2,
  competitive: true,
  settingsSchema: tttSettingsSchema,
  defaultSettings: {},
  actionSchema,

  init({ players, seed }) {
    validatePlayers(players, 2, 2);
    const [ordered] = shuffle(players, seed); // random who plays X and starts
    return {
      players,
      marks: { [ordered[0]!.id]: 'X', [ordered[1]!.id]: 'O' },
      board: Array<PlayerId | null>(9).fill(null),
      turnId: ordered[0]!.id,
      phase: 'playing',
      winnerId: null,
      draw: false,
      line: null,
      resigned: null,
    };
  },

  reduce(s, a, by) {
    const me = requirePlayer(s.players, by);
    if (s.phase !== 'playing') throw new GameError('GAME_OVER', 'The game is over.');
    if (a.type === 'resign') {
      const other = s.players.find((p) => p.id !== me)!.id;
      return { ...s, phase: 'finished', winnerId: other, resigned: me };
    }
    if (s.turnId !== me) throw new GameError('NOT_YOUR_TURN', "It's not your turn.");
    if (s.board[a.cell] !== null) throw new GameError('CELL_TAKEN', 'That square is taken.');
    const board = [...s.board];
    board[a.cell] = me;
    const line = LINES.find((l) => l.every((i) => board[i] === me));
    if (line) return { ...s, board, phase: 'finished', winnerId: me, line: [...line] };
    if (board.every((c) => c !== null)) return { ...s, board, phase: 'finished', draw: true };
    return { ...s, board, turnId: s.players.find((p) => p.id !== me)!.id };
  },

  getPublicView: (s, viewer) => ({ ...s, you: viewer }),
  getDeadline: () => null,
  onTimeout: (s) => s,
  getActivePlayerId: (s) => (s.phase === 'playing' ? s.turnId : null),
  isFinished: (s) => s.phase === 'finished',
  getResults: (s) => ({
    scores: Object.fromEntries(s.players.map((p) => [p.id, p.id === s.winnerId ? 1 : 0])),
    winnerIds: s.winnerId ? [s.winnerId] : [],
  }),
};
