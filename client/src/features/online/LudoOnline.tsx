import {
  HOME,
  HOME_COLUMN,
  LUDO_COLORS,
  PIECES_PER_PLAYER,
  SAFE_TRACK_INDEXES,
  START_INDEX,
  TRACK,
  YARD,
  pieceCell,
  type LudoColor,
  type LudoEvent,
  type LudoView,
  type Player,
} from '@gamemela/shared';
import { useEffect, useRef, useState } from 'react';
import { Avatar } from '../../components/art';
import { Countdown, nameOf, type OnlineScreenProps } from './shared';

const FILL: Record<LudoColor, string> = {
  red: '#e5484d',
  green: '#2f9e63',
  yellow: '#f2b01e',
  blue: '#3b6cf0',
};
const LIGHT: Record<LudoColor, string> = {
  red: '#ff8f8f',
  green: '#6fd9a0',
  yellow: '#ffe08a',
  blue: '#8fb0ff',
};
const DARK: Record<LudoColor, string> = {
  red: '#b3242a',
  green: '#1c7545',
  yellow: '#c98a00',
  blue: '#2a50c4',
};
const TINT: Record<LudoColor, string> = {
  red: '#fde3e4',
  green: '#d9f2e4',
  yellow: '#fdf0cc',
  blue: '#dde6fd',
};
/** Darker shades of each colour, readable as text on the cream page. */
const TEXT: Record<LudoColor, string> = {
  red: '#b3242a',
  green: '#1c7545',
  yellow: '#80560a',
  blue: '#2a50c4',
};
const NAME: Record<LudoColor, string> = {
  red: 'Red',
  green: 'Green',
  yellow: 'Yellow',
  blue: 'Blue',
};

const pct = (n: number) => `${((n + 0.5) / 15) * 100}%`;

/** Centre of a yard spot, symmetric inside the 6x6 yard so the four pieces sit in a neat square. */
const YARD_ORIGIN: ReadonlyArray<readonly [number, number]> = [
  [0, 0],
  [0, 9],
  [9, 9],
  [9, 0],
];
const yardCentre = (seat: number, pieceNo: number): readonly [number, number] => {
  const [r, c] = YARD_ORIGIN[seat]!;
  return [r + (pieceNo >= 2 ? 4.05 : 1.95), c + (pieceNo % 2 === 1 ? 4.05 : 1.95)];
};

interface Spot {
  id: string;
  owner: string;
  seat: number;
  pieceNo: number;
  progress: number;
  row: number;
  col: number;
  dx: number;
  dy: number;
}

/** Everything on the board, with a small offset so pieces sharing a square are all visible. */
function placePieces(view: LudoView): Spot[] {
  const spots: Spot[] = [];
  for (const p of view.players) {
    const seat = view.seats[p.id]!;
    view.pieces[p.id]!.forEach((progress, pieceNo) => {
      const [row, col] =
        progress === YARD
          ? (([r, c]) => [r - 0.5, c - 0.5] as const)(yardCentre(seat, pieceNo))
          : pieceCell(seat, pieceNo, progress);
      spots.push({
        id: `${p.id}:${pieceNo}`,
        owner: p.id,
        seat,
        pieceNo,
        progress,
        row,
        col,
        dx: 0,
        dy: 0,
      });
    });
  }
  const groups = new Map<string, Spot[]>();
  for (const s of spots) {
    if (s.progress === YARD) continue;
    const key = `${s.row},${s.col}`;
    groups.set(key, [...(groups.get(key) ?? []), s]);
  }
  for (const group of groups.values()) {
    if (group.length < 2) continue;
    group.forEach((s, i) => {
      const angle = (i / group.length) * Math.PI * 2 - Math.PI / 4;
      s.dx = Math.cos(angle) * 0.3;
      s.dy = Math.sin(angle) * 0.3;
    });
  }
  return spots;
}

function describe(view: LudoView, e: LudoEvent | null, meId: string): string {
  if (!e) return '';
  const who = nameOf(view.players, e.by, meId);
  const lost = e.captured.map((id) => nameOf(view.players, id, meId));
  const auto = e.auto ? ' (time ran out, played automatically)' : '';
  switch (e.note) {
    case 'start':
      return `${who} starts. Roll the dice!`;
    case 'rolled':
      return `${who} rolled a ${e.roll}.`;
    case 'noMove':
      return `${who} rolled a ${e.roll} but has no move.${auto}`;
    case 'tripleSix':
      return `${who} rolled three sixes in a row. Turn lost!`;
    case 'enter':
      return `${who} rolled a ${e.roll} and brought a piece out.${auto}`;
    case 'moved':
      return `${who} moved a piece ${e.roll}.${auto}`;
    case 'captured':
      return `${who} captured a piece of ${lost.join(' and ')}! Roll again.${auto}`;
    case 'home':
      return `${who} got a piece home! Roll again.${auto}`;
    case 'resigned':
      return `${who} left the game.`;
  }
}

