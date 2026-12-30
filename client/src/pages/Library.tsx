import {
  CATEGORY_LABELS,
  GAME_CATEGORIES,
  GAME_MODES,
  MODE_LABELS,
  gamesQuerySchema,
  type GamesQuery,
} from '@gamemela/shared';
import { useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';
import { CATEGORY_STYLE, gradientOf } from '../components/categoryStyle';
import { GameGrid } from '../components/GameCard';
import { EmptyState, ErrorState, Loading } from '../components/States';
import { useFetch } from '../hooks/useFetch';
import { fetchGames } from '../services/api';

function Select(props: {
  label: string;
  name: string;
  value: string;
  options: Array<[string, string]>;
  anyLabel?: string;
  onChange: (name: string, value: string) => void;
}) {
  return (
    <label className="flex flex-col gap-1 text-sm font-bold">
      {props.label}
      <select
        className="field"
        value={props.value}
        onChange={(e) => props.onChange(props.name, e.target.value)}
      >
        <option value="">{props.anyLabel ?? 'Any'}</option>
        {props.options.map(([v, l]) => (
          <option key={v} value={v}>
            {l}
          </option>
        ))}
      </select>
    </label>
  );
}

const SORTS: Array<[string, string]> = [
  ['az', 'A to Z'],
  ['short', 'Shortest first'],
  ['players', 'Most players'],
];

export function Library() {
  const [params, setParams] = useSearchParams();
  const raw = Object.fromEntries(params);
  const parsed = gamesQuerySchema.safeParse(raw);
  const query: GamesQuery = parsed.success ? parsed.data : {};
  // Sorting happens in the browser, so changing it must not refetch the list.
  const fetchParams = new URLSearchParams(params);
  fetchParams.delete('sort');
  const key = fetchParams.toString();
  const sort = SORTS.some(([v]) => v === raw.sort) ? (raw.sort ?? '') : '';
  const { state, reload } = useFetch((s) => fetchGames(query, s), key);

  const set = (name: string, value: string) => {
    const next = new URLSearchParams(params);
    if (value) next.set(name, value);
    else next.delete(name);
    setParams(next, { replace: true });
  };

  const games = useMemo(() => {
    if (state.status !== 'success') return [];
    const list = [...state.data];
    if (sort === 'az') list.sort((a, b) => a.title.localeCompare(b.title));
    if (sort === 'short') list.sort((a, b) => a.estimatedMinutes - b.estimatedMinutes);
    if (sort === 'players') list.sort((a, b) => b.maxPlayers - a.maxPlayers);
    return list;
  }, [state, sort]);

  const filtered = !!(query.q || query.category || query.players || query.language || query.mode);

  return (
    <div className="flex flex-col gap-6">
      <header className="stage relative overflow-hidden rounded-[2rem] px-6 py-8 sm:px-10 sm:py-10">
        <div
          aria-hidden="true"
          className="moon pointer-events-none absolute -right-6 -top-6 size-28 opacity-90 sm:right-10 sm:size-36"
        />
        <h1 className="relative text-4xl sm:text-5xl">Games</h1>
        <p className="relative mt-2 max-w-[48ch] text-lg text-white/80">
          Find something for tonight. Every game shows its rules before you start.
        </p>
      </header>

      <form
        role="search"
        onSubmit={(e) => e.preventDefault()}
        className="flex flex-col gap-4 rounded-3xl bg-white p-4 shadow-sm sm:p-5"
      >
        <label className="flex flex-col gap-1 text-sm font-bold">
          Search
          <span className="relative">
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              aria-hidden="true"
              className="pointer-events-none absolute left-3.5 top-1/2 size-5 -translate-y-1/2 text-slate-500"
            >
              <circle cx="11" cy="11" r="7" />
              <path d="M20 20l-4-4" />
            </svg>
            <input
              type="search"
              className="field !pl-11"
              placeholder="Find a game"
              value={raw.q ?? ''}
              maxLength={50}
              onChange={(e) => set('q', e.target.value)}
            />
          </span>
        </label>

        <div role="group" aria-label="Category" className="flex flex-wrap gap-1.5 sm:gap-2">
          {(
            [['', 'All'], ...GAME_CATEGORIES.map((c) => [c, CATEGORY_LABELS[c]])] as Array<
              [string, string]
            >
          ).map(([v, l]) => {
            const on = (query.category ?? '') === v;
            return (
              <button
                key={v || 'all'}
                type="button"
                aria-pressed={on}
                onClick={() => set('category', v)}
                className={`inline-flex min-h-11 items-center gap-1 rounded-full px-3 text-sm font-bold sm:gap-1.5 sm:px-4 sm:text-base transition-all ${
                  on ? 'text-white shadow-md' : 'bg-indigo-50 text-indigo-900 hover:bg-indigo-100'
                }`}
                style={
                  on
                    ? {
                        backgroundImage: v
                          ? gradientOf(v as keyof typeof CATEGORY_STYLE)
                          : 'linear-gradient(135deg,#6c4df6,#2d1b73)',
                      }
                    : undefined
                }
              >
                {v && (
                  <span aria-hidden="true">
                    {CATEGORY_STYLE[v as keyof typeof CATEGORY_STYLE].icon}
                  </span>
                )}
                {l}
              </button>
            );
          })}
        </div>

        <div className="grid grid-cols-2 gap-3 lg:grid-cols-3">
          <Select
            label="Players"
            name="players"
            value={query.players ? String(query.players) : ''}
            options={[1, 2, 3, 4, 5, 6, 8, 10].map((n) => [String(n), `${n}`])}
            onChange={set}
          />
          <Select
            label="Play mode"
            name="mode"
            value={query.mode ?? ''}
            options={GAME_MODES.map((m) => [m, MODE_LABELS[m]])}
            onChange={set}
          />
          <Select
            label="Sort by"
            name="sort"
            value={sort ?? ''}
            options={SORTS}
            anyLabel="Recommended"
            onChange={set}
          />
        </div>
      </form>

      {state.status === 'loading' && <Loading label="Loading games…" />}
      {state.status === 'error' && <ErrorState message={state.error.message} onRetry={reload} />}
      {state.status === 'success' && (
        <>
          <div className="flex items-center justify-between gap-3">
            <p aria-live="polite" className="font-bold text-slate-700">
              {games.length} {games.length === 1 ? 'game' : 'games'}
            </p>
            {filtered && (
              <button
                type="button"
                className="btn text-indigo-700 underline"
                onClick={() => setParams({})}
              >
                Clear filters
              </button>
            )}
          </div>
          {games.length === 0 ? (
            <EmptyState title="No games match">
              <p>Try a different word, or clear the filters to see everything.</p>
              <button type="button" className="btn btn-primary mt-4" onClick={() => setParams({})}>
                Clear filters
              </button>
            </EmptyState>
          ) : (
            <section aria-labelledby="results-h">
              <h2 id="results-h" className="sr-only">
                Games
              </h2>
              <GameGrid games={games} columns={4} />
            </section>
          )}
        </>
      )}
    </div>
  );
}
