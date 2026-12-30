/** Contract every real-time (arcade) game implements. Games draw into a plain element. */
export interface GameResult {
  won: boolean;
  score: number;
  /** Ignored: Game Mela pays rewards through the shared reward system. */
  coins?: number;
}

export interface PeerState {
  id: string;
  name: string;
  /** lateral position on the road */
  x: number;
  /** distance travelled along the track (m) */
  d: number;
  /** speed (m/s) used to extrapolate between updates */
  v: number;
}

export interface GameOptions {
  /** Shared seed so every player in a room gets the same track/traffic. */
  seed?: number;
}

export interface GameCallbacks {
  /** Live position, emitted ~10x/s by games that support live racing. */
  onState?: (s: { x: number; d: number; v: number }) => void;
  onScore: (score: number) => void;
  onInfo: (text: string) => void;
  onEnd: (result: GameResult) => void;
}

export type ControlAction = 'left' | 'right' | 'jump' | 'nitro' | 'brake' | 'up' | 'down';

export interface GameHandle {
  destroy: () => void;
  pause: () => void;
  resume: () => void;
  /** Live-race games: show/update another player's car. */
  setPeer?: (p: PeerState) => void;
  /** On-screen control hook (used by the touch buttons). */
  control?: (action: ControlAction, down?: boolean) => void;
}

export type GameMount = (el: HTMLElement, cb: GameCallbacks, opts?: GameOptions) => GameHandle;
