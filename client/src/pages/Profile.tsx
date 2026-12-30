import { ACHIEVEMENTS, GAMES, XP_PER_LEVEL, levelOf } from '@gamemela/shared';
import { Link } from 'react-router-dom';
import { useProgress } from '../features/progress/store';

export function Profile() {
  const p = useProgress();
  const level = levelOf(p.xp);
  const into = p.xp % XP_PER_LEVEL;
  const played = GAMES.filter((g) => (p.games[g.slug]?.plays ?? 0) > 0);

  return (
    <div className="mx-auto flex max-w-2xl flex-col gap-6">
      <header>
        <h1 className="text-4xl sm:text-5xl">Your progress</h1>
        <p className="mt-2 text-lg text-slate-700">
          Coins, XP and best scores are saved on this device. No account needed.
        </p>
      </header>

      <section aria-label="Summary" className="stage rounded-3xl p-5 shadow-md sm:p-7">
        <p className="font-display text-3xl font-bold">👑 Level {level}</p>
        <div
          role="progressbar"
          aria-label="XP to next level"
          aria-valuemin={0}
          aria-valuemax={XP_PER_LEVEL}
          aria-valuenow={into}
          className="mt-3 h-3 overflow-hidden rounded-full bg-white/20"
        >
          <div className="h-full bg-sun" style={{ width: `${(into / XP_PER_LEVEL) * 100}%` }} />
        </div>
        <p className="mt-2 text-white/80">
          {into} / {XP_PER_LEVEL} XP to level {level + 1}
        </p>
        <p className="mt-4 flex flex-wrap gap-x-8 gap-y-1 font-display text-xl font-bold">
          <span>🪙 {p.coins} coins</span>
          <span>✨ {p.xp} XP</span>
        </p>
      </section>

      <section aria-labelledby="ach">
        <h2 id="ach" className="mb-3 text-2xl">
          Achievements ({Object.keys(p.achievements).length}/{ACHIEVEMENTS.length})
        </h2>
        <ul className="grid gap-3 min-[480px]:grid-cols-2">
          {ACHIEVEMENTS.map((a) => {
            const got = p.achievements[a.id] !== undefined;
            return (
              <li
                key={a.id}
                data-unlocked={got}
                className={`flex items-center gap-3 rounded-2xl p-3 shadow-sm ${
                  got ? 'bg-white' : 'bg-white/60 text-slate-600'
                }`}
              >
                <span
                  aria-hidden="true"
                  className={`text-3xl ${got ? '' : 'grayscale opacity-50'}`}
                >
                  {a.emoji}
                </span>
                <span>
                  <span className="block font-bold">{a.title}</span>
                  <span className="text-sm">{a.description}</span>
                  <span className="sr-only">{got ? ' Unlocked.' : ' Locked.'}</span>
                </span>
              </li>
            );
          })}
        </ul>
      </section>

      <section aria-labelledby="best">
        <h2 id="best" className="mb-3 text-2xl">
          Best scores
        </h2>
        {played.length === 0 ? (
          <p className="rounded-2xl bg-white p-4 shadow-sm">
            Nothing yet.{' '}
            <Link to="/games" className="font-bold text-indigo-700 underline">
              Play a game
            </Link>{' '}
            to earn your first coins.
          </p>
        ) : (
          <ul className="divide-y divide-ink/10 overflow-hidden rounded-3xl bg-white shadow-sm">
            {played.map((g) => {
              const s = p.games[g.slug]!;
              return (
                <li key={g.slug} className="flex items-center gap-3 p-3.5">
                  <span aria-hidden="true" className="text-2xl">
                    {g.emoji}
                  </span>
                  <Link to={`/games/${g.slug}`} className="flex-1 font-bold hover:underline">
                    {g.title}
                  </Link>
                  <span className="text-sm text-slate-600">
                    {s.plays} played · {s.wins} won
                  </span>
                  <span className="font-display text-lg font-bold">{s.best}</span>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}
