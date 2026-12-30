import {
  ONLINE_GAME_MODULES,
  type CharadesView,
  type GameStatePayload,
  type LudoView,
  type RaceView,
  type Player,
  type TttView,
  type WkmbView,
  type WyrView,
} from '@gamemela/shared';
import { DcOnline } from './DcOnline';
import { LudoOnline } from './LudoOnline';
import { RaceOnline, type RaceLink } from './RaceOnline';
import { FinalResults, type Send } from './shared';
import { TttOnline } from './TttOnline';
import { WkmbOnline } from './WkmbOnline';
import { WyrOnline } from './WyrOnline';

export interface SettingField {
  key: string;
  label: string;
  options: Array<[string, string]>;
}
const opts = (vals: number[], suffix = ''): Array<[string, string]> =>
  vals.map((v) => [String(v), `${v}${suffix}`]);

/** Host-editable options per game (the server validates them again). */
export const ONLINE_SETTING_FIELDS: Record<string, SettingField[]> = {
  'tic-tac-toe': [],
  'turbo-racing': [],
  ludo: [{ key: 'seconds', label: 'Seconds per move', options: opts([20, 30, 45, 60]) }],
  'would-you-rather': [
    { key: 'rounds', label: 'Rounds', options: opts([5, 8, 10, 15]) },
    { key: 'seconds', label: 'Seconds to vote', options: opts([15, 30, 45, 60]) },
  ],
  'who-knows-me-best': [
    { key: 'perPlayer', label: 'Turns in the spotlight', options: opts([1, 2]) },
    { key: 'seconds', label: 'Seconds to guess', options: opts([20, 30, 45, 60]) },
  ],
  'dumb-charades': [
    { key: 'rounds', label: 'Turns each', options: opts([1, 2, 3]) },
    { key: 'seconds', label: 'Seconds to act', options: opts([45, 60, 90, 120]) },
  ],
};

export function OnlineGame({
  slug,
  game,
  players,
  meId,
  clockOffset,
  send,
  race,
}: {
  slug: string;
  game: GameStatePayload;
  players: Player[];
  meId: string;
  clockOffset: number;
  send: Send;
  /** Live car positions, for games that stream them (Turbo Racing). */
  race?: RaceLink;
}) {
  const common = { deadlineAt: game.deadlineAt, clockOffset, meId, send };
  const competitive = ONLINE_GAME_MODULES[slug]?.competitive ?? false;

  return (
    <div className="flex flex-col gap-4">
      {slug === 'tic-tac-toe' && <TttOnline view={game.view as TttView} {...common} />}
      {slug === 'ludo' && <LudoOnline view={game.view as LudoView} {...common} />}
      {slug === 'would-you-rather' && <WyrOnline view={game.view as WyrView} {...common} />}
      {slug === 'who-knows-me-best' && <WkmbOnline view={game.view as WkmbView} {...common} />}
      {slug === 'turbo-racing' && race && (
        <RaceOnline view={game.view as RaceView} race={race} {...common} />
      )}
      {slug === 'dumb-charades' && <DcOnline view={game.view as CharadesView} {...common} />}
      {game.finished && game.results && (
        <FinalResults players={players} results={game.results} competitive={competitive} />
      )}
    </div>
  );
}
