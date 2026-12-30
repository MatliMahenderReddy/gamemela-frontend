import { beforeEach, describe, expect, it } from 'vitest';
import { getProgress, recordSession, resetProgress } from './store';

const base = { slug: 'color-sort', score: 400, won: true, finished: true };

describe('progress store', () => {
  beforeEach(() => {
    localStorage.clear();
    resetProgress();
  });

  it('rewards a finished game and saves it to localStorage', () => {
    const r = recordSession({ ...base, sessionId: 'a' });
    expect(r.coins).toBeGreaterThan(0);
    expect(getProgress().coins).toBe(r.coins);
    const saved = JSON.parse(localStorage.getItem('gamemela.progress.v1')!);
    expect(saved.coins).toBe(r.coins);
    expect(saved.games['color-sort'].best).toBe(400);
  });

  it('does not reward the same session twice', () => {
    recordSession({ ...base, sessionId: 'a' });
    const coins = getProgress().coins;
    const again = recordSession({ ...base, sessionId: 'a' });
    expect(again.duplicate).toBe(true);
    expect(getProgress().coins).toBe(coins);
  });

  it('gives nothing for a game that was not finished', () => {
    recordSession({ ...base, sessionId: 'b', finished: false });
    expect(getProgress().coins).toBe(0);
    expect(getProgress().sessions).toHaveLength(0);
  });

  it('ignores a corrupt stored value', () => {
    localStorage.setItem('gamemela.progress.v1', '{"v":1,"coins":"lots"}');
    const r = recordSession({ ...base, sessionId: 'c' });
    expect(getProgress().coins).toBe(r.coins);
  });
});
