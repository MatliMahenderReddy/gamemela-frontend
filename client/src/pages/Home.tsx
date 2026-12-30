import { CATEGORY_LABELS, GAME_CATEGORIES, type GameMeta } from '@gamemela/shared';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { CategoryTile, CheckIcon, GameArt, HeroArt } from '../components/art';
import { GameCard, GameGrid } from '../components/GameCard';
import { EmptyState, ErrorState, Loading } from '../components/States';
import { useFetch } from '../hooks/useFetch';
import { fetchGames } from '../services/api';

// Hand-picked lists (we do not collect play statistics, so "popular" is an editorial pick).
const FEATURED = ['emoji-quiz', 'dumb-charades', 'telugu-riddles'];
const POPULAR = [
  'ludo',
  'tic-tac-toe',
  'would-you-rather',
  'truth-or-dare',
  'rapid-fire',
  'spin-the-wheel',
];
const NEW = [
  'turbo-racing',
  'jewel-blast',
  'sky-runner',
  'color-sort',
  'treasure-hunt',
  'party-challenge',
];

const pick = (all: GameMeta[], slugs: string[]) =>
  slugs.map((s) => all.find((g) => g.slug === s)).filter((g): g is GameMeta => !!g);

const STEPS = [
  {
    title: 'Pick a game',
    text: 'Browse by mood, group size or time. Every game shows its rules first.',
  },
  {
    title: 'Gather your people',
    text: 'Pass one phone around, or create a room and share the 5-letter code.',
  },
  {
    title: 'Play and cheer',
    text: 'Scores, timers and results are handled for you. Then play again.',
  },
];

function SectionHead({
  id,
  title,
  action,
}: {
  id: string;
  title: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="mb-5 flex items-end justify-between gap-4">
      <h2 id={id} className="text-3xl sm:text-4xl">
        {title}
      </h2>
      {action}
    </div>
  );
}

export function Home() {
  const { t } = useTranslation();
  const { state, reload } = useFetch((s) => fetchGames({}, s), 'featured');
  const games = state.status === 'success' ? state.data : [];

  return (
    <div className="flex flex-col gap-14 sm:gap-20">
      <section className="stage -mx-4 -mt-6 overflow-hidden px-4 pb-14 pt-10 sm:mx-0 sm:mt-0 sm:rounded-[2rem] sm:px-12 sm:pt-14">
        <div className="mx-auto grid max-w-6xl items-center gap-10 lg:grid-cols-[1.1fr_1fr]">
          <div className="flex flex-col items-start gap-5">
            <h1 className="text-5xl sm:text-6xl lg:text-7xl">{t('home.title')}</h1>
            <p className="max-w-[40ch] text-lg text-white/80 sm:text-xl">{t('home.intro')}</p>
            <div className="flex w-full flex-col gap-3 pt-1 sm:w-auto sm:flex-row">
              <Link to="/games" className="btn btn-primary !px-7 !py-3 !text-lg">
                {t('home.play')}
              </Link>
              <Link to="/create" className="btn btn-light">
                {t('home.create')}
              </Link>
              <Link to="/join" className="btn btn-light">
                {t('home.join')}
              </Link>
            </div>
            <ul className="mt-2 flex flex-wrap gap-x-5 gap-y-2 text-white/80">
              {['No sign-up', 'Family-safe', 'Phones, tablets, laptops'].map((x) => (
                <li key={x} className="flex items-center gap-1.5 text-sm font-bold">
                  <span className="grid size-5 place-items-center rounded-full bg-mint text-ink">
                    <CheckIcon />
                  </span>
                  {x}
                </li>
              ))}
            </ul>
          </div>
          <HeroArt />
        </div>
      </section>

      {state.status === 'loading' && <Loading />}
      {state.status === 'error' && <ErrorState message={state.error.message} onRetry={reload} />}
      {state.status === 'success' && games.length === 0 && <EmptyState title="No games yet" />}

      {games.length > 0 && (
        <>
          <section aria-labelledby="featured">
            <SectionHead id="featured" title="Featured games" />
            <GameGrid games={pick(games, FEATURED)} />
          </section>

          <section aria-labelledby="cats">
            <SectionHead id="cats" title="Browse by category" />
            <ul className="grid grid-cols-1 gap-3 min-[420px]:grid-cols-2 lg:grid-cols-3">
              {GAME_CATEGORIES.map((c) => {
                const n = games.filter((g) => g.category === c).length;
                return (
                  <li key={c}>
                    <Link
                      to={`/games?category=${c}`}
                      className="card-lift flex min-h-11 items-center gap-4 rounded-2xl bg-white p-3 shadow-sm"
                    >
                      <CategoryTile category={c} />
                      <span className="font-display text-lg font-semibold">
                        {CATEGORY_LABELS[c]}
                      </span>
                      <span className="ml-auto text-sm font-bold text-slate-600">
                        {n} {n === 1 ? 'game' : 'games'}
                      </span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </section>

          <section aria-labelledby="popular">
            <SectionHead
              id="popular"
              title="Popular picks"
              action={
                <Link to="/games" className="btn text-indigo-700 underline">
                  See all games
                </Link>
              }
            />
            <ul className="-mx-4 flex snap-x snap-mandatory gap-5 overflow-x-auto px-4 pb-6 pt-1 [scrollbar-width:thin]">
              {pick(games, POPULAR).map((g) => (
                <li key={g.slug} className="flex w-[17.5rem] shrink-0 snap-start">
                  <div className="flex w-full flex-col [&>a]:h-full">
                    <GameCard game={g} />
                  </div>
                </li>
              ))}
            </ul>
          </section>

          <section aria-labelledby="new">
            <SectionHead id="new" title="Recently added" />
            <ul className="grid gap-3 md:grid-cols-2">
              {pick(games, NEW).map((g) => (
                <li key={g.slug}>
                  <Link
                    to={`/games/${g.slug}`}
                    className="card-lift flex min-h-11 items-center gap-4 rounded-2xl bg-white p-3 shadow-sm"
                  >
                    <GameArt
                      game={g}
                      className="size-20 shrink-0 rounded-2xl [&>div>span]:size-12 [&>div>span]:text-3xl [&>div>span]:rounded-2xl"
                    />
                    <span className="min-w-0">
                      <span className="flex items-center gap-2">
                        <span className="font-display text-lg font-semibold">{g.title}</span>
                        <span className="rounded-full bg-coral-500 px-2 py-0.5 text-xs font-bold text-ink">
                          New
                        </span>
                      </span>
                      <span className="line-clamp-2 block text-slate-700">{g.description}</span>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        </>
      )}

      <section aria-labelledby="how" className="rounded-[2rem] bg-white p-6 shadow-sm sm:p-10">
        <h2 id="how" className="text-3xl sm:text-4xl">
          Game night in three steps
        </h2>
        <ol className="mt-8 grid gap-8 md:grid-cols-3">
          {STEPS.map((s, i) => (
            <li key={s.title} className="flex gap-4">
              <span
                aria-hidden="true"
                className="grid size-11 shrink-0 place-items-center rounded-2xl bg-indigo-600 font-display text-xl font-bold text-white"
              >
                {i + 1}
              </span>
              <div>
                <h3 className="text-xl">{s.title}</h3>
                <p className="mt-1 text-slate-700">{s.text}</p>
              </div>
            </li>
          ))}
        </ol>
      </section>
    </div>
  );
}
