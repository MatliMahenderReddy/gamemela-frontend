import { dumbCharades } from './dumb-charades';
import { ludo } from './ludo';
import { ticTacToe } from './tic-tac-toe';
import { turboRacing } from './turbo-racing';
import type { OnlineGameModule } from './types';
import { whoKnowsMeBest } from './who-knows-me-best';
import { wouldYouRather } from './would-you-rather';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type AnyOnlineModule = OnlineGameModule<any, any, any, any>;

export const ONLINE_GAME_MODULES: Record<string, AnyOnlineModule> = {
  'tic-tac-toe': ticTacToe,
  ludo,
  'would-you-rather': wouldYouRather,
  'who-knows-me-best': whoKnowsMeBest,
  'dumb-charades': dumbCharades,
  'turbo-racing': turboRacing,
};

export { dumbCharades, ludo, ticTacToe, turboRacing, whoKnowsMeBest, wouldYouRather };