const PIPS: Record<number, Array<[number, number]>> = {
  1: [[1, 1]],
  2: [[0, 0], [2, 2]],
  3: [[0, 0], [1, 1], [2, 2]],
  4: [[0, 0], [0, 2], [2, 0], [2, 2]],
  5: [[0, 0], [0, 2], [1, 1], [2, 0], [2, 2]],
  6: [[0, 0], [0, 2], [1, 0], [1, 2], [2, 0], [2, 2]],
}; // prettier-ignore

function Die({
  value,
  rollKey,
  color,
}: {
  value: number | null;
  rollKey: number;
  color: LudoColor;
}) {
  return (
    <svg
      key={rollKey}
      viewBox="0 0 64 64"
      role="img"
      aria-label={value ? `Dice: ${value}` : 'Dice: not rolled yet'}
      className={`size-20 shrink-0 ${value ? 'ludo-die' : ''}`}
      style={{ filter: 'drop-shadow(0 6px 8px rgba(11,16,48,0.28))' }}
    >
      <defs>
        <linearGradient id="die-face" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#ffffff" />
          <stop offset="1" stopColor="#ece7f6" />
        </linearGradient>
      </defs>
      <rect
        x="4"
        y="4"
        width="56"
        height="56"
        rx="14"
        fill="url(#die-face)"
        stroke={FILL[color]}
        strokeWidth="4"
      />
      <rect
        x="9"
        y="9"
        width="46"
        height="46"
        rx="10"
        fill="none"
        stroke="#fff"
        strokeWidth="2"
        opacity="0.8"
      />
      {(value ? PIPS[value]! : []).map(([r, c]) => (
        <circle key={`${r}${c}`} cx={20 + c * 12} cy={20 + r * 12} r="5" fill="#0b1030" />
      ))}
      {!value && (
        <text x="32" y="42" textAnchor="middle" fontSize="28" fontWeight="800" fill={FILL[color]}>
          ?
        </text>
      )}
    </svg>
  );
}

const YARD_CORNER: ReadonlyArray<readonly [number, number]> = [
  [0, 0],
  [0, 9],
  [9, 9],
  [9, 0],
];

const STAR =
  'M0,-0.36 L0.1,-0.11 L0.36,-0.11 L0.16,0.06 L0.23,0.32 L0,0.17 L-0.23,0.32 L-0.16,0.06 L-0.36,-0.11 L-0.1,-0.11 Z';
/** Direction each colour's home column points (towards the centre). */
const HOME_ARROW = [0, 90, 180, 270];
const BOARD_FILL: Record<LudoColor, string> = {
  red: '#dc2f35',
  green: '#1f9a55',
  yellow: '#f6b21b',
  blue: '#2a63d6',
};

