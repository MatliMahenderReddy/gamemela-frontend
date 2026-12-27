import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { GAMES, type PublicRoom } from '@gamemela/shared';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { App } from './App';
import { loadRoom, saveRoom } from './features/rooms/session';

// ---- fake socket.io-client ----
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
  gameSlug: 'would-you-rather',
  status: 'waiting',
  hostId: 'h1',
  minPlayers: 2,
  maxPlayers: 10,
  settings: { rounds: 8, seconds: 30 },
  players: [
    { id: 'h1', nickname: 'Asha', connected: true, ready: true, isHost: true },
    { id: 'g1', nickname: 'Ravi', connected: true, ready: false, isHost: false },
  ],
  ...over,
});

function mockApi(
  handler: (url: string, init?: RequestInit) => { status?: number; body?: unknown },
) {
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string, init?: RequestInit) => {
      const { status = 200, body } = handler(url, init);
      return { ok: status < 400, status, json: async () => body };
    }),
  );
}
const renderAt = (path: string) =>
  render(
    <MemoryRouter initialEntries={[path]}>
      <App />
    </MemoryRouter>,
  );

beforeEach(() => {
  fake = new FakeSocket();
  sessionStorage.clear();
  localStorage.clear();
});
afterEach(() => vi.unstubAllGlobals());

