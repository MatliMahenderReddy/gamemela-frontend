import { Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  createQuizModule,
  type GameMeta,
  type Player,
  type QuizPack,
  type Reward,
} from '@gamemela/shared';
import { getProgress, newSessionId, recordSession } from '../features/progress/store';
import { GameArt } from '../components/art';
import { ErrorState, Loading } from '../components/States';
import { HowToPlay, QuitButton, Results, Scoreboard } from '../features/games/components';
import { ARCADE_REGISTRY } from '../features/arcade/registry';
import { ArcadeGame } from '../features/arcade/ArcadeGame';
import { GAME_REGISTRY, type GameEntry } from '../features/games/registry';
import { useLocalGame } from '../features/games/useLocalGame';
import { useFetch } from '../hooks/useFetch';
import { ApiError, fetchGame, fetchPack, fetchPackSummaries } from '../services/api';
import { NotFound } from './NotFound';

interface Config {
  players: Player[];
  settings: unknown;
}

function Setup({
  game,
  entry,
  onStart,
}: {
  game: GameMeta;
  entry: GameEntry;
  onStart: (c: Config) => void;
}) {
  const { module } = entry;
  const [count, setCount] = useState(Math.max(module.minPlayers, Math.min(2, module.maxPlayers)));
  const [names, setNames] = useState<string[]>([]);
  const [values, setValues] = useState<Record<string, string>>(() =>
    Object.fromEntries(Object.entries(module.defaultSettings).map(([k, v]) => [k, String(v)])),
  );
  const [error, setError] = useState<string | null>(null);

  const counts = Array.from(
    { length: module.maxPlayers - module.minPlayers + 1 },
    (_, i) => module.minPlayers + i,
  );

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const players: Player[] = Array.from({ length: count }, (_, i) => ({
      id: `p${i + 1}`,
      nickname: (names[i] ?? '').trim().slice(0, 20) || `Player ${i + 1}`,
    }));
    const parsed = module.settingsSchema.safeParse(values);
    if (!parsed.success) return setError('Please check the game options.');
    try {
      // Validate by building a throwaway game (e.g. wheel needs 2+ options).
      module.init({ players, settings: parsed.data, seed: 1, now: 0 });
    } catch (err) {
      return setError(err instanceof Error ? err.message : 'Could not start the game.');
    }
    onStart({ players, settings: parsed.data });
  };

  return (
    <form onSubmit={submit} className="flex flex-col gap-4 rounded-3xl bg-white p-5 shadow-sm">
      <h2 className="text-2xl">Set up</h2>

      {module.maxPlayers > module.minPlayers && (
        <label className="flex flex-col gap-1 font-bold">
          Number of players
          <select
            className="field"
            value={count}
            onChange={(e) => setCount(Number(e.target.value))}
          >
            {counts.map((n) => (
              <option key={n} value={n}>
                {n === 1 ? '1 (solo)' : n}
              </option>
            ))}
          </select>
        </label>
      )}

      {Array.from({ length: count }, (_, i) => (
        <label key={i} className="flex flex-col gap-1 font-bold">
          {count === 1 ? 'Your name (optional)' : `Player ${i + 1} name (optional)`}
          <input
            className="field"
            maxLength={20}
            autoComplete="off"
            placeholder={`Player ${i + 1}`}
            value={names[i] ?? ''}
            onChange={(e) => setNames((prev) => Object.assign([...prev], { [i]: e.target.value }))}
          />
        </label>
      ))}

      {entry.fields.map((f) => {
        if (f.kind === 'textarea') {
          if (f.showWhen && values[f.showWhen.key] !== f.showWhen.equals) return null;
          return (
            <label key={f.key} className="flex flex-col gap-1 font-bold">
              {f.label}
              <textarea
                className="field"
                rows={5}
                placeholder={f.placeholder}
                value={values[f.key] ?? ''}
                onChange={(e) => setValues((v) => ({ ...v, [f.key]: e.target.value }))}
              />
            </label>
          );
        }
        return (
          <label key={f.key} className="flex flex-col gap-1 font-bold">
            {f.label}
            <select
              className="field"
              value={values[f.key] ?? ''}
              onChange={(e) => setValues((v) => ({ ...v, [f.key]: e.target.value }))}
            >
              {f.options.map(([v, l]) => (
                <option key={v} value={v}>
                  {l}
                </option>
              ))}
            </select>
          </label>
        );
      })}

      {error && (
        <p role="alert" className="text-red-700">
          {error}
        </p>
      )}
      <button type="submit" className="btn btn-primary">
        Start {game.title}
      </button>
    </form>
  );
}

