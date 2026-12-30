import { CATEGORY_LABELS, LANGUAGE_LABELS, MODE_LABELS } from '@gamemela/shared';
import { Link, useParams } from 'react-router-dom';
import { GameArt } from '../components/art';
import { playersLabel } from '../components/GameCard';
import { ErrorState, Loading } from '../components/States';
import { useFetch } from '../hooks/useFetch';
import { ApiError, fetchGame } from '../services/api';
import { NotFound } from './NotFound';

export function GameDetails() {
  const { slug = '' } = useParams();
  const { state, reload } = useFetch((s) => fetchGame(slug, s), slug);

  if (state.status === 'loading') return <Loading />;
  if (state.status === 'error') {
    if (state.error instanceof ApiError && state.error.status === 404) return <NotFound />;
    return <ErrorState message={state.error.message} onRetry={reload} />;
  }
  const g = state.data;
  const published = g.status === 'published';
  const playable = published && g.modes.some((m) => m !== 'online');
  const online = published && g.modes.includes('online');

  return (
    <article className="flex flex-col gap-6">
      <Link to="/games" className="btn self-start text-indigo-700">
        ← All games
      </Link>
      <header className="overflow-hidden rounded-3xl bg-white shadow-md ring-1 ring-indigo-100">
        <GameArt game={g} className="h-48 sm:h-64" />
        <div className="p-5 sm:p-8">
          <h1 className="text-4xl sm:text-5xl">{g.title}</h1>
          <p className="mt-2 max-w-prose text-lg text-slate-700">{g.description}</p>
        </div>
      </header>

      <dl className="grid grid-cols-1 gap-3 min-[480px]:grid-cols-2">
        {[
          ['Category', CATEGORY_LABELS[g.category]],
          ['Players', playersLabel(g)],
          ['Play modes', g.modes.map((m) => MODE_LABELS[m]).join(', ')],
          ['Languages', g.languages.map((l) => LANGUAGE_LABELS[l] ?? l).join(', ')],
          ['Time', `About ${g.estimatedMinutes} minutes`],
        ].map(([k, v]) => (
          <div key={k} className="rounded-2xl bg-white p-4 shadow-sm">
            <dt className="text-sm font-bold text-slate-600">{k}</dt>
            <dd className="font-medium">{v}</dd>
          </div>
        ))}
      </dl>

      <section aria-labelledby="how">
        <h2 id="how" className="mb-4 text-2xl sm:text-3xl">
          How to play
        </h2>
        <ol className="space-y-3">
          {g.howToPlay.map((s, i) => (
            <li key={s} className="flex items-start gap-3 rounded-2xl bg-white p-4 shadow-sm">
              <span
                aria-hidden="true"
                className="grid size-8 shrink-0 place-items-center rounded-full bg-gradient-to-br from-indigo-500 to-navy-700 font-display font-bold text-white shadow-md"
              >
                {i + 1}
              </span>
              <span className="pt-0.5">{s}</span>
            </li>
          ))}
        </ol>
      </section>

      <div className="flex flex-col gap-2">
        {playable ? (
          <Link
            to={`/play/${g.slug}`}
            className="btn btn-primary w-full justify-center sm:w-auto sm:self-start"
          >
            Start game
          </Link>
        ) : !published ? (
          <button type="button" className="btn btn-primary w-full sm:w-auto sm:self-start" disabled>
            Coming soon
          </button>
        ) : null}
        {online && (
          <Link
            to={`/create?game=${g.slug}`}
            className={`btn w-full justify-center sm:w-auto sm:self-start ${
              playable ? 'btn-secondary' : 'btn-primary'
            }`}
          >
            Create an online room
          </Link>
        )}
        {!published && (
          <p className="text-sm text-slate-600">
            This game is being built and will be playable soon.
          </p>
        )}
        {online && !playable && (
          <p className="text-sm text-slate-600">
            Online only: one person creates a room and everyone else joins with the code.
          </p>
        )}
      </div>
    </article>
  );
}
