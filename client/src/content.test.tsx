import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { GAMES, summarize, type QuizPack } from '@gamemela/shared';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { App } from './App';
import i18n, { setUiLanguage } from './i18n';

const pack: QuizPack = {
  id: 'telugu-riddles-te-1',
  game: 'telugu-riddles',
  title: 'తెలుగు పొడుపు కథలు',
  language: 'te',
  ageGroup: 'kids',
  rating: 'G',
  version: 1,
  items: ['చంద్రుడు', 'సూర్యుడు', 'గొడుగు'].map((w, i) => ({
    id: `r${i}`,
    category: 'ఆకాశం',
    clues: [`మొదటి క్లూ ${i}`, 'రెండవ క్లూ'],
    answers: [w, `latin${i}`],
    reveal: w,
  })),
};

function api(packsResponse: () => { status?: number; body?: unknown }) {
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string) => {
      let r: { status?: number; body?: unknown };
      if (url.startsWith('/api/games/'))
        r = { body: { game: GAMES.find((g) => url.endsWith(g.slug)) } };
      else if (url.startsWith('/api/packs/')) r = { body: { pack } };
      else if (url.startsWith('/api/packs')) r = packsResponse();
      else r = { body: { games: GAMES.slice(0, 3) } };
      const status = r.status ?? 200;
      return { ok: status < 400, status, json: async () => r.body };
    }),
  );
}
const renderAt = (path: string) =>
  render(
    <MemoryRouter initialEntries={[path]}>
      <App />
    </MemoryRouter>,
  );

afterEach(() => {
  vi.unstubAllGlobals();
  setUiLanguage('en');
  localStorage.clear();
});

describe('Telugu Riddles (content from a pack, no code)', () => {
  it('loads the pack, shows Telugu clues with lang="te", and accepts Telugu or English-letter answers', async () => {
    api(() => ({ body: { packs: [summarize(pack)] } }));
    renderAt('/play/telugu-riddles');
    await userEvent.click(await screen.findByRole('button', { name: /Start Telugu Riddles/ }));

    const clue = await screen.findByText(/మొదటి క్లూ \d/);
    expect(clue).toHaveAttribute('lang', 'te');
    const input = screen.getByLabelText('Your answer');
    expect(input).toHaveAttribute('lang', 'te');
    expect(screen.getByText(/Type in Telugu or in English letters/)).toBeInTheDocument();

    const i = /(\d)$/.exec(clue.textContent ?? '')![1]!;
    // English-letter spelling, wrong case and stray spaces: still correct
    await userEvent.type(input, `  LATIN${i} `);
    await userEvent.click(screen.getByRole('button', { name: 'Check answer' }));
    expect(await screen.findByText(/Correct!/)).toBeInTheDocument();
  });

  it('accepts the Telugu-script answer too', async () => {
    api(() => ({ body: { packs: [summarize(pack)] } }));
    renderAt('/play/telugu-riddles');
    await userEvent.click(await screen.findByRole('button', { name: /Start Telugu Riddles/ }));
    const clue = await screen.findByText(/మొదటి క్లూ \d/);
    const i = Number(/(\d)$/.exec(clue.textContent ?? '')![1]);
    await userEvent.type(screen.getByLabelText('Your answer'), pack.items[i]!.reveal);
    await userEvent.click(screen.getByRole('button', { name: 'Check answer' }));
    expect(await screen.findByText(/Correct!/)).toBeInTheDocument();
  });

  it('shows a friendly error with retry when no pack is available', async () => {
    api(() => ({ body: { packs: [] } }));
    renderAt('/play/telugu-riddles');
    expect(await screen.findByText(/No question packs are available/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /try again/i })).toBeInTheDocument();
  });

  it('rejects a malformed pack from the server instead of crashing the game', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string) => {
        const body = url.startsWith('/api/games/')
          ? { game: GAMES.find((g) => g.slug === 'telugu-riddles') }
          : url.startsWith('/api/packs/')
            ? { pack: { ...pack, items: [{ id: 'x', clues: [] }] } }
            : { packs: [summarize(pack)] };
        return { ok: true, status: 200, json: async () => body };
      }),
    );
    renderAt('/play/telugu-riddles');
    expect(await screen.findByRole('button', { name: /try again/i })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Start Telugu Riddles/ })).toBeNull();
  });
});

describe('UI language', () => {
  it('is English by default with no language picker, and translations still apply when set', async () => {
    api(() => ({ body: { packs: [] } }));
    renderAt('/');
    expect(screen.getByRole('link', { name: 'Games' })).toBeInTheDocument();
    expect(screen.queryByLabelText('Language')).toBeNull();
    expect(document.documentElement.lang).toBe('en');
    await act(async () => setUiLanguage('te'));
    expect(await screen.findByRole('link', { name: 'ఆటలు' })).toBeInTheDocument();
    expect(document.documentElement.lang).toBe('te');
  });

  it('every language file has exactly the same keys as English', () => {
    const keys = (o: unknown, p = ''): string[] =>
      Object.entries(o as Record<string, unknown>).flatMap(([k, v]) =>
        typeof v === 'object' && v ? keys(v, `${p}${k}.`) : [`${p}${k}`],
      );
    const en = keys(i18n.getResourceBundle('en', 'translation')).sort();
    for (const lng of ['te', 'hi'])
      expect(keys(i18n.getResourceBundle(lng, 'translation')).sort(), lng).toEqual(en);
  });
});
