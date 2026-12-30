import { ACHIEVEMENTS, GAMES, XP_PER_LEVEL, levelOf } from '@gamemela/shared';
import { Link } from 'react-router-dom';
import { Avatar } from '../components/art';
import { useProgress } from '../features/progress/store';
import { loadNickname } from '../features/rooms/session';

export function Profile() {
  const p = useProgress();
  const level = levelOf(p.xp);
  const into = p.xp % XP_PER_LEVEL;
  const played = GAMES.filter((g) => (p.games[g.slug]?.plays ?? 0) > 0);
  const nickname = loadNickname();
  const recent = [...played]
    .sort((a, b) => (p.games[b.slug]?.lastPlayed ?? 0) - (p.games[a.slug]?.lastPlayed ?? 0))
    .slice(0, 4);
  const unlocked = Object.keys(p.achievements).length;

  return (
    <div className="mx-auto flex max-w-2xl flex-col gap-6">
      <header>
        <h1 className="text-4xl sm:text-5xl">Your progress</h1>
        <p className="mt-2 text-lg text-slate-700">
          Coins, XP and best scores are saved on this device. No account needed.
        </p>
      </header>

      <section
        aria-label="Summary"
        className="stage relative overflow-hidden rounded-3xl p-5 shadow-md sm:p-7"
      >
        <div
          aria-hidden="true"
          className="moon pointer-events-none absolute -right-6 -top-6 size-28 opacity-80"
        />
        <div className="relative flex items-center gap-4">
          <Avatar name={nickname || 'Player'} className="size-16 shrink-0 text-2xl" />
          <div className="min-w-0">
            <p className="truncate font-display text-2xl font-bold sm:text-3xl">
              {nickname || 'Player'}
            </p>
            <p className="font-display text-lg font-bold text-sun">👑 Level {level}</p>
          </div>
        </div>
        <div
          role="progressbar"
          aria-label="XP to next level"
          aria-valuemin={0}
          aria-valuemax={XP_PER_LEVEL}
          aria-valuenow={into}
          className="relative mt-5 h-3.5 overflow-hidden rounded-full bg-white/20"
        >
          <div
            className="h-full rounded-full bg-gradient-to-r from-sun to-coral-400"
            style={{ width: `${(into / XP_PER_LEVEL) * 100}%` }}
          />
        </div>
        <p className="relative mt-2 text-white/80">
          {into} / {XP_PER_LEVEL} XP to level {level + 1}
        </p>
        <ul className="relative mt-5 grid grid-cols-3 gap-3 text-center">
          {[
            ['🪙', p.coins, 'coins'],
            ['✨', p.xp, 'XP'],
            ['🏅', `${unlocked}/${ACHIEVEMENTS.length}`, 'achievements'],
          ].map(([e, v, l]) => (
            <li key={l as string} className="glass rounded-2xl px-2 py-3">
              <span aria-hidden="true">{e}</span>
              <p className="font-display text-xl font-bold">{v}</p>
              <p className="text-sm text-white/75">{l}</p>
            </li>
          ))}
        </ul>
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

      {recent.length > 0 && (
        <section aria-labelledby="recent">
          <h2 id="recent" className="mb-3 text-2xl">
            Recently played
          </h2>
          <ul className="grid gap-3 min-[480px]:grid-cols-2">
            {recent.map((g) => (
              <li key={g.slug}>
                <Link
                  to={`/games/${g.slug}`}
                  className="card-lift flex min-h-11 items-center gap-3 rounded-2xl bg-white p-3 shadow-sm"
                >
                  <span aria-hidden="true" className="text-3xl">
                    {g.emoji}
                  </span>
                  <span className="flex-1 font-bold">{g.title}</span>
                  <span className="text-sm text-slate-600">
                    {new Date(p.games[g.slug]!.lastPlayed).toLocaleDateString()}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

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
                  <Link
                    to={`/games/${g.slug}`}
                    className="flex min-h-11 flex-1 items-center font-bold hover:underline"
                  >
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
