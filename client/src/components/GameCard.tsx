import { CATEGORY_LABELS, type GameMeta } from '@gamemela/shared';
import { Link } from 'react-router-dom';
import { ClockIcon, GameArt, UsersIcon } from './art';
import { CATEGORY_STYLE } from './categoryStyle';
import { isNew, modeChips } from './gameLabels';

export function playersLabel(g: Pick<GameMeta, 'minPlayers' | 'maxPlayers'>) {
  return g.minPlayers === g.maxPlayers
    ? `${g.minPlayers} ${g.minPlayers === 1 ? 'player' : 'players'}`
    : `${g.minPlayers}–${g.maxPlayers} players`;
}

const fact = 'inline-flex items-center gap-1.5 text-sm font-bold text-slate-700';

function NewBadge({ className = '' }: { className?: string }) {
  return (
    <span
      className={`chip bg-sun text-ink shadow-[0_4px_14px_-4px_rgb(255_203_92/0.9)] ${className}`}
    >
      <span aria-hidden="true">✨</span> New
    </span>
  );
}

/**
 * One consistent card for every game: glowing artwork, a category chip, real facts (players, time,
 * how it is played) and a clear action. `compact` is the horizontal row used in short lists.
 */
export function GameCard({ game, compact = false }: { game: GameMeta; compact?: boolean }) {
  const planned = game.status === 'planned';
  const accent = CATEGORY_STYLE[game.category].from;
  const modes = modeChips(game);

  if (compact)
    return (
      <Link
        to={`/games/${game.slug}`}
        className="card-lift group flex min-h-11 items-center gap-4 rounded-3xl bg-white p-3 text-ink shadow-sm"
      >
        <GameArt
          game={game}
          className="size-20 shrink-0 rounded-2xl [&>div>span]:size-12 [&>div>span]:rounded-2xl [&>div>span]:text-3xl"
        />
        <span className="min-w-0 flex-1">
          <span className="flex flex-wrap items-center gap-2">
            <span className="font-display text-lg font-semibold">{game.title}</span>
            {isNew(game.slug) && <NewBadge />}
          </span>
          <span className="line-clamp-2 block text-slate-700">{game.description}</span>
          <span className="mt-1 flex flex-wrap gap-x-3 text-sm font-bold text-slate-600">
            <span>{playersLabel(game)}</span>
            <span>~{game.estimatedMinutes} min</span>
          </span>
        </span>
        <span
          aria-hidden="true"
          className="hidden size-10 shrink-0 place-items-center rounded-full bg-indigo-50 text-xl text-indigo-700 transition-transform group-hover:translate-x-1 sm:grid"
        >
          →
        </span>
      </Link>
    );

  return (
    <Link
      to={`/games/${game.slug}`}
      style={{ ['--accent' as string]: accent }}
      className="card-lift group relative flex min-h-11 flex-col overflow-hidden rounded-3xl bg-white text-ink shadow-sm"
    >
      <div className="relative overflow-hidden">
        <GameArt
          game={game}
          className="aspect-[16/10] transition-transform duration-500 group-hover:scale-105"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 bottom-0 h-1/2 bg-gradient-to-t from-navy-950/35 to-transparent"
        />
        <span className="chip absolute left-3 top-3 bg-navy-950/65 text-white backdrop-blur">
          {CATEGORY_LABELS[game.category]}
        </span>
        {isNew(game.slug) && <NewBadge className="absolute right-3 top-3" />}
      </div>
      <div className="flex flex-1 flex-col gap-2 p-5">
        <h3 className="text-xl">{game.title}</h3>
        <p className="line-clamp-2 text-slate-700">{game.description}</p>
        <div className="mt-1 flex flex-wrap gap-x-4 gap-y-1">
          <span className={fact}>
            <UsersIcon />
            {playersLabel(game)}
          </span>
          <span className={fact}>
            <ClockIcon />~{game.estimatedMinutes} min
          </span>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {modes.map((m) => (
            <span key={m} className="chip bg-indigo-50 text-indigo-800">
              {m}
            </span>
          ))}
        </div>
        <span
          className={`btn mt-3 w-full justify-center ${planned ? 'btn-secondary opacity-70' : 'btn-primary'}`}
        >
          {planned ? 'Coming soon' : 'Play now'}
        </span>
      </div>
    </Link>
  );
}

export function GameGrid({
  games,
  columns = 3,
}: {
  games: GameMeta[];
  /** 4 adds an extra column on very wide screens. */
  columns?: 3 | 4;
}) {
  return (
    <ul
      className={`grid grid-cols-1 gap-5 min-[560px]:grid-cols-2 lg:grid-cols-3 ${columns === 4 ? 'min-[1200px]:grid-cols-4' : ''}`}
    >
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
