import {
  CATEGORY_LABELS,
  GAME_CATEGORIES,
  GAME_MODES,
  LANGUAGE_LABELS,
  MODE_LABELS,
  gamesQuerySchema,
  type GamesQuery,
} from '@gamemela/shared';
import { useSearchParams } from 'react-router-dom';
import { GameGrid } from '../components/GameCard';
import { EmptyState, ErrorState, Loading } from '../components/States';
import { useFetch } from '../hooks/useFetch';
import { fetchGames } from '../services/api';

function Select(props: {
  label: string;
  name: string;
  value: string;
  options: Array<[string, string]>;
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
        <option value="">Any</option>
        {props.options.map(([v, l]) => (
          <option key={v} value={v}>
            {l}
          </option>
        ))}
      </select>
    </label>
  );
}

export function Library() {
  const [params, setParams] = useSearchParams();
  const raw = Object.fromEntries(params);
  const parsed = gamesQuerySchema.safeParse(raw);
  const query: GamesQuery = parsed.success ? parsed.data : {};
  const key = params.toString();
  const { state, reload } = useFetch((s) => fetchGames(query, s), key);

  const set = (name: string, value: string) => {
    const next = new URLSearchParams(params);
    if (value) next.set(name, value);
    else next.delete(name);
    setParams(next, { replace: true });
  };

  return (
    <div className="flex flex-col gap-6">
      <header>
        <h1 className="text-4xl sm:text-5xl">Games</h1>
        <p className="mt-2 text-lg text-slate-700">
          Find something for tonight. Every game shows its rules before you start.
        </p>
      </header>

      <form
        role="search"
        onSubmit={(e) => e.preventDefault()}
        className="grid grid-cols-1 gap-3 rounded-3xl bg-white p-4 shadow-sm min-[480px]:grid-cols-2 lg:grid-cols-5"
      >
        <label className="flex flex-col gap-1 text-sm font-bold min-[480px]:col-span-2 lg:col-span-1">
          Search
          <input
            type="search"
            className="field"
            placeholder="Find a game"
            value={raw.q ?? ''}
            maxLength={50}
            onChange={(e) => set('q', e.target.value)}
          />
        </label>
        <Select
          label="Category"
          name="category"
          value={query.category ?? ''}
          options={GAME_CATEGORIES.map((c) => [c, CATEGORY_LABELS[c]])}
          onChange={set}
        />
        <Select
          label="Players"
          name="players"
          value={query.players ? String(query.players) : ''}
          options={[1, 2, 3, 4, 5, 6, 8, 10].map((n) => [String(n), `${n}`])}
          onChange={set}
        />
        <Select
          label="Language"
          name="language"
          value={query.language ?? ''}
          options={Object.entries(LANGUAGE_LABELS)}
          onChange={set}
        />
        <Select
          label="Play mode"
          name="mode"
          value={query.mode ?? ''}
          options={GAME_MODES.map((m) => [m, MODE_LABELS[m]])}
          onChange={set}
        />
      </form>

      {state.status === 'loading' && <Loading label="Loading games…" />}
      {state.status === 'error' && <ErrorState message={state.error.message} onRetry={reload} />}
      {state.status === 'success' && (
        <>
          <p aria-live="polite" className="text-sm text-slate-600">
            {state.data.length} {state.data.length === 1 ? 'game' : 'games'}
          </p>
          {state.data.length === 0 ? (
            <EmptyState title="No games match">
              <button type="button" className="btn btn-secondary" onClick={() => setParams({})}>
                Clear filters
              </button>
            </EmptyState>
          ) : (
            <section aria-labelledby="results-h">
              <h2 id="results-h" className="sr-only">
                Games
              </h2>
              <GameGrid games={state.data} />
            </section>
          )}
        </>
      )}
    </div>
  );
}
