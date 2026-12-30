import { CATEGORY_LABELS, GAME_CATEGORIES, type GameMeta } from '@gamemela/shared';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { CheckIcon, HeroArt } from '../components/art';
import { CATEGORY_STYLE, gradientOf } from '../components/categoryStyle';
import { GameCard, GameGrid } from '../components/GameCard';
import { NEW_SLUGS } from '../components/gameLabels';
import { EmptyState, ErrorState, Loading } from '../components/States';
import { useFetch } from '../hooks/useFetch';
import { fetchGames } from '../services/api';

// Hand-picked lists (we do not collect play statistics, so these are editorial picks, never "most played").
// Each game appears once on this page.
const FEATURED = ['emoji-quiz', 'turbo-racing', 'jewel-blast'];
const FAMILY_NIGHT = ['ludo', 'dumb-charades', 'who-knows-me-best'];
const POPULAR = [
  'tic-tac-toe',
  'would-you-rather',
  'truth-or-dare',
  'rapid-fire',
  'spin-the-wheel',
  'telugu-riddles',
];
const RECENT = NEW_SLUGS.filter((s) => !FEATURED.includes(s));

const pick = (all: GameMeta[], slugs: readonly string[]) =>
  slugs.map((s) => all.find((g) => g.slug === s)).filter((g): g is GameMeta => !!g);

const STEPS = [
  {
    emoji: '🎯',
    title: 'Pick a game',
    text: 'Browse by mood, group size or time. Every game shows its rules first.',
  },
  {
    emoji: '👨‍👩‍👧',
    title: 'Gather your people',
    text: 'Pass one phone around, or create a room and share the 5-letter code.',
  },
  {
    emoji: '🏆',
    title: 'Play and cheer',
    text: 'Scores, timers and results are handled for you. Then play again.',
  },
];

function SectionHead({
  id,
  eyebrow,
  title,
  action,
}: {
  id: string;
  eyebrow?: string;
  title: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="mb-6 flex items-end justify-between gap-4">
      <div>
        {eyebrow && <p className="eyebrow mb-1">{eyebrow}</p>}
        <h2 id={id} className="text-3xl sm:text-4xl">
          {title}
        </h2>
      </div>
      {action}
    </div>
  );
}

