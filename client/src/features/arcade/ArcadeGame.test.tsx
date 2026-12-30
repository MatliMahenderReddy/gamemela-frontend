import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import type { GameMeta } from '@gamemela/shared';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { getProgress, resetProgress } from '../progress/store';
import { ArcadeGame } from './ArcadeGame';
import type { ArcadeEntry } from './registry';
import type { GameCallbacks, GameHandle, GameMount } from './types';

const game = {
  slug: 'sky-runner',
  title: 'Sky Runner',
  tagline: 'Run',
  description: 'Run',
  category: 'arcade',
  modes: ['solo'],
  minPlayers: 1,
  maxPlayers: 1,
  howToPlay: ['Run'],
  status: 'published',
} as unknown as GameMeta;

let cb: GameCallbacks;
let handle: GameHandle;
const mount: GameMount = (_el, callbacks) => {
  cb = callbacks;
  handle = { destroy: vi.fn(), pause: vi.fn(), resume: vi.fn(), control: vi.fn() };
  return handle;
};
const entry = (over: Partial<ArcadeEntry> = {}): ArcadeEntry => ({
  load: () => Promise.resolve(mount),
  keys: 'Arrows to move',
  ...over,
});
const show = (e: ArcadeEntry = entry()) =>
  render(
    <MemoryRouter>
      <ArcadeGame game={game} entry={e} />
    </MemoryRouter>,
  );

beforeEach(() => {
  localStorage.clear();
  resetProgress();
});

describe('ArcadeGame', () => {
  it('mounts the game, shows the live score and keyboard help', async () => {
    show();
    await waitFor(() => expect(cb).toBeDefined());
    act(() => cb.onScore(120));
    expect(screen.getByLabelText('Score')).toHaveTextContent('120');
    expect(screen.getByText('Arrows to move')).toBeInTheDocument();
  });

  it('pauses and resumes the running game', async () => {
    show();
    await waitFor(() => expect(handle).toBeDefined());
    await userEvent.click(screen.getByRole('button', { name: 'Pause' }));
    expect(handle.pause).toHaveBeenCalled();
    await userEvent.click(screen.getAllByRole('button', { name: /resume/i })[0]!);
    expect(handle.resume).toHaveBeenCalled();
  });

  it('rewards a finished run exactly once and shows the reward', async () => {
    show();
    await waitFor(() => expect(cb).toBeDefined());
    act(() => cb.onEnd({ won: true, score: 1000 }));
    // 10 + 40 + min(100, 200) coins; min(500, 500) + 100 xp.
    expect(await screen.findByText(/\+150/)).toBeInTheDocument();
    expect(getProgress().coins).toBe(150);
    act(() => cb.onEnd({ won: true, score: 1000 }));
    expect(getProgress().coins).toBe(150);
    expect(getProgress().games['sky-runner']?.plays).toBe(1);
  });

  it('restart gives a fresh run that can be rewarded again', async () => {
    show();
    await waitFor(() => expect(cb).toBeDefined());
    act(() => cb.onEnd({ won: false, score: 0 }));
    await screen.findByText(/\+10/);
    const first = handle;
    await userEvent.click(screen.getByRole('button', { name: 'Restart' }));
    await waitFor(() => expect(first.destroy).toHaveBeenCalled());
    await waitFor(() => expect(handle).not.toBe(first));
    act(() => cb.onEnd({ won: false, score: 0 }));
    await waitFor(() => expect(getProgress().games['sky-runner']?.plays).toBe(2));
    expect(getProgress().coins).toBe(20);
  });

  it('shows touch controls only for games that define them, and forwards presses', async () => {
    const { unmount } = show(entry({ controls: 'runner' }));
    await waitFor(() => expect(handle).toBeDefined());
    await userEvent.click(screen.getByRole('button', { name: 'Jump' }));
    expect(handle.control).toHaveBeenCalledWith('jump');
    unmount();
    show(entry());
    expect(screen.queryByTestId('touch-controls')).toBeNull();
  });

  it('tells the player when the game fails to load instead of showing a blank stage', async () => {
    show(entry({ load: () => Promise.reject(new Error('boom')) }));
    expect(await screen.findByRole('alert')).toHaveTextContent(/boom|could not/i);
  });

  it('destroys the game when leaving the page', async () => {
    const { unmount } = show();
    await waitFor(() => expect(handle).toBeDefined());
    unmount();
    expect(handle.destroy).toHaveBeenCalled();
  });

  it('covers the whole screen when the browser supports it, with a quit button and touch controls over the game', async () => {
    vi.stubGlobal('matchMedia', (q: string) => ({
      matches: true,
      media: q,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    }));
    try {
      const { container } = show(entry({ controls: 'racer' }));
      await waitFor(() => expect(handle).toBeDefined());
      const cover = container.firstElementChild as HTMLElement;
      expect(cover.className).toContain('fixed');
      expect(document.body.style.overflow).toBe('hidden');
      expect(screen.getByRole('button', { name: 'Quit game' })).toBeInTheDocument();
      // controls are inside the game area, not below it
      expect(screen.getByRole('region').contains(screen.getByTestId('touch-controls'))).toBe(true);
    } finally {
      vi.unstubAllGlobals();
    }
  });
});