function Board({ active }: { active: ReadonlySet<number> }) {
  const cells: React.ReactNode[] = [];
  // track: plain white squares with thin grey lines, like a printed board
  TRACK.forEach(([r, c], i) => {
    const startSeat = START_INDEX.indexOf(i as 0 | 13 | 26 | 39);
    cells.push(
      <rect
        key={`t${i}`}
        x={c}
        y={r}
        width="1"
        height="1"
        fill={startSeat >= 0 ? BOARD_FILL[LUDO_COLORS[startSeat]!] : '#fff'}
        stroke="#b9c2d4"
        strokeWidth="0.04"
      />,
    );
    if (startSeat < 0 && SAFE_TRACK_INDEXES.has(i))
      cells.push(
        <path
          key={`s${i}`}
          d={STAR}
          fill="#8d97ac"
          transform={`translate(${c + 0.5} ${r + 0.52})`}
        />,
      );
  });
  // home columns: solid colour, with an arrow pointing at the centre
  LUDO_COLORS.forEach((c, seat) => {
    HOME_COLUMN[seat]!.forEach(([r, col], i) =>
      cells.push(
        <rect
          key={`h${c}${i}`}
          x={col}
          y={r}
          width="1"
          height="1"
          fill={BOARD_FILL[c]}
          stroke="#fff"
          strokeWidth="0.05"
        />,
      ),
    );
    const [ar, ac] = HOME_COLUMN[seat]![0]!;
    cells.push(
      <path
        key={`ar${c}`}
        d="M-0.2,-0.26 L0.22,0 L-0.2,0.26 L-0.1,0 Z"
        fill="#fff"
        transform={`translate(${ac + 0.5} ${ar + 0.5}) rotate(${HOME_ARROW[seat]})`}
      />,
    );
  });
  // yards: bright flat colour, white panel, four pale spots (unused colours are muted)
  LUDO_COLORS.forEach((c, seat) => {
    const [r, col] = YARD_CORNER[seat]!;
    const on = active.has(seat);
    cells.push(
      <g key={`y${c}`} opacity={on ? 1 : 0.55}>
        <rect x={col} y={r} width="6" height="6" rx="0.5" fill={BOARD_FILL[c]} />
        <rect x={col + 0.85} y={r + 0.85} width="4.3" height="4.3" rx="0.55" fill="#fff" />
        {[0, 1, 2, 3].map((i) => {
          const [sr, sc] = yardCentre(seat, i);
          return (
            <circle
              key={i}
              cx={sc}
              cy={sr}
              r="0.62"
              fill={TINT[c]}
              stroke={BOARD_FILL[c]}
              strokeOpacity="0.35"
              strokeWidth="0.06"
            />
          );
        })}
      </g>,
    );
  });
  // centre: four flat triangles
  const tri = (pts: string, c: LudoColor) => (
    <polygon key={`c${c}`} points={pts} fill={BOARD_FILL[c]} stroke="#fff" strokeWidth="0.05" />
  );
  cells.push(
    tri('6,6 6,9 7.5,7.5', 'red'),
    tri('6,6 9,6 7.5,7.5', 'green'),
    tri('9,6 9,9 7.5,7.5', 'yellow'),
    tri('6,9 9,9 7.5,7.5', 'blue'),
  );
  return (
    <svg viewBox="0 0 15 15" className="absolute inset-0 size-full" aria-hidden="true">
      <rect width="15" height="15" fill="#fff" />
      {cells}
    </svg>
  );
}

/** A chess-pawn game piece, drawn in the colour of its player. */
function Pawn({ color, glow }: { color: LudoColor; glow?: boolean }) {
  return (
    <svg
      viewBox="0 0 40 56"
      aria-hidden="true"
      className={`block size-full overflow-visible ${glow ? 'ludo-pulse' : ''}`}
    >
      <defs>
        <radialGradient id={`pawn-head-${color}`} cx="0.35" cy="0.3" r="0.8">
          <stop offset="0" stopColor={LIGHT[color]} />
          <stop offset="0.55" stopColor={BOARD_FILL[color]} />
          <stop offset="1" stopColor={DARK[color]} />
        </radialGradient>
        <linearGradient id={`pawn-body-${color}`} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor={DARK[color]} />
          <stop offset="0.35" stopColor={LIGHT[color]} />
          <stop offset="0.6" stopColor={BOARD_FILL[color]} />
          <stop offset="1" stopColor={DARK[color]} />
        </linearGradient>
      </defs>
      {glow && (
        <ellipse cx="20" cy="47" rx="19" ry="8" fill="none" stroke="#ffd23f" strokeWidth="3.5" />
      )}
      <ellipse cx="20" cy="50" rx="15" ry="4.5" fill="#0b1030" opacity="0.28" />
      <ellipse cx="20" cy="46" rx="15" ry="6" fill={DARK[color]} />
      <path
        d="M7 45 C8 34 14 29 16 23 L24 23 C26 29 32 34 33 45 C28 49 12 49 7 45 Z"
        fill={`url(#pawn-body-${color})`}
      />
      <ellipse cx="20" cy="23.5" rx="8.5" ry="3" fill={DARK[color]} />
      <circle cx="20" cy="14" r="9.5" fill={`url(#pawn-head-${color})`} />
      <ellipse
        cx="16.2"
        cy="10.2"
        rx="3.4"
        ry="2.2"
        fill="#fff"
        opacity="0.6"
        transform="rotate(-30 16.2 10.2)"
      />
    </svg>
  );
}

