import { useEffect, useState, type ReactNode } from 'react';
import type { GameResults, Player } from '@gamemela/shared';
import { Avatar } from '../../components/art';

export type Send = (action: unknown) => Promise<boolean>;

export interface OnlineScreenProps<V> {
  view: V;
  deadlineAt: number | null;
  clockOffset: number;
  meId: string;
  send: Send;
}

export function useSecondsLeft(deadlineAt: number | null, clockOffset: number): number | null {
  const calc = () =>
    deadlineAt === null
      ? null
      : Math.max(0, Math.ceil((deadlineAt - (Date.now() + clockOffset)) / 1000));
  const [left, setLeft] = useState(calc);
  useEffect(() => {
    setLeft(calc());
    if (deadlineAt === null) return;
    const id = setInterval(() => setLeft(calc()), 250);
    return () => clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [deadlineAt, clockOffset]);
  return left;
}

export function Countdown({
  deadlineAt,
  clockOffset,
}: {
  deadlineAt: number | null;
  clockOffset: number;
}) {
  const left = useSecondsLeft(deadlineAt, clockOffset);
  if (left === null) return null;
  const urgent = left <= 5;
  return (
    <p
      role="timer"
      aria-label={`${left} seconds left`}
      className={`flex min-w-16 items-center justify-center gap-1.5 rounded-full px-3.5 py-1.5 font-display text-lg font-bold tabular-nums transition-colors ${
        urgent ? 'bg-coral-500 text-ink' : 'bg-navy-950 text-white'
      }`}
    >
      <span aria-hidden="true">⏱</span>
      {left}s
    </p>
  );
}

export const nameOf = (players: Player[], id: string | null, meId?: string) => {
  if (!id) return 'Someone';
  const p = players.find((x) => x.id === id);
  return `${p?.nickname ?? 'Someone'}${id === meId ? ' (you)' : ''}`;
};

export function Heading({ children, right }: { children: ReactNode; right?: ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <h2 className="text-2xl">{children}</h2>
      {right}
    </div>
  );
}

export function FinalResults({
  players,
  results,
  competitive,
}: {
  players: Player[];
  results: GameResults;
  competitive: boolean;
}) {
  const ranked = [...players].sort(
    (a, b) => (results.scores[b.id] ?? 0) - (results.scores[a.id] ?? 0),
  );
  const winners = players.filter((p) => results.winnerIds.includes(p.id));
  return (
    <section
      aria-labelledby="final-h"
      className="stage flex flex-col gap-4 rounded-3xl p-5 text-center shadow-md sm:p-7"
    >
      <h2 id="final-h" className="text-3xl">
        {competitive
          ? winners.length === 0
            ? "It's a draw!"
            : winners.length === 1
              ? `🏆 ${winners[0]!.nickname} wins!`
              : `🏆 Tie: ${winners.map((w) => w.nickname).join(' & ')}`
          : 'Thanks for playing! 🎉'}
      </h2>
      {competitive && Object.keys(results.scores).length > 0 && (
        <ol className="divide-y divide-white/10 overflow-hidden rounded-2xl bg-white/10 text-left">
          {ranked.map((p, i) => (
            <li key={p.id} className="flex items-center gap-3 p-3">
              <Avatar name={p.nickname} className="size-9 text-base" />
              <span className="flex-1 font-bold">
                {i + 1}. {p.nickname}
              </span>
              <span className="font-display text-lg font-bold">
                {results.scores[p.id] ?? 0} pts
              </span>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
