import type { GameMount } from './types';

export interface ArcadeEntry {
  load: () => Promise<GameMount>;
  /** Which on-screen touch controls to show on phones and tablets. */
  controls?: 'runner' | 'racer' | 'dpad';
  /** Keyboard hint shown under the stage. */
  keys: string;
}

/** Real-time games brought over from GameVerse. Each is code-split and loads only when played. */
export const ARCADE_REGISTRY: Record<string, ArcadeEntry> = {
  'turbo-racing': {
    load: () => import('./games/TurboRacing').then((m) => m.mountTurboRacing),
    controls: 'racer',
    keys: 'Left and right arrows (or A and D) to steer, Space for nitro, Down to brake.',
  },
  'jewel-blast': {
    load: () => import('./games/JewelBlast').then((m) => m.mountJewelBlast),
    keys: 'Tap a jewel, then tap a neighbouring jewel to swap them.',
  },
  'sky-runner': {
    load: () => import('./games/SkyRunner').then((m) => m.mountSkyRunner),
    controls: 'runner',
    keys: 'Left and right arrows (or A and D) to change lane, Space or Up to jump.',
  },
  'color-sort': {
    load: () => import('./games/ColorSort').then((m) => m.mountColorSort),
    keys: 'Tap a tube, then tap where to pour.',
  },
  'treasure-hunt': {
    load: () => import('./games/TreasureHunt').then((m) => m.mountTreasureHunt),
    controls: 'dpad',
    keys: 'Arrow keys or WASD to move. On a phone, use the on-screen arrows.',
  },
  'party-challenge': {
    load: () => import('./games/PartyChallenge').then((m) => m.mountPartyChallenge),
    keys: 'Tap or click when the game asks you to.',
  },
};
