import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import type {
  CharadesView,
  GameStatePayload,
  PublicRoom,
  TttView,
  WkmbView,
  WyrView,
} from '@gamemela/shared';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { App } from './App';
import { DcOnline } from './features/online/DcOnline';
import { TttOnline } from './features/online/TttOnline';
import { WkmbOnline } from './features/online/WkmbOnline';
import { WyrOnline } from './features/online/WyrOnline';
import { saveRoom } from './features/rooms/session';

const players = [
  { id: 'a', nickname: 'Asha' },
  { id: 'b', nickname: 'Ravi' },
  { id: 'c', nickname: 'Meena' },
];
const common = (meId: string, send = vi.fn().mockResolvedValue(true)) => ({
  meId,
  send,
  deadlineAt: null,
  clockOffset: 0,
});

describe('TttOnline', () => {
  const base: TttView = {
    players: players.slice(0, 2),
    marks: { a: 'X', b: 'O' },
    board: [null, null, null, null, 'b', null, null, null, null],
    turnId: 'a',
    phase: 'playing',
    winnerId: null,
    draw: false,
    line: null,
    resigned: null,
    you: 'a',
  };

  it('lets the player in turn place a mark and sends the cell index', async () => {
    const props = common('a');
    render(<TttOnline view={base} {...props} />);
    expect(screen.getByText('Your turn (X)')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Row 1, column 1, empty' }));
    expect(props.send).toHaveBeenCalledWith({ type: 'place', cell: 0 });
    expect(screen.getByRole('button', { name: 'Row 2, column 2, O' })).toBeDisabled(); // taken
  });

  it('disables the board when it is not your turn and describes the state in words', () => {
    render(<TttOnline view={{ ...base, you: 'b' }} {...common('b')} />);
    expect(screen.getByText('Waiting for Asha (X)')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Row 1, column 1, empty' })).toBeDisabled();
  });

  it('announces the winner and the winning line', () => {
    render(
      <TttOnline
        view={{
          ...base,
          phase: 'finished',
          winnerId: 'a',
          line: [0, 1, 2],
          board: ['a', 'a', 'a', null, 'b', 'b', null, null, null],
        }}
        {...common('a')}
      />,
    );
    expect(screen.getByText('Asha (you) wins!')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Resign' })).toBeNull();
  });

  it('resign needs a confirmation', async () => {
    const props = common('a');
    render(<TttOnline view={base} {...props} />);
    await userEvent.click(screen.getByRole('button', { name: 'Resign' }));
    expect(props.send).not.toHaveBeenCalled();
    await userEvent.click(screen.getByRole('button', { name: 'Yes, resign' }));
    expect(props.send).toHaveBeenCalledWith({ type: 'resign' });
  });
});

describe('WyrOnline', () => {
  const voting: WyrView = {
    phase: 'voting',
    round: 0,
    total: 5,
    prompt: { a: 'Fly', b: 'Be invisible' },
    players,
    voted: ['b'],
    myVote: null,
    tally: null,
  };

  it('sends a vote, then locks the choice and shows who is left', async () => {
    const props = common('a');
    const { rerender } = render(<WyrOnline view={voting} {...props} />);
    expect(screen.getByText('Pick one. 1 of 3 voted.')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: /Be invisible/ }));
    expect(props.send).toHaveBeenCalledWith({ type: 'vote', choice: 'b' });

    rerender(<WyrOnline view={{ ...voting, myVote: 'b', voted: ['a', 'b'] }} {...props} />);
    expect(screen.getByText('Waiting for 1 more…')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Be invisible/ })).toBeDisabled();
    expect(screen.getByRole('button', { name: /Be invisible/ })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
  });

  it('reveals counts and names, and sends next with the round number', async () => {
    const props = common('a');
    render(
      <WyrOnline
        view={{
          ...voting,
          phase: 'reveal',
          myVote: 'a',
          voted: ['a', 'b'],
          tally: { a: ['a'], b: ['b'], none: ['c'] },
        }}
        {...props}
      />,
    );
    expect(screen.getByText(/Did not vote: Meena/)).toBeInTheDocument();
    expect(screen.getByLabelText('1 votes for A')).toHaveTextContent('Asha (you)');
    await userEvent.click(screen.getByRole('button', { name: 'Next round' }));
    expect(props.send).toHaveBeenCalledWith({ type: 'next', round: 0 });
  });
});

