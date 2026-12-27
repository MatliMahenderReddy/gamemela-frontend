import { CATEGORY_LABELS, type GameMeta } from '@gamemela/shared';
import { Link } from 'react-router-dom';
import { ClockIcon, GameArt, UsersIcon } from './art';

export function playersLabel(g: Pick<GameMeta, 'minPlayers' | 'maxPlayers'>) {
  return g.minPlayers === g.maxPlayers
    ? `${g.minPlayers} players`
    : `${g.minPlayers}–${g.maxPlayers} players`;
}

const meta = 'inline-flex items-center gap-1.5 text-sm font-bold text-slate-700';

/** One consistent card for every game: artwork, title, facts, and a visible action. */
export function GameCard({ game }: { game: GameMeta }) {
  const planned = game.status === 'planned';
  return (
    <Link
      to={`/games/${game.slug}`}
      className="card-lift group flex min-h-11 flex-col overflow-hidden rounded-3xl bg-white shadow-sm"
    >
      <div className="relative overflow-hidden">
        <GameArt
          game={game}
          className="aspect-[16/9] transition-transform duration-500 group-hover:scale-105"
        />
        <span className="absolute left-3 top-3 rounded-full bg-white/90 px-3 py-1 text-sm font-bold shadow-sm">
          {CATEGORY_LABELS[game.category]}
        </span>
      </div>
      <div className="flex flex-1 flex-col gap-1.5 p-5">
        <h3 className="text-xl">{game.title}</h3>
        <p className="line-clamp-2 text-slate-700">{game.description}</p>
        <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1">
          <span className={meta}>
            <UsersIcon />
            {playersLabel(game)}
          </span>
          <span className={meta}>
            <ClockIcon />~{game.estimatedMinutes} min
          </span>
        </div>
        <span
          className={`btn mt-4 w-full justify-center ${planned ? 'btn-secondary opacity-70' : 'btn-primary'}`}
        >
          {planned ? 'Coming soon' : 'Play now'}
        </span>
      </div>
    </Link>
  );
}

export function GameGrid({ games }: { games: GameMeta[] }) {
  return (
    <ul className="grid grid-cols-1 gap-5 min-[560px]:grid-cols-2 lg:grid-cols-3">
      {games.map((g) => (
        <li key={g.slug} className="flex">
          <div className="flex w-full flex-col [&>a]:h-full">
            <GameCard game={g} />
          </div>
        </li>
      ))}
    </ul>
  );
}
