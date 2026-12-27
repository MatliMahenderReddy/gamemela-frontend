import { describe, expect, it } from 'vitest';
import { GAMES } from './catalogue';
import { filterGames, gameMetaSchema } from './games';

describe('catalogue', () => {
  it('has valid, unique entries', () => {
    for (const g of GAMES) {
      expect(gameMetaSchema.safeParse(g).success, g.slug).toBe(true);
      expect(g.minPlayers).toBeLessThanOrEqual(g.maxPlayers);
    }
    expect(new Set(GAMES.map((g) => g.slug)).size).toBe(GAMES.length);
  });
});

describe('filterGames', () => {
  it('returns everything for an empty query', () => {
    expect(filterGames(GAMES, {})).toHaveLength(GAMES.length);
  });
  it('filters by category', () => {
    const r = filterGames(GAMES, { category: 'board' });
    expect(r.map((g) => g.slug)).toEqual(['tic-tac-toe']);
  });
  it('filters by player count', () => {
    const r = filterGames(GAMES, { players: 1 });
    expect(r.every((g) => g.minPlayers <= 1)).toBe(true);
    expect(r.find((g) => g.slug === 'tic-tac-toe')).toBeUndefined();
  });
  it('filters by language and mode', () => {
    expect(filterGames(GAMES, { language: 'te' }).map((g) => g.slug)).toEqual(['telugu-riddles']);
    expect(filterGames(GAMES, { mode: 'solo', language: 'te' })).toHaveLength(1);
  });
  it('searches title case-insensitively', () => {
    expect(filterGames(GAMES, { q: 'MOVIE' }).map((g) => g.slug)).toContain('guess-the-movie');
  });
  it('never lists disabled games', () => {
    const disabled = { ...GAMES[0]!, slug: 'x', status: 'disabled' as const };
    expect(filterGames([disabled], {})).toEqual([]);
  });
});