describe('WkmbOnline', () => {
  const view = (over: Partial<WkmbView>): WkmbView => ({
    phase: 'guessing',
    turn: 0,
    total: 3,
    subjectId: 'a',
    question: { text: 'My favourite food is…', options: ['Pizza', 'Biryani', 'Dosa', 'Pasta'] },
    players,
    scores: { a: 0, b: 0, c: 0 },
    guessed: [],
    myGuess: null,
    answer: null,
    guesses: null,
    correctIds: null,
    ...over,
  });

  it('the subject answers privately; guessers cannot see the answer', async () => {
    const subjectProps = common('a');
    const { unmount } = render(
      <WkmbOnline view={view({ phase: 'answering' })} {...subjectProps} />,
    );
    await userEvent.click(screen.getByRole('button', { name: /Dosa/ }));
    expect(subjectProps.send).toHaveBeenCalledWith({ type: 'answer', option: 2 });
    unmount();

    render(<WkmbOnline view={view({ phase: 'guessing' })} {...common('b')} />);
    expect(screen.queryByText(/Answer/)).toBeNull();
    expect(screen.getByRole('button', { name: /Pizza/ })).toBeEnabled();
  });

  it('a guesser sends a guess once, then waits', async () => {
    const props = common('b');
    const { rerender } = render(<WkmbOnline view={view({})} {...props} />);
    await userEvent.click(screen.getByRole('button', { name: /Biryani/ }));
    expect(props.send).toHaveBeenCalledWith({ type: 'guess', option: 1 });
    rerender(<WkmbOnline view={view({ myGuess: 1, guessed: ['b'] })} {...props} />);
    expect(screen.getByRole('button', { name: /Pizza/ })).toBeDisabled();
    expect(screen.getByText(/Locked in/)).toBeInTheDocument();
  });

  it('the reveal marks the answer with words, lists guesses and offers next', async () => {
    const props = common('c');
    render(
      <WkmbOnline
        view={view({
          phase: 'reveal',
          answer: 1,
          guesses: { b: 1, c: 0 },
          correctIds: ['b'],
          scores: { a: 0, b: 1, c: 0 },
        })}
        {...props}
      />,
    );
    expect(screen.getByText(/The answer was “Biryani”/)).toBeInTheDocument();
    expect(screen.getByText(/✔ Answer/)).toBeInTheDocument();
    expect(screen.getByText(/✔ \+1/)).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Next round' }));
    expect(props.send).toHaveBeenCalledWith({ type: 'next', turn: 0 });
  });
});

