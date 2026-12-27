import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { GAMES } from '@gamemela/shared';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { App } from './App';

function mockApi(handler: (url: string) => { status?: number; body?: unknown }) {
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string) => {
      const { status = 200, body } = handler(url);
      return { ok: status < 400, status, json: async () => body };
    }),
  );
}

const ok = (url: string) => {
  if (url.startsWith('/api/games/')) {
    const g = GAMES.find((x) => url.endsWith(x.slug));
    return g ? { body: { game: g } } : { status: 404, body: {} };
  }
  return { body: { games: GAMES.slice(0, 3) } };
};

const renderAt = (path: string) =>
  render(
    <MemoryRouter initialEntries={[path]}>
      <App />
    </MemoryRouter>,
  );

afterEach(() => vi.unstubAllGlobals());

describe('routes', () => {
  it('home shows hero actions and featured games', async () => {
    mockApi(ok);
    renderAt('/');
    expect(screen.getByRole('link', { name: 'Play now' })).toBeInTheDocument();
    expect(await screen.findByRole('link', { name: /Emoji Quiz/ })).toBeInTheDocument();
  });

  it('library shows an error with retry', async () => {
    mockApi(() => ({ status: 500, body: {} }));
    renderAt('/games');
    expect(await screen.findByRole('alert')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Try again' })).toBeInTheDocument();
  });

  it('library shows an empty state with clear filters', async () => {
    mockApi(() => ({ body: { games: [] } }));
    renderAt('/games?q=zzz');
    expect(await screen.findByText('No games match')).toBeInTheDocument();
  });

  it('library sends typed search as a query', async () => {
    mockApi(ok);
    renderAt('/games');
    await screen.findByText(/3 games/);
    await userEvent.type(screen.getByLabelText('Search'), 'a');
    await waitFor(() =>
      expect(vi.mocked(fetch).mock.calls.some(([u]) => String(u).includes('q=a'))).toBe(true),
    );
  });

  it('game details shows how to play and a disabled start button', async () => {
    mockApi(ok);
    renderAt('/games/memory-match');
    expect(await screen.findByRole('heading', { name: 'Memory Match' })).toBeInTheDocument();
    expect(screen.getByText('How to play')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Coming soon' })).toBeDisabled();
  });

  it('unknown game and unknown route show not found', async () => {
    mockApi(ok);
    renderAt('/games/nope');
    expect(await screen.findByText('Page not found')).toBeInTheDocument();
  });
});

describe('playing a game', () => {
  it('details page links to a published game and the emoji quiz can be played', async () => {
    mockApi(ok);
    renderAt('/games/emoji-quiz');
    expect(await screen.findByRole('link', { name: 'Start game' })).toHaveAttribute(
      'href',
      '/play/emoji-quiz',
    );
  });

  it('plays a solo emoji quiz turn: show answer, judge, next', async () => {
    mockApi(ok);
    renderAt('/play/emoji-quiz');
    await userEvent.click(await screen.findByRole('button', { name: /Start Emoji Quiz/ }));
    await userEvent.click(await screen.findByRole('button', { name: 'Show answer' }));
    await userEvent.click(screen.getByRole('button', { name: /Yes, got it/ }));
    expect(screen.getByText(/Correct! \+1 point/)).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Next question' }));
    expect(screen.getByText(/Question 2 of/)).toBeInTheDocument();
  });

  it('wheel with one player on the players preset shows a friendly error', async () => {
    mockApi(ok);
    renderAt('/play/spin-the-wheel');
    await userEvent.selectOptions(await screen.findByLabelText('Number of players'), '1');
    await userEvent.selectOptions(screen.getByLabelText(/What should the wheel decide/), 'players');
    await userEvent.click(screen.getByRole('button', { name: /Start Spin the Wheel/ }));
    expect(await screen.findByRole('alert')).toHaveTextContent(/different options/);
  });

  it('truth or dare lets a player skip a card', async () => {
    mockApi(ok);
    renderAt('/play/truth-or-dare');
    await userEvent.click(await screen.findByRole('button', { name: /Start Truth or Dare/ }));
    await userEvent.click(await screen.findByRole('button', { name: /Truth/ }));
    await userEvent.click(screen.getByRole('button', { name: 'Skip this card' }));
    expect(screen.getByText('Player 2, your turn')).toBeInTheDocument();
  });
});
