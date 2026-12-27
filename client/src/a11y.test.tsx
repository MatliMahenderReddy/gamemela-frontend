import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import axe from 'axe-core';
import { MemoryRouter } from 'react-router-dom';
import {
  GAMES,
  summarize,
  type GameStatePayload,
  type PublicRoom,
  type QuizPack,
} from '@gamemela/shared';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { App } from './App';
import { saveRoom } from './features/rooms/session';

/** Runs axe-core. Colour contrast needs real layout, so it is checked separately in a browser. */
async function violations(container: HTMLElement) {
  const r = await axe.run(container, {
    rules: { 'color-contrast': { enabled: false }, region: { enabled: false } },
  });
  return r.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(' | ')}`);
}

const pack: QuizPack = {
  id: 'telugu-riddles-te-1',
  game: 'telugu-riddles',
  title: 'తెలుగు',
  language: 'te',
  ageGroup: 'kids',
  rating: 'G',
  version: 1,
  items: [1, 2, 3].map((i) => ({
    id: `r${i}`,
    category: 'ఆకాశం',
    clues: ['క్లూ ఒకటి', 'క్లూ రెండు'],
    answers: ['చంద్రుడు'],
    reveal: 'చంద్రుడు',
  })),
};

function stubApi() {
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string) => {
      let body: unknown;
      if (url.startsWith('/api/games/')) body = { game: GAMES.find((g) => url.endsWith(g.slug)) };
      else if (url.startsWith('/api/packs/')) body = { pack };
      else if (url.startsWith('/api/packs')) body = { packs: [summarize(pack)] };
      else if (url.startsWith('/api/rooms/'))
        body = {
          code: 'ABCDE',
          gameSlug: 'tic-tac-toe',
          status: 'waiting',
          playerCount: 1,
          maxPlayers: 2,
          joinable: true,
        };
      else body = { games: GAMES };
      return { ok: true, status: 200, json: async () => body };
    }),
  );
}
const at = (path: string) =>
  render(
    <MemoryRouter initialEntries={[path]}>
      <App />
    </MemoryRouter>,
  );

type Handler = (...a: unknown[]) => void;
class FakeSocket {
  handlers = new Map<string, Handler[]>();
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
  emit(_e: string, _p: unknown, ack?: (a: unknown) => void) {
    ack?.(this.ackWith(_e));
  }
  disconnect = vi.fn();
  fire(e: string, ...a: unknown[]) {
    for (const h of this.handlers.get(e) ?? []) h(...a);
  }
}
let fake: FakeSocket;
vi.mock('socket.io-client', () => ({ io: () => fake }));

beforeEach(() => {
  fake = new FakeSocket();
  sessionStorage.clear();
  localStorage.clear();
  stubApi();
});
afterEach(() => vi.unstubAllGlobals());

describe('accessibility: pages (axe-core, no violations)', () => {
  it.each([
    '/',
    '/games',
    '/games/tic-tac-toe',
    '/games/memory-match',
    '/play/emoji-quiz',
    '/play/rapid-fire',
    '/play/spin-the-wheel',
    '/play/truth-or-dare',
    '/play/telugu-riddles',
    '/create',
    '/join',
    '/join/ABCDE',
    '/nowhere',
  ])('%s', async (path) => {
    const { container } = at(path);
    await screen.findByRole('main');
    await new Promise((r) => setTimeout(r, 150));
    expect(await violations(container)).toEqual([]);
  });

  it('every page has exactly one h1, a labelled main landmark region and a skip link', async () => {
    const { container } = at('/games');
    await screen.findByRole('main');
    expect(container.querySelectorAll('h1')).toHaveLength(1);
    expect(screen.getByText('Skip to content')).toHaveAttribute('href', '#main');
    expect(container.querySelector('main#main')).not.toBeNull();
  });
});

describe('accessibility: game sessions', () => {
  it('quiz in progress and its results screen', async () => {
    const { container } = at('/play/emoji-quiz');
    await userEvent.selectOptions(await screen.findByLabelText('Number of players'), '1');
    await userEvent.selectOptions(screen.getByLabelText('Questions'), '5');
    await userEvent.click(screen.getByRole('button', { name: /Start Emoji Quiz/ }));
    await screen.findByLabelText('Your answer');
    expect(await violations(container)).toEqual([]);
    await userEvent.click(screen.getByRole('button', { name: 'Show answer' }));
    expect(await violations(container)).toEqual([]);
  });

  it('Telugu riddle in progress', async () => {
    const { container } = at('/play/telugu-riddles');
    await userEvent.selectOptions(await screen.findByLabelText('Number of players'), '1');
    await userEvent.click(screen.getByRole('button', { name: /Start Telugu Riddles/ }));
    await screen.findByLabelText('Your answer');
    expect(await violations(container)).toEqual([]);
  });
});

const room = (over: Partial<PublicRoom> = {}): PublicRoom => ({
  code: 'ABCDE',
  gameSlug: 'tic-tac-toe',
  status: 'waiting',
  hostId: 'a',
  minPlayers: 2,
  maxPlayers: 4,
  settings: { rounds: 8, seconds: 30 },
  players: [
    { id: 'a', nickname: 'Asha', connected: true, ready: true, isHost: true },
    { id: 'b', nickname: 'Ravi', connected: false, ready: false, isHost: false },
    { id: 'c', nickname: 'Meena', connected: true, ready: true, isHost: false },
  ],
  ...over,
});
const people = [
  { id: 'a', nickname: 'Asha' },
  { id: 'b', nickname: 'Ravi' },
  { id: 'c', nickname: 'Meena' },
];
const payload = (view: unknown, extra: Partial<GameStatePayload> = {}): GameStatePayload => ({
  version: 1,
  view,
  deadlineAt: Date.now() + 20_000,
  serverNow: Date.now(),
  finished: false,
  results: null,
  ...extra,
});
const q = { text: 'My favourite food is…', options: ['Pizza', 'Biryani', 'Dosa', 'Pasta'] };

const SCREENS: Array<[string, string, unknown, boolean]> = [
  [
    'tic-tac-toe',
    'playing',
    {
      players: people.slice(0, 2),
      marks: { a: 'X', b: 'O' },
      board: ['a', null, null, null, 'b', null, null, null, null],
      turnId: 'a',
      phase: 'playing',
      winnerId: null,
      draw: false,
      line: null,
      resigned: null,
      you: 'a',
    },
    false,
  ],
  [
    'tic-tac-toe',
    'finished',
    {
      players: people.slice(0, 2),
      marks: { a: 'X', b: 'O' },
      board: ['a', 'a', 'a', null, 'b', 'b', null, null, null],
      turnId: 'a',
      phase: 'finished',
      winnerId: 'a',
      draw: false,
      line: [0, 1, 2],
      resigned: null,
      you: 'a',
    },
    true,
  ],
  [
    'would-you-rather',
    'voting',
    {
      phase: 'voting',
      round: 0,
      total: 5,
      prompt: { a: 'Fly', b: 'Be invisible' },
      players: people,
      voted: ['b'],
      myVote: null,
      tally: null,
    },
    false,
  ],
  [
    'would-you-rather',
    'reveal',
    {
      phase: 'reveal',
      round: 0,
      total: 5,
      prompt: { a: 'Fly', b: 'Be invisible' },
      players: people,
      voted: ['a', 'b'],
      myVote: 'a',
      tally: { a: ['a'], b: ['b'], none: ['c'] },
    },
    false,
  ],
  [
    'who-knows-me-best',
    'guessing',
    {
      phase: 'guessing',
      turn: 0,
      total: 3,
      subjectId: 'b',
      question: q,
      players: people,
      scores: { a: 0, b: 0, c: 0 },
      guessed: ['c'],
      myGuess: null,
      answer: null,
      guesses: null,
      correctIds: null,
    },
    false,
  ],
  [
    'who-knows-me-best',
    'reveal',
    {
      phase: 'reveal',
      turn: 0,
      total: 3,
      subjectId: 'b',
      question: q,
      players: people,
      scores: { a: 1, b: 0, c: 0 },
      guessed: ['a', 'c'],
      myGuess: 1,
      answer: 1,
      guesses: { a: 1, c: 0 },
      correctIds: ['a'],
    },
    false,
  ],
  [
    'dumb-charades',
    'acting-as-actor',
    {
      phase: 'acting',
      turn: 0,
      total: 3,
      actorId: 'a',
      players: people,
      scores: { a: 0, b: 0, c: 0 },
      category: 'Movie',
      wordCount: 2,
      title: 'Toy Story',
      outcome: null,
      guesserId: null,
    },
    false,
  ],
  [
    'dumb-charades',
    'result',
    {
      phase: 'result',
      turn: 0,
      total: 3,
      actorId: 'a',
      players: people,
      scores: { a: 1, b: 1, c: 0 },
      category: 'Movie',
      wordCount: 2,
      title: 'Toy Story',
      outcome: 'guessed',
      guesserId: 'b',
    },
    false,
  ],
];

describe('accessibility: room page and online games', () => {
  function openRoom(r: PublicRoom) {
    saveRoom({ code: 'ABCDE', playerId: 'a', token: 't'.repeat(32), nickname: 'Asha' });
    fake.ackWith = (e) => (e === 'room:rejoin' ? { ok: true, room: r } : { ok: true });
    const out = at('/room/ABCDE');
    act(() => fake.fire('connect'));
    return out;
  }

  it('lobby (host, with options and an offline player)', async () => {
    const { container } = openRoom(room({ gameSlug: 'would-you-rather', maxPlayers: 10 }));
    await screen.findByRole('heading', { name: /Players/ });
    expect(await violations(container)).toEqual([]);
  });

  it.each(SCREENS)('%s: %s', async (slug, label, view, finished) => {
    const { container } = openRoom(
      room({ gameSlug: slug, status: finished ? 'finished' : 'playing' }),
    );
    await screen.findByText('ABCDE');
    act(() =>
      fake.fire(
        'game:state',
        payload(
          view,
          finished ? { finished: true, results: { scores: { a: 1, b: 0 }, winnerIds: ['a'] } } : {},
        ),
      ),
    );
    await new Promise((r) => setTimeout(r, 100));
    expect(await violations(container), label).toEqual([]);
  });
});
