import type { TttView } from '@gamemela/shared';
import { useState } from 'react';
import { Heading, nameOf, type OnlineScreenProps } from './shared';

export function TttOnline({ view, send, meId }: OnlineScreenProps<TttView>) {
  const [confirm, setConfirm] = useState(false);
  const mark = (id: string | null) => (id ? view.marks[id] : null);
  const myTurn = view.phase === 'playing' && view.turnId === meId;
  const label = (i: number) =>
    `Row ${Math.floor(i / 3) + 1}, column ${(i % 3) + 1}, ${mark(view.board[i] ?? null) ?? 'empty'}`;

  let status: string;
  if (view.phase === 'playing')
    status = myTurn
      ? `Your turn (${mark(meId)})`
      : `Waiting for ${nameOf(view.players, view.turnId)} (${mark(view.turnId)})`;
  else if (view.draw) status = "It's a draw!";
  else if (view.resigned)
    status = `${nameOf(view.players, view.resigned, meId)} resigned. ${nameOf(view.players, view.winnerId, meId)} wins!`;
  else status = `${nameOf(view.players, view.winnerId, meId)} wins!`;

  return (
    <div className="flex flex-col items-center gap-4">
      <Heading>Tic Tac Toe</Heading>
      <p role="status" className="text-center text-lg font-medium">
        {status}
      </p>
      <p className="text-sm text-slate-700">
        You are <strong>{mark(meId)}</strong>
      </p>
      <div role="group" aria-label="Board" className="grid w-full max-w-xs grid-cols-3 gap-2">
        {view.board.map((owner, i) => {
          const inLine = view.line?.includes(i);
          return (
            <button
              key={i}
              type="button"
              aria-label={label(i)}
              disabled={!myTurn || owner !== null}
              onClick={() => void send({ type: 'place', cell: i })}
              className={`aspect-square min-h-16 rounded-xl border-2 text-5xl font-bold ${
                inLine
                  ? 'border-indigo-600 bg-indigo-50 ring-4 ring-indigo-400/40'
                  : 'border-ink/15 bg-white hover:border-ink/40'
              } ${mark(owner) === 'X' ? 'text-indigo-600' : 'text-coral-600'} enabled:hover:bg-indigo-50 disabled:cursor-default`}
            >
              {mark(owner)}
            </button>
          );
        })}
      </div>
      {view.phase === 'playing' &&
        (confirm ? (
          <div
            role="group"
            aria-label="Confirm resign"
            className="flex flex-wrap items-center gap-2"
          >
            <span className="text-sm">Give up this game?</span>
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => void send({ type: 'resign' })}
            >
              Yes, resign
            </button>
            <button type="button" className="btn btn-secondary" onClick={() => setConfirm(false)}>
              Keep playing
            </button>
          </div>
        ) : (
          <button type="button" className="btn btn-secondary" onClick={() => setConfirm(true)}>
            Resign
          </button>
        ))}
    </div>
  );
}
