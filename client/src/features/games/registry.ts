import { lazy, type ComponentType, type LazyExoticComponent } from 'react';
import { createQuizModule, GAME_MODULES, type AnyGameModule, type Player } from '@gamemela/shared';

export interface ScreenProps {
  // Game-specific shapes live in each screen; the shell only passes them through.
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  state: any;
  /** Language of the game's content (e.g. 'te'), so text gets the right font and lang attribute. */
  lang?: string;
  dispatch: (action: unknown) => void;
  players: Player[];
  error: string | null;
}

export type SettingField =
  | { key: string; label: string; kind: 'select'; options: Array<[string, string]> }
  | {
      key: string;
      label: string;
      kind: 'textarea';
      placeholder: string;
      showWhen?: { key: string; equals: string };
    };

export interface GameEntry {
  module: AnyGameModule;
  /** Content comes from a question pack on the server; `module` is rebuilt with that pack's items. */
  packLanguage?: string;
  Screen: LazyExoticComponent<ComponentType<ScreenProps>>;
  fields: SettingField[];
}

const rounds = (label: string, values: number[]): SettingField => ({
  key: 'rounds',
  label,
  kind: 'select',
  options: values.map((v) => [String(v), String(v)]),
});

const quiz = lazy(() => import('./screens/QuizScreen').then((m) => ({ default: m.QuizScreen })));

export const GAME_REGISTRY: Record<string, GameEntry> = {
  'emoji-quiz': {
    module: GAME_MODULES['emoji-quiz']!,
    Screen: quiz,
    fields: [rounds('Questions', [5, 10, 15, 20])],
  },
  'guess-the-movie': {
    module: GAME_MODULES['guess-the-movie']!,
    Screen: quiz,
    fields: [rounds('Movies', [3, 5, 10, 15])],
  },
  // Pack-driven: the placeholder module only supplies player limits and option defaults.
  // Play swaps in the real item pool from /api/packs, so new riddles need no code change.
  'telugu-riddles': {
    module: createQuizModule({ slug: 'telugu-riddles', pool: [], minPlayers: 1, maxPlayers: 10 }),
    packLanguage: 'te',
    Screen: quiz,
    fields: [rounds('Riddles', [3, 5, 10, 15])],
  },
  'rapid-fire': {
    module: GAME_MODULES['rapid-fire']!,
    Screen: lazy(() => import('./screens/RapidScreen').then((m) => ({ default: m.RapidScreen }))),
    fields: [
      {
        key: 'seconds',
        label: 'Seconds per turn',
        kind: 'select',
        options: [15, 30, 45, 60, 90].map((v) => [String(v), `${v}`]),
      },
    ],
  },
  'spin-the-wheel': {
    module: GAME_MODULES['spin-the-wheel']!,
    Screen: lazy(() => import('./screens/WheelScreen').then((m) => ({ default: m.WheelScreen }))),
    fields: [
      {
        key: 'preset',
        label: 'What should the wheel decide?',
        kind: 'select',
        options: [
          ['challenges', 'Fun challenges'],
          ['players', 'Who goes next (players)'],
          ['yesno', 'Yes / No / Maybe'],
          ['custom', 'My own list'],
        ],
      },
      {
        key: 'custom',
        label: 'Your options (one per line or comma-separated, 2–12)',
        kind: 'textarea',
        placeholder: 'Pizza\nBiryani\nDosa',
        showWhen: { key: 'preset', equals: 'custom' },
      },
    ],
  },
  'truth-or-dare': {
    module: GAME_MODULES['truth-or-dare']!,
    Screen: lazy(() => import('./screens/TodScreen').then((m) => ({ default: m.TodScreen }))),
    fields: [
      {
        key: 'level',
        label: 'Card style',
        kind: 'select',
        options: [
          ['kids', 'Kids (gentle)'],
          ['family', 'Family (mild and funny)'],
        ],
      },
      rounds('Turns each', [1, 2, 3, 5, 10]),
    ],
  },
};
