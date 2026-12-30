import type { GameMeta } from '@gamemela/shared';
import { CATEGORY_STYLE, gradientOf } from './categoryStyle';

/** Tiny deterministic hash so each game always gets the same artwork. */
const hash = (s: string) => [...s].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);

/**
 * Generated game artwork: category gradient, layered translucent shapes unique to the game,
 * and a frosted-glass tile holding the game's emoji. Pure SVG/CSS, so it is tiny and sharp.
 */
export function GameArt({ game, className = '' }: { game: GameMeta; className?: string }) {
  const h = hash(game.slug);
  const shapes = [0, 1, 2, 3].map((i) => {
    const n = (h >> (i * 4)) & 15;
    return {
      x: 20 + ((n * 17 + i * 53) % 260),
      y: 10 + ((n * 11 + i * 37) % 140),
      r: 24 + (n % 5) * 14,
      i,
    };
  });
  return (
    <div
      aria-hidden="true"
      className={`relative isolate overflow-hidden ${className}`}
      style={{ backgroundImage: gradientOf(game.category) }}
    >
      <svg
        viewBox="0 0 320 180"
        preserveAspectRatio="xMidYMid slice"
        className="absolute inset-0 -z-10 size-full"
      >
        {shapes.map((s) =>
          s.i % 2 ? (
            <circle key={s.i} cx={s.x} cy={s.y} r={s.r} fill="#fff" opacity={0.16} />
          ) : (
            <rect
              key={s.i}
              x={s.x - s.r}
              y={s.y - s.r}
              width={s.r * 1.6}
              height={s.r * 1.6}
              rx={s.r / 3}
              transform={`rotate(${(h % 40) + s.i * 12} ${s.x} ${s.y})`}
              fill="#fff"
              opacity={0.14}
            />
          ),
        )}
        <circle
          cx={260 - (h % 60)}
          cy={150}
          r={70}
          fill="none"
          stroke="#fff"
          strokeOpacity={0.25}
          strokeWidth={10}
        />
      </svg>
      <div className="absolute inset-0 grid place-items-center">
        <span className="grid size-[4.5rem] -rotate-3 place-items-center rounded-3xl bg-white/25 text-5xl shadow-[0_8px_24px_-8px_rgb(11_16_48/0.5)] ring-1 ring-white/50 backdrop-blur-sm">
          {game.emoji}
        </span>
      </div>
    </div>
  );
}

export function CategoryTile({ category }: { category: GameMeta['category'] }) {
  return (
    <span
      aria-hidden="true"
      className="grid size-12 place-items-center rounded-2xl text-2xl shadow-[inset_0_0_0_1px_rgb(255_255_255/0.4)]"
      style={{ backgroundImage: gradientOf(category) }}
    >
      {CATEGORY_STYLE[category].icon}
    </span>
  );
}

export function Logo({ className = '' }: { className?: string }) {
  return (
    <svg viewBox="0 0 40 40" aria-hidden="true" className={className}>
      <defs>
        <linearGradient id="mw-tile" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#7f5cf8" />
          <stop offset="1" stopColor="#2d1b73" />
        </linearGradient>
        <linearGradient id="mw-moon" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#fff4c9" />
          <stop offset="1" stopColor="#ffb938" />
        </linearGradient>
        <mask id="mw-crescent">
          <rect width="40" height="40" fill="#fff" />
          <circle cx="24.5" cy="16.5" r="9.5" fill="#000" />
        </mask>
      </defs>
      <rect width="40" height="40" rx="12" fill="url(#mw-tile)" />
      <circle cx="19" cy="21" r="11" fill="url(#mw-moon)" mask="url(#mw-crescent)" />
      <path d="M29.5 9l1 2.4 2.4 1-2.4 1-1 2.4-1-2.4-2.4-1 2.4-1z" fill="#ff8a70" />
      <circle cx="31.5" cy="26" r="1.2" fill="#fff" opacity="0.85" />
    </svg>
  );
}

const iconProps = {
  viewBox: '0 0 24 24',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 2,
  strokeLinecap: 'round' as const,
  strokeLinejoin: 'round' as const,
  'aria-hidden': true,
  className: 'size-5',
};
export const HomeIcon = () => (
  <svg {...iconProps}>
    <path d="M3 11l9-8 9 8" />
    <path d="M5 10v10h14V10" />
  </svg>
);
export const GridIcon = () => (
  <svg {...iconProps}>
    <rect x="3" y="3" width="7" height="7" rx="2" />
    <rect x="14" y="3" width="7" height="7" rx="2" />
    <rect x="3" y="14" width="7" height="7" rx="2" />
    <rect x="14" y="14" width="7" height="7" rx="2" />
  </svg>
);
export const KeyIcon = () => (
  <svg {...iconProps}>
    <circle cx="8" cy="15" r="4" />
    <path d="M11 12l9-9M17 6l3 3" />
  </svg>
);
export const TrophyIcon = () => (
  <svg {...iconProps}>
    <path d="M8 4h8v5a4 4 0 01-8 0V4z" />
    <path d="M8 6H4v1a4 4 0 004 4M16 6h4v1a4 4 0 01-4 4M12 13v4M8 20h8" />
  </svg>
);
export const UsersIcon = () => (
  <svg {...iconProps} className="size-4">
    <circle cx="9" cy="8" r="3.5" />
    <path d="M2.5 20c.8-3.5 3.3-5 6.5-5s5.7 1.5 6.5 5" />
    <path d="M16 4.5a3.5 3.5 0 010 7M18 15c2 .6 3.2 2.2 3.5 5" />
  </svg>
);
export const ClockIcon = () => (
  <svg {...iconProps} className="size-4">
    <circle cx="12" cy="12" r="9" />
    <path d="M12 7v5l3 2" />
  </svg>
);
export const CheckIcon = () => (
  <svg {...iconProps} className="size-4">
    <path d="M5 12.5l4.5 4.5L19 7.5" />
  </svg>
);

