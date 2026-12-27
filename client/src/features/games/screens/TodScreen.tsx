import type { TodState } from '@gamemela/shared';
import type { ScreenProps } from '../registry';

export function TodScreen({ state, dispatch, players, error }: ScreenProps) {
  const s = state as TodState;
  const who = players[s.turn % players.length]!;
  const round = Math.floor(s.turn / players.length) + 1;

  return (
    <div className="flex flex-col gap-4">
      <p className="text-sm text-slate-600">
        Round {round} of {s.rounds}
      </p>
      <h2 className="text-2xl font-bold">{who.nickname}, your turn</h2>

      {s.phase === 'choose' && (
        <>
          <p>Pick one. You can always skip a card.</p>
          <div className="grid grid-cols-2 gap-3">
            <button
              type="button"
              className="btn btn-primary min-h-20 text-xl"
              onClick={() => dispatch({ type: 'choose', kind: 'truth' })}
            >
              💬 Truth
            </button>
            <button
              type="button"
              className="btn btn-primary min-h-20 text-xl"
              onClick={() => dispatch({ type: 'choose', kind: 'dare' })}
            >
              🎯 Dare
            </button>
          </div>
        </>
      )}

      {s.phase === 'card' && s.card && (
        <>
          <div role="status" className="rounded-2xl bg-white p-6 text-center shadow-sm">
            <p className="mb-2 text-sm font-semibold uppercase tracking-wide text-indigo-700">
              {s.card.kind === 'truth' ? '💬 Truth' : '🎯 Dare'}
            </p>
            <p className="text-2xl font-semibold">{s.card.text}</p>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => dispatch({ type: 'done' })}
            >
              ✔ Done
            </button>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => dispatch({ type: 'skip' })}
            >
              Skip this card
            </button>
          </div>
        </>
      )}

      <button
        type="button"
        className="btn self-center text-slate-700 underline"
        onClick={() => dispatch({ type: 'end' })}
      >
        End game
      </button>
      {error && (
        <p role="alert" className="text-center text-red-700">
          {error}
        </p>
      )}
    </div>
  );
}
