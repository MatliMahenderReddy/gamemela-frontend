import { z } from 'zod';
import { WHEEL_PRESETS } from '../content/prompts';
import { nextInt } from '../rng';
import { GameError, validatePlayers, type GameModule, type Player } from './types';

export const MIN_OPTIONS = 2;
export const MAX_OPTIONS = 12;
export const MAX_OPTION_LENGTH = 40;

export interface WheelState {
  players: Player[];
  options: string[];
  seed: number;
  spinCount: number;
  resultIndex: number | null;
  history: string[];
}

export type WheelAction = { type: 'spin' } | { type: 'setOptions'; options: string[] };

export const wheelSettingsSchema = z.object({
  preset: z.enum(['players', 'challenges', 'yesno', 'custom']).default('challenges'),
  custom: z.string().max(1000).default(''),
});
export type WheelSettings = z.infer<typeof wheelSettingsSchema>;

/** Split on newlines or commas, trim, drop blanks and duplicates, cap length/count. */
export function parseOptions(raw: string): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const part of raw.split(/[\n,]/)) {
    const v = part.trim().slice(0, MAX_OPTION_LENGTH);
    const key = v.toLowerCase();
    if (v && !seen.has(key)) {
      seen.add(key);
      out.push(v);
    }
  }
  return out;
}

function checkOptions(options: string[]): string[] {
  const clean = parseOptions(options.join('\n'));
  if (clean.length < MIN_OPTIONS || clean.length > MAX_OPTIONS) {
    throw new GameError('BAD_OPTIONS', `Use ${MIN_OPTIONS}–${MAX_OPTIONS} different options.`);
  }
  return clean;
}

export const spinTheWheel: GameModule<WheelState, WheelAction, WheelSettings> = {
  slug: 'spin-the-wheel',
  minPlayers: 1,
  maxPlayers: 10,
  competitive: false,
  settingsSchema: wheelSettingsSchema,
  defaultSettings: { preset: 'challenges', custom: '' },

  init({ players, settings, seed }) {
    validatePlayers(players, 1, 10);
    const raw =
      settings.preset === 'players'
        ? players.map((p) => p.nickname)
        : settings.preset === 'custom'
          ? parseOptions(settings.custom)
          : [...WHEEL_PRESETS[settings.preset]];
    return {
      players,
      options: checkOptions(raw),
      seed,
      spinCount: 0,
      resultIndex: null,
      history: [],
    };
  },

  reduce(s, a) {
    if (a.type === 'setOptions') {
      return { ...s, options: checkOptions(a.options), resultIndex: null };
    }
    const [index, seed] = nextInt(s.seed, s.options.length);
    return {
      ...s,
      seed,
      spinCount: s.spinCount + 1,
      resultIndex: index,
      history: [...s.history, s.options[index]!].slice(-20),
    };
  },

  getActivePlayerId: () => null,
  isFinished: () => false,
  getResults: () => ({ scores: {}, winnerIds: [] }),
};