/**
 * Hero artwork: a glowing moon over floating mini game screens (Tic Tac Toe, emoji question, scoreboard)
 * and a few game tiles. Pure CSS/SVG, decorative only.
 */
export function HeroArt() {
  const cell =
    'grid size-11 place-items-center rounded-xl bg-indigo-50 font-display text-2xl font-bold';
  const tile =
    'absolute grid size-14 animate-float place-items-center rounded-2xl text-3xl shadow-md ring-1 ring-white/40 sm:size-16 sm:text-4xl';
  return (
    <div
      aria-hidden="true"
      className="relative mx-auto h-[21rem] w-full max-w-[28rem] sm:h-[27rem]"
    >
      <div className="moon absolute -right-2 -top-2 size-36 sm:size-44" />
      <svg viewBox="0 0 120 120" className="absolute -left-4 top-0 size-24 text-moon opacity-80">
        <path
          d="M60 10l4 14 14 4-14 4-4 14-4-14-14-4 14-4zM100 70l2.5 8 8 2.5-8 2.5-2.5 8-2.5-8-8-2.5 8-2.5z"
          fill="currentColor"
        />
      </svg>
      <div
        className={`${tile} right-[3%] bottom-[2%] bg-gradient-to-br from-orange-400 to-red-500 [animation-delay:-1s]`}
        style={{ ['--r' as string]: '-8deg' }}
      >
        🏎️
      </div>
      <div
        className={`${tile} left-[0%] bottom-[22%] bg-gradient-to-br from-cyan-400 to-indigo-500 [animation-delay:-3s]`}
        style={{ ['--r' as string]: '8deg' }}
      >
        💎
      </div>
      <div
        className={`${tile} right-[34%] top-[2%] bg-gradient-to-br from-violet-400 to-pink-500 [animation-delay:-5s]`}
        style={{ ['--r' as string]: '4deg' }}
      >
        🎲
      </div>
      <div
        className="absolute left-0 top-10 w-[10.5rem] animate-float rounded-3xl bg-white p-4 shadow-md sm:w-[12rem]"
        style={{ ['--r' as string]: '-6deg' }}
      >
        <p className="mb-2 font-display text-sm font-bold text-slate-600">Tic Tac Toe</p>
        <div className="grid grid-cols-3 gap-1.5">
          {['X', '', 'O', '', 'X', '', 'O', '', 'X'].map((m, i) => (
            <span key={i} className={`${cell} ${m === 'X' ? 'text-indigo-600' : 'text-coral-600'}`}>
              {m}
            </span>
          ))}
        </div>
      </div>
      <div
        className="absolute right-0 top-[22%] w-[11rem] animate-float rounded-3xl bg-white p-4 shadow-md [animation-delay:-2s] sm:w-[13rem]"
        style={{ ['--r' as string]: '5deg' }}
      >
        <p className="font-display text-sm font-bold text-slate-600">Emoji Quiz</p>
        <p className="my-2 text-center text-5xl">🦁👑</p>
        <div className="grid gap-1.5 text-sm font-bold">
          <span className="rounded-xl bg-mint/25 px-3 py-1.5 text-teal-900">The Lion King</span>
          <span className="rounded-xl bg-slate-100 px-3 py-1.5 text-slate-600">Jungle Book</span>
        </div>
      </div>
      <div
        className="glass absolute bottom-0 left-[12%] w-[14rem] animate-float rounded-3xl p-4 text-white [animation-delay:-4s] sm:w-[16rem]"
        style={{ ['--r' as string]: '-2deg' }}
      >
        <p className="mb-2 font-display text-sm font-bold text-white/80">Scores</p>
        {[
          ['Chandamama', 8, 'w-[88%]', 'bg-sun'],
          ['Mahi', 6, 'w-[66%]', 'bg-mint'],
        ].map(([n, s, w, c]) => (
          <div key={n as string} className="mb-1.5 flex items-center gap-2 text-sm font-bold">
            <span className="w-[5.5rem] truncate">{n}</span>
            <span className="h-2.5 flex-1 rounded-full bg-white/15">
              <span className={`block h-full rounded-full ${w} ${c}`} />
            </span>
            <span>{s}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

const AVATAR_COLORS = ['#6c4df6', '#ff6b5e', '#0e8f9e', '#e08a00', '#d63384', '#3b6cf0'];

/** Round initial badge; the colour is stable per name, so players are recognisable at a glance. */
export function Avatar({
  name,
  className = 'size-10 text-base',
}: {
  name: string;
  className?: string;
}) {
  const bg = AVATAR_COLORS[hash(name) % AVATAR_COLORS.length];
  return (
    <span
      aria-hidden="true"
      className={`grid shrink-0 place-items-center rounded-full font-display font-bold text-white ${className}`}
      style={{ backgroundColor: bg }}
    >
      {[...name.trim()][0]?.toUpperCase() ?? '?'}
    </span>
  );
}