describe('join page', () => {
  it('validates the code and nickname before calling the server', async () => {
    mockApi(() => ({ body: {} }));
    renderAt('/join');
    await userEvent.type(screen.getByLabelText('Room code'), 'ab');
    await userEvent.type(screen.getByLabelText('Your nickname'), 'Ravi');
    await userEvent.click(screen.getByRole('button', { name: 'Join room' }));
    expect(await screen.findByRole('alert')).toHaveTextContent(/5 letters and numbers/);
    expect(fetch).not.toHaveBeenCalledWith('/api/rooms/join', expect.anything());
  });

  it('shows the server error when the room does not exist', async () => {
    mockApi((url) =>
      url.endsWith('/join')
        ? {
            status: 404,
            body: { error: { code: 'ROOM_NOT_FOUND', message: 'Room not found. Check the code.' } },
          }
        : { status: 404, body: { error: { message: 'Room not found. Check the code.' } } },
    );
    renderAt('/join');
    await userEvent.type(screen.getByLabelText('Room code'), 'abcde');
    await userEvent.type(screen.getByLabelText('Your nickname'), 'Ravi');
    await userEvent.click(screen.getByRole('button', { name: 'Join room' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Room not found');
  });

  it('joins, stores credentials for reconnects and opens the room', async () => {
    mockApi((url) =>
      url.endsWith('/join')
        ? { body: { code: 'ABCDE', playerId: 'g1', token: 't'.repeat(32), room: room() } }
        : {
            body: {
              code: 'ABCDE',
              gameSlug: 'would-you-rather',
              status: 'waiting',
              playerCount: 1,
              maxPlayers: 10,
              joinable: true,
            },
          },
    );
    renderAt('/join/abcde');
    expect(await screen.findByText(/1\/10 players/)).toBeInTheDocument();
    await userEvent.type(screen.getByLabelText('Your nickname'), 'Ravi');
    await userEvent.click(screen.getByRole('button', { name: 'Join room' }));
    await waitFor(() => expect(loadRoom('ABCDE')?.playerId).toBe('g1'));
    expect(await screen.findByText('Joining room…')).toBeInTheDocument();
    expect(fake.emitted).toEqual([]); // not connected until the socket fires "connect"
  });
});

describe('create page', () => {
  it('lists online games and creates a room', async () => {
    mockApi((url, init) => {
      if (url.startsWith('/api/games'))
        return { body: { games: GAMES.filter((g) => g.modes.includes('online')) } };
      expect(JSON.parse(String(init?.body))).toEqual({ gameSlug: 'tic-tac-toe', nickname: 'Asha' });
      return {
        status: 201,
        body: { code: 'ABCDE', playerId: 'h1', token: 'x'.repeat(32), room: room() },
      };
    });
    renderAt('/create?game=tic-tac-toe');
    await userEvent.type(await screen.findByLabelText('Your nickname'), '  Asha ');
    await userEvent.click(screen.getByRole('button', { name: 'Create room' }));
    await waitFor(() => expect(loadRoom('ABCDE')?.playerId).toBe('h1'));
  });
});

describe('room page', () => {
  it('redirects to the join form when this tab has no credentials', async () => {
    mockApi(() => ({ status: 404, body: { error: { message: 'Room not found.' } } }));
    renderAt('/room/ABCDE');
    expect(await screen.findByRole('heading', { name: 'Join a room' })).toBeInTheDocument();
  });

  it('rejoins on connect, shows players, and lets a guest toggle ready', async () => {
    saveRoom({ code: 'ABCDE', playerId: 'g1', token: 't'.repeat(32), nickname: 'Ravi' });
    fake.ackWith = (e) => (e === 'room:rejoin' ? { ok: true, room: room() } : { ok: true });
    renderAt('/room/ABCDE');
    act(() => fake.fire('connect'));

    expect(await screen.findByText('ABCDE')).toBeInTheDocument();
    expect(fake.emitted[0]).toMatchObject({
      event: 'room:rejoin',
      payload: { code: 'ABCDE', playerId: 'g1' },
    });
    expect(screen.getByText('Asha')).toBeInTheDocument();
    expect(screen.getByText(/Ravi/)).toBeInTheDocument();
    expect(screen.getByText('Host')).toBeInTheDocument();
    expect(screen.getByText('Not ready')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Start game' })).toBeNull();

    await userEvent.click(screen.getByRole('button', { name: 'I am ready' }));
    expect(fake.emitted.at(-1)).toEqual({ event: 'player:ready', payload: { ready: true } });
  });

  it('host start button follows readiness and updates arrive live', async () => {
    saveRoom({ code: 'ABCDE', playerId: 'h1', token: 't'.repeat(32), nickname: 'Asha' });
    fake.ackWith = (e) => (e === 'room:rejoin' ? { ok: true, room: room() } : { ok: true });
    renderAt('/room/ABCDE');
    act(() => fake.fire('connect'));

    const start = await screen.findByRole('button', { name: 'Start game' });
    expect(start).toBeDisabled();
    expect(screen.getByText('Waiting for everyone to be ready.')).toBeInTheDocument();

    const ready = room();
    ready.players[1]!.ready = true;
    act(() => fake.fire('room:updated', ready));
    expect(screen.getByRole('button', { name: 'Start game' })).toBeEnabled();
    await userEvent.click(screen.getByRole('button', { name: 'Start game' }));
    expect(fake.emitted.at(-1)?.event).toBe('game:start');
  });

  it('shows a reconnecting banner, then rejoins automatically', async () => {
    saveRoom({ code: 'ABCDE', playerId: 'g1', token: 't'.repeat(32), nickname: 'Ravi' });
    fake.ackWith = (e) => (e === 'room:rejoin' ? { ok: true, room: room() } : { ok: true });
    renderAt('/room/ABCDE');
    act(() => fake.fire('connect'));
    await screen.findByText('ABCDE');

    act(() => fake.fire('disconnect', 'transport close'));
    expect(screen.getByText(/Reconnecting/)).toBeInTheDocument();
    act(() => fake.fire('connect'));
    await waitFor(() => expect(screen.queryByText(/Reconnecting/)).toBeNull());
    expect(fake.emitted.filter((e) => e.event === 'room:rejoin')).toHaveLength(2);
  });

  it('shows an ended message and clears credentials when the host closes the room', async () => {
    saveRoom({ code: 'ABCDE', playerId: 'g1', token: 't'.repeat(32), nickname: 'Ravi' });
    fake.ackWith = (e) => (e === 'room:rejoin' ? { ok: true, room: room() } : { ok: true });
    renderAt('/room/ABCDE');
    act(() => fake.fire('connect'));
    await screen.findByText('ABCDE');
    act(() => fake.fire('room:closed', { reason: 'The host closed the room.' }));
    expect(await screen.findByText('The host closed the room.')).toBeInTheDocument();
    expect(loadRoom('ABCDE')).toBeNull();
  });

  it('treats a rejected rejoin as the room being gone', async () => {
    saveRoom({ code: 'ABCDE', playerId: 'g1', token: 't'.repeat(32), nickname: 'Ravi' });
    fake.ackWith = () => ({
      ok: false,
      code: 'UNAUTHORIZED',
      message: 'Invalid room credentials.',
    });
    renderAt('/room/ABCDE');
    act(() => fake.fire('connect'));
    expect(await screen.findByText('This room is no longer available.')).toBeInTheDocument();
  });
});