export function Home() {
  const { t } = useTranslation();
  const { state, reload } = useFetch((s) => fetchGames({}, s), 'featured');
  const games = state.status === 'success' ? state.data : [];

  const playable = games.filter((g) => g.status === 'published');
  // Real data: published games that take five minutes or less, shortest first.
  const quick = playable
    .filter((g) => g.estimatedMinutes <= 5)
    .sort((a, b) => a.estimatedMinutes - b.estimatedMinutes)
    .slice(0, 6);
  const ways = [
    {
      emoji: '🛋️',
      title: 'One device',
      text: 'Pass the phone around the room.',
      to: '/games?mode=oneDevice',
      n: playable.filter((g) => g.modes.includes('oneDevice')).length,
      from: '#ffc857',
      to2: '#ff8a3d',
    },
    {
      emoji: '🌐',
      title: 'Online with friends',
      text: 'Share a 5-letter code. Everyone joins from their own phone.',
      to: '/games?mode=online',
      n: playable.filter((g) => g.modes.includes('online')).length,
      from: '#8b5cf6',
      to2: '#ec4899',
    },
    {
      emoji: '🎮',
      title: 'Solo play',
      text: 'Arcade, puzzle and racing on your own.',
      to: '/games?mode=solo',
      n: playable.filter((g) => g.modes.includes('solo')).length,
      from: '#06b6d4',
      to2: '#6366f1',
    },
    {
      emoji: '⏱️',
      title: 'Quick rounds',
      text: 'Short games, about five minutes or less.',
      to: '/games?sort=short',
      n: playable.filter((g) => g.estimatedMinutes <= 5).length,
      from: '#2dd4a7',
      to2: '#0e8f9e',
    },
  ];

  return (
    <div className="flex flex-col gap-16 sm:gap-24">
      {/* Hero */}
      <section className="stage relative -mx-4 -mt-6 overflow-hidden px-4 pb-14 pt-10 sm:mx-0 sm:mt-0 sm:rounded-[2rem] sm:px-12 sm:pb-16 sm:pt-14">
        <div className="relative mx-auto grid max-w-6xl items-center gap-10 lg:grid-cols-[1.05fr_1fr]">
          <div className="flex flex-col items-start gap-5">
            <p className="chip glass text-moon">
              <span aria-hidden="true">🌙</span> Family game night, anywhere
            </p>
            <h1 className="text-5xl sm:text-6xl lg:text-7xl">{t('home.title')}</h1>
            <p className="max-w-[42ch] text-lg text-white/80 sm:text-xl">{t('home.intro')}</p>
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
            <ul className="mt-2 flex flex-wrap gap-x-5 gap-y-2 text-white/85">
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
          {/* Ways to play: real counts from the catalogue */}
          <section aria-labelledby="ways">
            <SectionHead id="ways" eyebrow="Play your way" title="How do you want to play?" />
            <ul className="grid grid-cols-1 gap-4 min-[560px]:grid-cols-2 lg:grid-cols-4">
              {ways.map((w) => (
                <li key={w.title} className="flex">
                  <Link
                    to={w.to}
                    className="card-lift group relative flex w-full min-h-11 flex-col gap-1 overflow-hidden rounded-3xl p-5 text-white shadow-sm"
                    style={{ backgroundImage: `linear-gradient(135deg, ${w.from}, ${w.to2})` }}
                  >
                    <span
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-0 bg-gradient-to-t from-navy-950/45 via-navy-950/5 to-transparent"
                    />
                    <span aria-hidden="true" className="relative text-4xl drop-shadow">
                      {w.emoji}
                    </span>
                    <span className="relative mt-3 font-display text-xl font-bold">{w.title}</span>
                    <span className="relative text-white/90">{w.text}</span>
                    <span className="relative mt-2 text-sm font-bold">
                      {w.n} {w.n === 1 ? 'game' : 'games'}{' '}
                      <span
                        aria-hidden="true"
                        className="inline-block transition-transform group-hover:translate-x-1"
                      >
                        →
                      </span>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>

          <section aria-labelledby="featured">
            <SectionHead id="featured" eyebrow="Start here" title="Featured games" />
            <GameGrid games={pick(games, FEATURED)} />
          </section>

          <section aria-labelledby="cats">
            <SectionHead id="cats" eyebrow="Find your mood" title="Browse by category" />
            <ul className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-3">
              {GAME_CATEGORIES.map((c) => {
                const n = games.filter((g) => g.category === c && g.status !== 'planned').length;
                if (n === 0) return null;
                return (
                  <li key={c} className="flex">
                    <Link
                      to={`/games?category=${c}`}
                      className="card-lift group relative flex min-h-[7.5rem] w-full flex-col justify-between overflow-hidden rounded-3xl p-4 text-white shadow-sm sm:min-h-[8.5rem] sm:p-5"
                      style={{ backgroundImage: gradientOf(c) }}
                    >
                      <span
                        aria-hidden="true"
                        className="pointer-events-none absolute inset-0 bg-gradient-to-t from-navy-950/50 via-navy-950/5 to-transparent"
                      />
                      <span
                        aria-hidden="true"
                        className="relative text-4xl drop-shadow transition-transform duration-300 group-hover:-rotate-6 group-hover:scale-110 sm:text-5xl"
                      >
                        {CATEGORY_STYLE[c].icon}
                      </span>
                      <span className="relative">
                        <span className="block font-display text-lg font-bold leading-tight sm:text-xl">
                          {CATEGORY_LABELS[c]}
                        </span>
                        <span className="text-sm font-bold text-white/90">
                          {n} {n === 1 ? 'game' : 'games'}
                        </span>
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
              eyebrow="Staff picks"
              title="Popular picks"
              action={
                <Link to="/games" className="btn text-indigo-700 underline">
                  See all games
                </Link>
              }
            />
            <GameGrid games={pick(games, POPULAR)} />
          </section>

          <section
            aria-labelledby="family"
            className="stage relative overflow-hidden rounded-[2rem] p-6 shadow-md sm:p-10"
          >
            <div
              aria-hidden="true"
              className="moon pointer-events-none absolute -right-8 -top-8 size-32 opacity-80 sm:right-10 sm:size-40"
            />
            <p className="eyebrow relative !text-moon">Together on the sofa</p>
            <h2 id="family" className="relative mt-1 text-3xl sm:text-4xl">
              Family game night
            </h2>
            <p className="relative mb-6 mt-2 max-w-[52ch] text-white/80">
              Games that work for every age, from kids to grandparents. Easy to learn, fun to laugh
              along.
            </p>
            <div className="relative">
              <GameGrid games={pick(games, FAMILY_NIGHT)} />
            </div>
          </section>

          <section aria-labelledby="new">
            <SectionHead id="new" eyebrow="Fresh arrivals" title="Recently added" />
            <ul className="grid gap-3 md:grid-cols-2">
              {pick(games, RECENT).map((g) => (
                <li key={g.slug} className="flex">
                  <div className="flex w-full flex-col [&>a]:h-full">
                    <GameCard game={g} compact />
                  </div>
                </li>
              ))}
            </ul>
          </section>
          {quick.length > 0 && (
            <section aria-labelledby="quick">
              <SectionHead
                id="quick"
                eyebrow="Got five minutes?"
                title="Quick games"
                action={
                  <Link to="/games?sort=short" className="btn text-indigo-700 underline">
                    See all quick games
                  </Link>
                }
              />
              <ul className="grid gap-3 md:grid-cols-2">
                {quick.map((g) => (
                  <li key={g.slug} className="flex">
                    <div className="flex w-full flex-col [&>a]:h-full">
                      <GameCard game={g} compact />
                    </div>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </>
      )}

      {/* How it works: back on the night sky */}
      <section aria-labelledby="how" className="stage rounded-[2rem] p-6 shadow-md sm:p-10">
        <p className="eyebrow !text-moon">How it works</p>
        <h2 id="how" className="mt-1 text-3xl sm:text-4xl">
          Game night in three steps
        </h2>
        <ol className="mt-8 grid gap-4 md:grid-cols-3">
          {STEPS.map((s, i) => (
            <li key={s.title} className="glass flex gap-4 rounded-3xl p-5">
              <span
                aria-hidden="true"
                className="grid size-12 shrink-0 place-items-center rounded-2xl bg-gradient-to-br from-sun to-coral-400 text-2xl shadow-md"
              >
                {s.emoji}
              </span>
              <div>
                <h3 className="text-xl">
                  <span className="text-sun">{i + 1}.</span> {s.title}
                </h3>
                <p className="mt-1 text-white/80">{s.text}</p>
              </div>
            </li>
          ))}
        </ol>
      </section>

      {/* Closing call to action */}
      <section
        aria-labelledby="cta"
        className="relative overflow-hidden rounded-[2rem] bg-gradient-to-br from-indigo-600 to-navy-800 px-6 py-10 text-center text-white shadow-md sm:py-14"
      >
        <div
          aria-hidden="true"
          className="moon pointer-events-none absolute -right-8 -top-8 size-32 opacity-90 sm:right-12 sm:size-40"
        />
        <h2 id="cta" className="relative text-3xl sm:text-4xl">
          Ready for game night?
        </h2>
        <p className="relative mx-auto mt-2 max-w-[44ch] text-white/85">
          Start a room in a few taps and send the code to your friends and family.
        </p>
        <div className="relative mt-6 flex flex-col items-center justify-center gap-3 sm:flex-row">
          <Link to="/create" className="btn btn-primary !px-7 !py-3">
            Start a room
          </Link>
          <Link to="/join" className="btn btn-light">
            I have a code
          </Link>
        </div>
      </section>
    </div>
  );
}
