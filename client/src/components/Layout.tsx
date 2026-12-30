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
      <header className="sky sticky top-0 z-30 border-b border-white/10">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-2">
          <Link
            to="/"
            className="flex min-h-11 items-center gap-2.5 whitespace-nowrap font-display text-xl font-bold tracking-tight text-white sm:text-2xl"
          >
            <Logo className="size-9" />
            Moon World
          </Link>
          <div className="flex items-center gap-2">
            <Link
              to="/profile"
              aria-label={`Your progress: ${progress.coins} coins, level ${levelOf(progress.xp)}`}
              className="glass hidden min-h-11 items-center gap-1.5 whitespace-nowrap rounded-full px-3.5 text-sm font-bold text-white transition-colors hover:bg-white/15 md:flex"
            >
              <span aria-hidden="true">🪙</span>
              {progress.coins}
              <span aria-hidden="true" className="text-sun">
                Lv {levelOf(progress.xp)}
              </span>
            </Link>
            <nav
              aria-label="Main"
              className="sky fixed inset-x-0 bottom-0 z-20 flex gap-1 border-t border-white/10 px-2 pb-[max(0.25rem,env(safe-area-inset-bottom))] pt-1 shadow-[0_-10px_30px_-12px_rgb(10_8_48/0.6)] sm:static sm:border-0 sm:!bg-none sm:!bg-transparent sm:p-0 sm:shadow-none sm:backdrop-blur-none"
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
      <footer className="stage relative overflow-hidden px-4 pb-28 pt-12 sm:pb-10">
        <div
          aria-hidden="true"
          className="moon pointer-events-none absolute -right-10 -top-10 size-28 opacity-80 sm:right-16 sm:size-36"
        />
        <div className="relative mx-auto grid max-w-6xl gap-10 sm:grid-cols-[1.4fr_1fr_1fr]">
          <div className="max-w-sm">
            <p className="flex items-center gap-2.5 font-display text-2xl font-bold text-white">
              <Logo className="size-9" />
              Moon World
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
          </div>
        </div>
        <p className="mx-auto mt-10 max-w-6xl border-t border-white/10 pt-5 text-sm text-white/60">
          © Moon World. Made for game nights.
        </p>
      </footer>
    </div>
  );
}
