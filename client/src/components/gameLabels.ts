import { MODE_LABELS, type GameMeta } from '@gamemela/shared';

/**
 * Editorial lists. We do not collect play statistics, so "new" and "featured" are hand-picked, and the
 * UI never shows counts of players or plays.
 */
export const NEW_SLUGS = [
  'turbo-racing',
  'jewel-blast',
  'sky-runner',
  'color-sort',
  'treasure-hunt',
  'party-challenge',
] as const;

export const isNew = (slug: string) => (NEW_SLUGS as readonly string[]).includes(slug);

/** Short, real facts about how a game is played, from its metadata. */
export function modeChips(g: Pick<GameMeta, 'modes'>): string[] {
  const order = ['online', 'oneDevice', 'solo'] as const;
  return order.filter((m) => g.modes.includes(m)).map((m) => MODE_LABELS[m]);
}