describe('DcOnline', () => {
  const view = (over: Partial<CharadesView>): CharadesView => ({
    phase: 'acting',
    turn: 0,
    total: 3,
    actorId: 'a',
    players,
    scores: { a: 0, b: 0, c: 0 },
    category: 'Movie',
    wordCount: 2,
    title: null,
    outcome: null,
    guesserId: null,
    ...over,
  });

  it('the actor sees the title and awards a point to a named guesser', async () => {
    const props = common('a');
    render(<DcOnline view={view({ title: 'Toy Story' })} {...props} />);
    expect(screen.getByText('Toy Story')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: /Ravi got it/ }));
    expect(props.send).toHaveBeenCalledWith({ type: 'guessed', guesserId: 'b' });
    expect(screen.queryByRole('button', { name: /Asha got it/ })).toBeNull();
  });

  it('guessers only get a category and word-count hint', () => {
    render(<DcOnline view={view({})} {...common('b')} />);
    expect(screen.getByText(/Asha is acting/)).toBeInTheDocument();
    expect(screen.getByText(/2 words/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /got it/ })).toBeNull();
  });

  it('only the actor gets the Start button in the ready phase', async () => {
    const props = common('a');
    const { unmount } = render(<DcOnline view={view({ phase: 'ready' })} {...props} />);
    await userEvent.click(screen.getByRole('button', { name: 'Start my turn' }));
    expect(props.send).toHaveBeenCalledWith({ type: 'start' });
    unmount();
    render(<DcOnline view={view({ phase: 'ready' })} {...common('b')} />);
    expect(screen.queryByRole('button', { name: 'Start my turn' })).toBeNull();
  });

  it('the result shows the title to everyone and sends next with the turn number', async () => {
    const props = common('c');
    render(
      <DcOnline
        view={view({ phase: 'result', title: 'Toy Story', outcome: 'timeout' })}
        {...props}
      />,
    );
    expect(screen.getByText(/Time's up/)).toBeInTheDocument();
    expect(screen.getByText('Toy Story')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Next turn' }));
    expect(props.send).toHaveBeenCalledWith({ type: 'next', turn: 0 });
  });
});

// ---- Room page with a fake socket ----
type Handler = (...a: unknown[]) => void;
class FakeSocket {
  handlers = new Map<string, Handler[]>();
  emitted: Array<{ event: string; payload: unknown }> = [];
  connected = true;
  ackWith: (event: string) => unknown = () => ({ ok: true });
  io = { on: vi.fn(), removeAllListeners: vi.fn() };
  on(e: string, h: Handler) {
    this.handlers.set(e, [...(this.handlers.get(e) ?? []), h]);
    return this;
  }
  removeAllListeners() {
    this.handlers.clear();
  }
  emit(event: string, payload: unknown, ack?: (a: unknown) => void) {
    this.emitted.push({ event, payload });
    ack?.(this.ackWith(event));
  }
  disconnect = vi.fn();
  fire(e: string, ...a: unknown[]) {
    for (const h of this.handlers.get(e) ?? []) h(...a);
  }
}
let fake: FakeSocket;
vi.mock('socket.io-client', () => ({ io: () => fake }));

const room = (over: Partial<PublicRoom> = {}): PublicRoom => ({
  code: 'ABCDE',
  gameSlug: 'tic-tac-toe',
  status: 'waiting',
  hostId: 'a',
  minPlayers: 2,
  maxPlayers: 2,
  settings: {},
  players: [
    { id: 'a', nickname: 'Asha', connected: true, ready: true, isHost: true },
    { id: 'b', nickname: 'Ravi', connected: true, ready: true, isHost: false },
  ],
  ...over,
});
const tttView = (turnId: string, you: string): TttView => ({
  players: players.slice(0, 2),
  marks: { a: 'X', b: 'O' },
  board: Array(9).fill(null),
  turnId,
  phase: 'playing',
  winnerId: null,
  draw: false,
  line: null,
  resigned: null,
  you,
});
const payload = (
  view: unknown,
  version = 1,
  extra: Partial<GameStatePayload> = {},
): GameStatePayload => ({
  version,
  view,
  deadlineAt: null,
  serverNow: Date.now(),
  finished: false,
  results: null,
  ...extra,
});

beforeEach(() => {
  fake = new FakeSocket();
  sessionStorage.clear();
  localStorage.clear();
});

function openRoom(me: 'a' | 'b', r: PublicRoom) {
  saveRoom({ code: 'ABCDE', playerId: me, token: 't'.repeat(32), nickname: me });
  fake.ackWith = (e) => (e === 'room:rejoin' ? { ok: true, room: r } : { ok: true });
  render(
    <MemoryRouter initialEntries={['/room/ABCDE']}>
      <App />
    </MemoryRouter>,
  );
  act(() => fake.fire('connect'));
}

describe('room page with a live game', () => {
  it('host edits game options in the lobby and the choice is sent to the server', async () => {
    openRoom(
      'a',
      room({ gameSlug: 'would-you-rather', maxPlayers: 10, settings: { rounds: 8, seconds: 30 } }),
    );
    const rounds = await screen.findByLabelText('Rounds');
    await userEvent.selectOptions(rounds, '10');
    expect(fake.emitted.at(-1)).toEqual({
      event: 'room:settings',
      payload: { settings: { rounds: 10 } },
    });
  });

  it('guests see the options read-only', async () => {
    openRoom(
      'b',
      room({ gameSlug: 'would-you-rather', maxPlayers: 10, settings: { rounds: 8, seconds: 30 } }),
    );
    expect(await screen.findByText(/Rounds: 8/)).toBeInTheDocument();
    expect(screen.queryByLabelText('Rounds')).toBeNull();
  });

  it('shows the game when game:state arrives and sends moves as game:action', async () => {
    openRoom('a', room({ status: 'playing' }));
    await screen.findByText('ABCDE');
    act(() => fake.fire('game:state', payload(tttView('a', 'a'))));
    await userEvent.click(await screen.findByRole('button', { name: 'Row 2, column 2, empty' }));
    expect(fake.emitted.at(-1)).toEqual({
      event: 'game:action',
      payload: { action: { type: 'place', cell: 4 } },
    });
  });

  it('ignores stale (older) game states', async () => {
    openRoom('a', room({ status: 'playing' }));
    await screen.findByText('ABCDE');
    act(() => fake.fire('game:state', payload(tttView('b', 'a'), 5)));
    expect(await screen.findByText('Waiting for Ravi (O)')).toBeInTheDocument();
    act(() => fake.fire('game:state', payload(tttView('a', 'a'), 3))); // out-of-order arrival
    expect(screen.getByText('Waiting for Ravi (O)')).toBeInTheDocument();
  });

  it('shows final results and lets the host start another game', async () => {
    openRoom('a', room({ status: 'finished' }));
    await screen.findByText('ABCDE');
    act(() =>
      fake.fire(
        'game:state',
        payload({ ...tttView('a', 'a'), phase: 'finished', winnerId: 'a' }, 4, {
          finished: true,
          results: { scores: { a: 1, b: 0 }, winnerIds: ['a'] },
        }),
      ),
    );
    expect(await screen.findByText('🏆 Asha wins!')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: /Play again/ }));
    expect(fake.emitted.at(-1)?.event).toBe('room:rematch');
  });

  it('returns to the lobby and clears the old game when the room goes back to waiting', async () => {
    openRoom('a', room({ status: 'playing' }));
    await screen.findByText('ABCDE');
    act(() => fake.fire('game:state', payload(tttView('a', 'a'))));
    await screen.findByRole('group', { name: 'Board' });
    act(() => fake.fire('room:updated', room({ status: 'waiting' })));
    await waitFor(() => expect(screen.queryByRole('group', { name: 'Board' })).toBeNull());
    expect(screen.getByRole('heading', { name: /Players/ })).toBeInTheDocument();
  });

  it('surfaces a rejected move without breaking the game', async () => {
    openRoom('a', room({ status: 'playing' }));
    await screen.findByText('ABCDE');
    act(() => fake.fire('game:state', payload(tttView('a', 'a'))));
    fake.ackWith = () => ({ ok: false, code: 'CELL_TAKEN', message: 'That square is taken.' });
    await userEvent.click(await screen.findByRole('button', { name: 'Row 1, column 1, empty' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('That square is taken.');
    expect(screen.getByRole('group', { name: 'Board' })).toBeInTheDocument();
  });
});
