import { useTranslation } from 'react-i18next';
import { NavLink, Link, Outlet } from 'react-router-dom';
import { GridIcon, HomeIcon, KeyIcon, Logo, TrophyIcon } from './art';
import { useProgress } from '../features/progress/store';
import { levelOf } from '@gamemela/shared';

/**
 * On phones the main navigation is a bottom tab bar (thumb reach); from `sm` up it sits in the header.
 * It is one <nav>, only repositioned with CSS, so there is a single landmark.
 */
const tab =
  'navlink flex-1 flex-col justify-center gap-0.5 !rounded-2xl !px-1 text-xs sm:flex-none sm:flex-row sm:gap-2 sm:!px-3 sm:text-base';

export function Layout() {
  const { t } = useTranslation();
  const progress = useProgress();
  return (
    <div className="flex min-h-dvh flex-col">
      <a href="#main" className="sr-only focus:not-sr-only focus:p-3">
        {t('nav.skip')}
      </a>
      <header className="border-b border-ink/10 bg-cream sm:bg-cream/85 sm:backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-2">
          <Link
            to="/"
            className="flex min-h-11 items-center gap-2.5 font-display text-2xl font-bold"
          >
            <Logo className="size-9" />
            GameMela
          </Link>
          <div className="flex items-center gap-2">
            <Link
              to="/profile"
              aria-label={`Your progress: ${progress.coins} coins, level ${levelOf(progress.xp)}`}
              className="hidden min-h-11 items-center gap-1.5 whitespace-nowrap rounded-full bg-white px-3 text-sm font-bold shadow-sm md:flex"
            >
              <span aria-hidden="true">🪙</span>
              {progress.coins}
              <span aria-hidden="true" className="text-indigo-700">
                Lv {levelOf(progress.xp)}
              </span>
            </Link>
            <nav
              aria-label="Main"
              className="fixed inset-x-0 bottom-0 z-20 flex gap-1 border-t border-ink/10 bg-white/95 px-2 pb-[max(0.25rem,env(safe-area-inset-bottom))] pt-1 shadow-[0_-8px_24px_-12px_rgb(11_16_48/0.25)] backdrop-blur sm:static sm:border-0 sm:bg-transparent sm:p-0 sm:shadow-none"
            >
              <NavLink to="/" end className={tab}>
                <HomeIcon />
                {t('nav.home')}
              </NavLink>
              <NavLink to="/games" className={tab}>
                <GridIcon />
                {t('nav.games')}
              </NavLink>
              <NavLink to="/join" className={tab}>
                <KeyIcon />
                {t('nav.join')}
              </NavLink>
              <NavLink to="/profile" className={tab}>
                <TrophyIcon />
                {t('nav.profile')}
              </NavLink>
            </nav>
          </div>
        </div>
      </header>
      <main id="main" className="mx-auto w-full max-w-6xl flex-1 px-4 pb-28 pt-6 sm:pb-10">
        <Outlet />
      </main>
      <footer className="stage px-4 pb-28 pt-12 sm:pb-10">
        <div className="mx-auto grid max-w-6xl gap-10 sm:grid-cols-[1.4fr_1fr_1fr]">
          <div className="max-w-sm">
            <p className="flex items-center gap-2.5 font-display text-2xl font-bold">
              <Logo className="size-9" />
              GameMela
            </p>
            <p className="mt-3 text-white/75">{t('footer')}</p>
          </div>
          <nav aria-label="Play" className="grid content-start gap-1">
            <p className="font-display text-lg font-bold">Play</p>
            <Link className="min-h-11 content-center text-white/75 hover:text-white" to="/games">
              All games
            </Link>
            <Link className="min-h-11 content-center text-white/75 hover:text-white" to="/create">
              Create a room
            </Link>
            <Link className="min-h-11 content-center text-white/75 hover:text-white" to="/join">
              Join with a code
            </Link>
          </nav>
          <div className="grid content-start gap-1 text-white/75">
            <p className="font-display text-lg font-bold text-white">For everyone</p>
            <p>Family-safe by default</p>
            <p>No account needed</p>
            <p>English, తెలుగు, हिन्दी</p>
          </div>
        </div>
        <p className="mx-auto mt-10 max-w-6xl border-t border-white/10 pt-5 text-sm text-white/60">
          © GameMela. Made for game nights.
        </p>
      </footer>
    </div>
  );
}
