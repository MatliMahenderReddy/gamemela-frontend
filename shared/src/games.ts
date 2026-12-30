import { z } from 'zod';

export const GAME_CATEGORIES = [
  'guessing',
  'family',
  'couples',
  'brain',
  'board',
  'kids',
  'arcade',
  'puzzle',
  'racing',
] as const;
export const GAME_MODES = ['solo', 'oneDevice', 'online'] as const;
export const GAME_STATUSES = ['published', 'planned', 'disabled'] as const;

export const CATEGORY_LABELS: Record<(typeof GAME_CATEGORIES)[number], string> = {
  guessing: 'Guessing',
  family: 'Family & friends',
  couples: 'Couples',
  brain: 'Brain & memory',
  board: 'Board games',
  kids: 'Kids & elders',
  arcade: 'Arcade & adventure',
  puzzle: 'Puzzle',
  racing: 'Racing',
};

export const MODE_LABELS: Record<(typeof GAME_MODES)[number], string> = {
  solo: 'Solo',
  oneDevice: 'One device',
  online: 'Online',
};

export const LANGUAGE_LABELS: Record<string, string> = {
  en: 'English',
  te: 'తెలుగు (Telugu)',
  hi: 'हिन्दी (Hindi)',
};

export const gameMetaSchema = z.object({
  slug: z.string().regex(/^[a-z0-9-]+$/),
  title: z.string(),
  emoji: z.string(),
  category: z.enum(GAME_CATEGORIES),
  description: z.string(),
  minPlayers: z.number().int().min(1),
  maxPlayers: z.number().int().min(1),
  modes: z.array(z.enum(GAME_MODES)).min(1),
  languages: z.array(z.string()).min(1),
  estimatedMinutes: z.number().int().min(1),
  howToPlay: z.array(z.string()).min(1),
  status: z.enum(GAME_STATUSES),
});
export type GameMeta = z.infer<typeof gameMetaSchema>;

export const gamesQuerySchema = z.object({
  q: z.string().trim().max(50).optional(),
  category: z.enum(GAME_CATEGORIES).optional(),
  players: z.coerce.number().int().min(1).max(20).optional(),
  language: z.string().max(5).optional(),
  mode: z.enum(GAME_MODES).optional(),
});
export type GamesQuery = z.infer<typeof gamesQuerySchema>;

export const gamesListResponseSchema = z.object({ games: z.array(gameMetaSchema) });
export const gameResponseSchema = z.object({ game: gameMetaSchema });
export type GamesListResponse = z.infer<typeof gamesListResponseSchema>;

/** Pure filter shared by server (API) and any offline use. Disabled games are never listed. */
export function filterGames(games: readonly GameMeta[], query: GamesQuery): GameMeta[] {
  const q = query.q?.toLowerCase();
  return games.filter((g) => {
    if (g.status === 'disabled') return false;
    if (query.category && g.category !== query.category) return false;
    if (query.players && (query.players < g.minPlayers || query.players > g.maxPlayers))
      return false;
    if (query.language && !g.languages.includes(query.language)) return false;
    if (query.mode && !g.modes.includes(query.mode)) return false;
    if (q && !`${g.title} ${g.description}`.toLowerCase().includes(q)) return false;
    return true;
  });
}
