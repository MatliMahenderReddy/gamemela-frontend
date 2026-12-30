import { emojiQuiz } from './emoji-quiz';
import { guessTheMovie } from './guess-the-movie';
import { rapidFire } from './rapid-fire';
import { spinTheWheel } from './spin-the-wheel';
import { truthOrDare } from './truth-or-dare';
import type { GameModule } from './types';

export * from './types';
export * from './quiz';
export * from './rapid-fire';
export * from './spin-the-wheel';
export * from './truth-or-dare';
export { emojiQuiz, guessTheMovie, rapidFire, spinTheWheel, truthOrDare };

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type AnyGameModule = GameModule<any, any, any>;

export const GAME_MODULES: Record<string, AnyGameModule> = {
  'emoji-quiz': emojiQuiz,
  'guess-the-movie': guessTheMovie,
  'rapid-fire': rapidFire,
  'spin-the-wheel': spinTheWheel,
  'truth-or-dare': truthOrDare,
};
export * from './online';
export * from './tic-tac-toe';
export * from './ludo';
export * from './would-you-rather';
export * from './who-knows-me-best';
export * from './dumb-charades';
export * from './turbo-racing';