function Session({
  game,
  entry,
  config,
  lang,
  onRestart,
  onQuit,
}: {
  game: GameMeta;
  entry: GameEntry;
  config: Config;
  lang?: string;
  onRestart: () => void;
  onQuit: () => void;
}) {
  const { module, Screen } = entry;
  const { state, dispatch, error } = useLocalGame(module, config);
  const finished = module.isFinished(state);
  const results = module.getResults(state);
  const sessionId = useRef(newSessionId());
  const [reward, setReward] = useState<Reward | null>(null);
  const rewarded = useRef(false);

  // One reward per finished session, even if this component re-renders or effects run twice.
  useEffect(() => {
    if (!finished || rewarded.current) return;
    rewarded.current = true;
    const score = Math.max(0, ...Object.values(results.scores));
    const won =
      module.competitive &&
      (config.players.length === 1 ? score > 0 : results.winnerIds.length > 0);
    setReward(
      recordSession({ sessionId: sessionId.current, slug: game.slug, score, won, finished: true }),
    );
  }, [finished, results, module.competitive, config.players.length, game.slug]);

  if (finished)
    return (
      <Results
        game={game}
        players={config.players}
        results={results}
        competitive={module.competitive}
        reward={reward}
        best={getProgress().games[game.slug]?.best}
        onPlayAgain={onRestart}
      />
    );

  return (
    <div className="flex flex-col gap-4">
      {module.competitive && config.players.length > 0 && (
        <Scoreboard
          players={config.players}
          scores={results.scores}
          activeId={module.getActivePlayerId(state)}
        />
      )}
      <Suspense fallback={<Loading />}>
        <Screen
          state={state}
          dispatch={dispatch}
          players={config.players}
          error={error}
          lang={lang}
        />
      </Suspense>
      <div className="pt-2">
        <QuitButton onQuit={onQuit} />
      </div>
    </div>
  );
}

export function Play() {
  const { slug = '' } = useParams();
  // Reset setup/session state when navigating between games.
  return <PlayGame key={slug} slug={slug} />;
}

/** Loads the newest pack for a pack-driven game and returns an entry whose module uses its items. */
function usePackEntry(base: GameEntry | undefined, slug: string) {
  const language = base?.packLanguage;
  const { state, reload } = useFetch(
    async (signal): Promise<QuizPack | null> => {
      if (!language) return null;
      const list = await fetchPackSummaries({ game: slug, language }, signal);
      const latest = list.at(-1);
      if (!latest) throw new ApiError('No question packs are available for this game yet.', 404);
      return fetchPack(latest.id, signal);
    },
    `${slug}:${language ?? ''}`,
  );
  const entry = useMemo(() => {
    if (!base || !language || state.status !== 'success' || !state.data) return base;
    const m = base.module;
    return {
      ...base,
      module: createQuizModule({
        slug,
        pool: state.data.items,
        minPlayers: m.minPlayers,
        maxPlayers: m.maxPlayers,
      }),
    };
  }, [base, language, slug, state]);
  return { entry, packState: language ? state : null, reloadPack: reload };
}

function PlayGame({ slug }: { slug: string }) {
  const { state, reload } = useFetch((s) => fetchGame(slug, s), slug);
  const [config, setConfig] = useState<Config | null>(null);
  const [run, setRun] = useState(0);
  const baseEntry = GAME_REGISTRY[slug];
  const arcade = ARCADE_REGISTRY[slug];
  const { entry, packState, reloadPack } = usePackEntry(baseEntry, slug);

  if (state.status === 'loading') return <Loading />;
  if (state.status === 'error') {
    if (state.error instanceof ApiError && state.error.status === 404) return <NotFound />;
    return <ErrorState message={state.error.message} onRetry={reload} />;
  }
  const game = state.data;

  if (arcade && game.status === 'published')
    return (
      <div className="mx-auto flex max-w-3xl flex-col gap-4">
        <header className="flex items-center gap-4">
          <GameArt
            game={game}
            className="size-16 shrink-0 rounded-2xl [&>div>span]:size-11 [&>div>span]:rounded-xl [&>div>span]:text-2xl"
          />
          <h1 className="text-3xl sm:text-4xl">{game.title}</h1>
        </header>
        <HowToPlay steps={game.howToPlay} />
        <ArcadeGame key={slug} game={game} entry={arcade} />
        <div>
          <Link to={`/games/${slug}`} className="btn btn-secondary">
            Quit
          </Link>
        </div>
      </div>
    );

  if (!entry || !baseEntry || game.status !== 'published')
    return (
      <div className="flex flex-col items-start gap-3">
        <h1 className="text-2xl font-bold">{game.title} is not playable yet</h1>
        <Link to={`/games/${slug}`} className="btn btn-primary">
          Back to game details
        </Link>
      </div>
    );

  return (
    <div className="mx-auto flex max-w-xl flex-col gap-4">
      <header className="flex items-center gap-4">
        <GameArt
          game={game}
          className="size-16 shrink-0 rounded-2xl [&>div>span]:size-11 [&>div>span]:rounded-xl [&>div>span]:text-2xl"
        />
        <h1 className="text-3xl sm:text-4xl">{game.title}</h1>
      </header>
      <HowToPlay steps={game.howToPlay} />
      {packState?.status === 'loading' ? (
        <Loading />
      ) : packState?.status === 'error' ? (
        <ErrorState message={packState.error.message} onRetry={reloadPack} />
      ) : config === null ? (
        <Setup game={game} entry={entry} onStart={setConfig} />
      ) : (
        <Session
          key={run}
          game={game}
          entry={entry}
          config={config}
          lang={baseEntry.packLanguage}
          onRestart={() => setRun((n) => n + 1)}
          onQuit={() => setConfig(null)}
        />
      )}
    </div>
  );
}
