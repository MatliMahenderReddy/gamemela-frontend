import { useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import type { GameMeta, GameResults, Player, Reward } from '@gamemela/shared';
import { RewardCard } from '../progress/RewardCard';
import { Avatar } from '../../components/art';

export function Scoreboard({
  players,
  scores,
  activeId,
}: {
  players: Player[];
  scores: Record<string, number>;
  activeId: string | null;
}) {
  return (
    <ul aria-label="Scores" className="flex flex-wrap gap-2">
      {players.map((p) => {
        const active = p.id === activeId;
        return (
          <li
            key={p.id}
            aria-current={active ? 'true' : undefined}
            className={`flex items-center gap-2 rounded-full py-1 pl-1 pr-3.5 text-sm font-bold transition-all ${
              active
                ? 'bg-indigo-600 text-white shadow-[0_8px_20px_-8px_rgb(108_77_246/0.8)]'
                : 'bg-white text-ink shadow-sm'
            }`}
          >
            <Avatar name={p.nickname} className="size-7 text-sm" />
            <span>
              {p.nickname}
              {active && <span className="sr-only"> (current turn)</span>}: {scores[p.id] ?? 0}
            </span>
          </li>
        );
      })}
    </ul>
  );
}

export function HowToPlay({ steps }: { steps: string[] }) {
  return (
    <details className="group rounded-2xl bg-white p-3 shadow-sm">
      <summary className="flex min-h-11 cursor-pointer items-center justify-between gap-2 px-1 font-display text-lg font-semibold">
        How to play
      </summary>
      <ol className="list-decimal space-y-1 pb-2 pl-6">
        {steps.map((s) => (
          <li key={s}>{s}</li>
        ))}
      </ol>
    </details>
  );
}

export function QuitButton({ onQuit }: { onQuit: () => void }) {
  const [asking, setAsking] = useState(false);
  if (!asking)
    return (
      <button type="button" className="btn btn-secondary" onClick={() => setAsking(true)}>
        Quit
      </button>
    );
  return (
    <div role="group" aria-label="Confirm quit" className="flex flex-wrap items-center gap-2">
      <span className="text-sm">Quit this game?</span>
      <button type="button" className="btn btn-primary" onClick={onQuit}>
        Yes, quit
      </button>
      <button type="button" className="btn btn-secondary" onClick={() => setAsking(false)}>
        Keep playing
      </button>
    </div>
  );
}

export function Results({
  game,
  players,
  results,
  competitive,
  reward,
  best,
  onPlayAgain,
}: {
  game: GameMeta;
  players: Player[];
  results: GameResults;
  competitive: boolean;
  reward?: Reward | null;
  best?: number;
  onPlayAgain: () => void;
}) {
  const ranked = [...players].sort(
    (a, b) => (results.scores[b.id] ?? 0) - (results.scores[a.id] ?? 0),
  );
  const winners = players.filter((p) => results.winnerIds.includes(p.id));
  const solo = players.length === 1;
  /** Equal scores share a place, so a tie shows two golds rather than gold and silver. */
  const place = (i: number) => {
    const score = results.scores[ranked[i]!.id] ?? 0;
    return ranked.findIndex((p) => (results.scores[p.id] ?? 0) === score);
  };
  return (
    <section aria-labelledby="results-h" className="flex flex-col gap-5">
      <div className="stage rounded-3xl p-6 text-center shadow-md sm:p-8">
        <p aria-hidden="true" className="text-6xl">
          {competitive && !solo && winners.length > 0 ? '🏆' : '🎉'}
        </p>
        <h2 id="results-h" className="mt-2 text-3xl sm:text-4xl">
          {solo && competitive
            ? `Great game! You scored ${results.scores[players[0]!.id] ?? 0}`
            : competitive
              ? winners.length === 0
                ? 'Game over'
                : winners.length === 1
                  ? `${winners[0]!.nickname} wins!`
                  : `It's a tie: ${winners.map((w) => w.nickname).join(' & ')}`
              : 'Thanks for playing!'}
        </h2>
      </div>
      {ranked.length > 0 && Object.keys(results.scores).length > 0 && (
        <ol className="divide-y divide-ink/10 overflow-hidden rounded-3xl bg-white shadow-sm">
          {ranked.map((p, i) => (
            <li key={p.id} className="flex items-center gap-3 p-3.5">
              {competitive && (
                <span
                  aria-hidden="true"
                  className="w-7 text-center font-display text-lg font-bold text-slate-600"
                >
                  {['🥇', '🥈', '🥉'][place(i)] ?? place(i) + 1}
                </span>
              )}
              <Avatar name={p.nickname} />
              <span className="flex-1 font-bold">
                {competitive && <span className="sr-only">{i + 1}. </span>}
                {p.nickname}
              </span>
              <span className="font-display text-lg font-bold">
                {results.scores[p.id] ?? 0} {competitive ? 'pts' : 'done'}
              </span>
            </li>
          ))}
        </ol>
      )}
      {reward && <RewardCard reward={reward} best={best} />}
      <div className="grid gap-3 sm:grid-cols-3">
        <button type="button" className="btn btn-primary" onClick={onPlayAgain}>
          Play again
        </button>
        <Link to={`/games/${game.slug}`} className="btn btn-secondary">
          Back to {game.title}
        </Link>
        <Link to="/games" className="btn btn-secondary">
          Choose another game
        </Link>
      </div>
    </section>
  );
}

export function Banner({ tone, children }: { tone: 'good' | 'bad' | 'info'; children: ReactNode }) {
  const cls = {
    good: 'bg-emerald-50 text-emerald-950 ring-1 ring-emerald-300',
    bad: 'bg-rose-50 text-rose-950 ring-1 ring-rose-300',
    info: 'bg-white text-ink shadow-sm',
  }[tone];
  return (
    <div role="status" className={`rounded-2xl p-4 text-center text-lg font-bold ${cls}`}>
      {children}
    </div>
  );
}