export function LudoOnline({
  view,
  send,
  meId,
  deadlineAt,
  clockOffset,
}: OnlineScreenProps<LudoView>) {
  const [confirm, setConfirm] = useState(false);
  const finished = view.phase === 'finished';
  const myColor = LUDO_COLORS[view.seats[meId]!]!;
  const myTurn = !finished && view.turnId === meId;
  const canRoll = myTurn && view.phase === 'roll';
  const picking = myTurn && view.phase === 'move';
  const turnColor = LUDO_COLORS[view.seats[view.turnId]!]!;
  const shown = view.dice ?? view.last?.roll ?? null;
  const rollKey = useRollCount(view.last);
  const spots = placePieces(view);
  const out = view.resigned.includes(meId);
  const turnPlayer = view.players.find((p) => p.id === view.turnId)!;
  const active = new Set(Object.values(view.seats));
  const bannerColor = finished
    ? LUDO_COLORS[view.seats[view.winnerId ?? view.turnId]!]!
    : turnColor;

  let status: string;
  if (finished) status = `${nameOf(view.players, view.winnerId, meId)} won the game!`;
  else if (out) status = 'You left this game. You can keep watching.';
  else if (canRoll) status = 'Your turn: roll the dice!';
  else if (picking) status = `You rolled a ${view.dice}. Choose a piece to move.`;
  else status = `${nameOf(view.players, view.turnId)} is playing…`;

  return (
    <div className="grid gap-4 lg:grid-cols-[minmax(0,34rem)_minmax(0,1fr)] lg:grid-rows-[auto_auto_auto_1fr] lg:gap-x-8">
      <section
        aria-label="Whose turn"
        className="flex items-center gap-3 rounded-3xl border-2 p-3 sm:p-4 lg:col-start-2 lg:row-start-1"
        style={{ backgroundColor: TINT[bannerColor], borderColor: FILL[bannerColor] }}
      >
        <span className="relative shrink-0">
          <Avatar
            name={finished ? nameOf(view.players, view.winnerId) : turnPlayer.nickname}
            className="size-12 text-xl"
          />
          <span
            aria-hidden="true"
            className="absolute -bottom-1 -right-1 size-5 rounded-full border-2 border-white"
            style={{ backgroundColor: FILL[bannerColor] }}
          />
        </span>
        <div className="min-w-0 flex-1">
          <p role="status" className="font-display text-lg font-bold leading-snug sm:text-xl">
            {status}
          </p>
          <p className="min-h-5 text-sm text-ink/75">{describe(view, view.last, meId)}</p>
        </div>
        {finished ? (
          <span aria-hidden="true" className="text-3xl">
            🏆
          </span>
        ) : (
          <Countdown deadlineAt={deadlineAt} clockOffset={clockOffset} />
        )}
      </section>

      <div
        className="relative mx-auto w-full max-w-[34rem] rounded-[1.6rem] bg-gradient-to-br from-[#2f6fe0] to-[#1d3fa6] p-[3.2%] shadow-xl lg:col-start-1 lg:row-span-4 lg:row-start-1"
        role="group"
        aria-label="Ludo board"
      >
        {['left-0 top-0', 'right-0 top-0', 'bottom-0 left-0', 'bottom-0 right-0'].map((pos) => (
          <span
            key={pos}
            aria-hidden="true"
            className={`absolute ${pos} size-[5%] rounded-full border-[3px] border-[#1d3fa6] bg-white`}
          />
        ))}
        <div className="relative aspect-square overflow-hidden rounded-md ring-2 ring-[#f6c64a]">
          <Board active={active} />
          {spots.map((s) => {
            const color = LUDO_COLORS[s.seat]!;
            const movable = picking && s.owner === meId && view.legal.includes(s.pieceNo);
            const style = {
              left: `calc(${pct(s.col)} + ${(s.dx / 15) * 100}%)`,
              top: `calc(${pct(s.row)} + ${(s.dy / 15) * 100}% - 0.9%)`,
            };
            return movable ? (
              <button
                key={s.id}
                type="button"
                aria-label={`Move your ${NAME[color]} piece ${s.pieceNo + 1}${
                  s.progress === YARD ? ' out of the yard' : ''
                }`}
                onClick={() => void send({ type: 'move', piece: s.pieceNo })}
                className="absolute z-20 grid -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full"
                style={{ ...style, width: 'max(8%, 44px)', height: 'max(10.4%, 44px)' }}
              >
                <span className="block h-[88%] w-[64%]">
                  <Pawn color={color} glow />
                </span>
              </button>
            ) : (
              <span
                key={s.id}
                role="img"
                aria-label={`${nameOf(view.players, s.owner, meId)}'s ${NAME[color]} piece ${s.pieceNo + 1}${
                  s.progress === YARD ? ', in the yard' : s.progress === HOME ? ', home' : ''
                }`}
                className="absolute z-10 -translate-x-1/2 -translate-y-1/2 transition-[left,top] duration-300 motion-reduce:transition-none"
                style={{ ...style, width: '5.8%', height: '8.2%' }}
              >
                <Pawn color={color} />
              </span>
            );
          })}
        </div>
      </div>

      <div className="flex items-center gap-4 lg:col-start-2 lg:row-start-2">
        <Die value={shown} rollKey={rollKey} color={turnColor} />
        <button
          type="button"
          className="btn btn-primary min-h-16 flex-1 text-xl"
          disabled={!canRoll}
          onClick={() => void send({ type: 'roll' })}
        >
          {canRoll ? 'Roll dice' : picking ? 'Pick a piece' : finished ? 'Game over' : 'Waiting…'}
        </button>
      </div>

      <ul
        aria-label="Players"
        className="grid gap-2 sm:grid-cols-2 lg:col-start-2 lg:row-start-3 lg:grid-cols-1"
      >
        {view.players.map((p: Player) => {
          const c = LUDO_COLORS[view.seats[p.id]!]!;
          const home = view.pieces[p.id]!.filter((v) => v === HOME).length;
          const away = view.resigned.includes(p.id);
          const turn = !finished && view.turnId === p.id;
          return (
            <li
              key={p.id}
              aria-current={turn ? 'true' : undefined}
              className={`flex items-center gap-3 rounded-2xl border-2 bg-white px-3 py-2 transition-shadow ${
                turn ? 'shadow-md' : 'border-ink/10'
              } ${away ? 'opacity-50' : ''}`}
              style={turn ? { borderColor: FILL[c] } : undefined}
            >
              <span className="relative">
                <Avatar name={p.nickname} />
                <span
                  aria-hidden="true"
                  className="absolute -bottom-1 -right-1 size-4 rounded-full border-2 border-white"
                  style={{ backgroundColor: FILL[c] }}
                />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate font-semibold">
                  {nameOf(view.players, p.id, meId)}
                </span>
                <span className="block text-sm text-ink/70">
                  {NAME[c]} · {away ? 'left' : `${home}/${PIECES_PER_PLAYER} home`}
                </span>
              </span>
              <span aria-hidden="true" className="flex gap-1">
                {Array.from({ length: PIECES_PER_PLAYER }, (_, i) => (
                  <span
                    key={i}
                    className="size-3 rounded-full border-2"
                    style={{
                      borderColor: FILL[c],
                      backgroundColor: i < home ? FILL[c] : 'transparent',
                    }}
                  />
                ))}
              </span>
              {turn && (
                <span className="rounded-full bg-navy-950 px-2 py-0.5 text-xs font-bold text-white">
                  Turn
                </span>
              )}
            </li>
          );
        })}
      </ul>

      <div className="flex flex-col items-center gap-3 lg:col-start-2 lg:row-start-4 lg:items-start">
        <p className="text-sm text-ink/70">
          You are <strong style={{ color: TEXT[myColor] }}>{NAME[myColor]}</strong>. Stars and
          coloured start squares are safe.
        </p>
        {!finished &&
          !out &&
          (confirm ? (
            <div
              role="group"
              aria-label="Confirm leaving"
              className="flex flex-wrap items-center gap-2"
            >
              <span className="text-sm">Leave this game? Your pieces will be removed.</span>
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => void send({ type: 'resign' })}
              >
                Yes, leave
              </button>
              <button type="button" className="btn btn-secondary" onClick={() => setConfirm(false)}>
                Keep playing
              </button>
            </div>
          ) : (
            <button type="button" className="btn btn-secondary" onClick={() => setConfirm(true)}>
              Leave game
            </button>
          ))}
      </div>
    </div>
  );
}

const ROLL_NOTES = new Set(['rolled', 'noMove', 'tripleSix']);

/** Counts dice rolls so the die animates when a number lands, not when a piece moves. */
function useRollCount(last: LudoEvent | null): number {
  const [count, setCount] = useState(0);
  const seen = useRef(last);
  useEffect(() => {
    if (last === seen.current) return;
    seen.current = last;
    if (last && ROLL_NOTES.has(last.note)) setCount((n) => n + 1);
  }, [last]);
  return count;
}
