import type { WyrView } from '@gamemela/shared';
import { Countdown, Heading, nameOf, type OnlineScreenProps } from './shared';

export function WyrOnline({
  view,
  send,
  meId,
  deadlineAt,
  clockOffset,
}: OnlineScreenProps<WyrView>) {
  if (view.phase === 'finished' || !view.prompt) return null;
  const voting = view.phase === 'voting';
  const waitingFor = view.players.length - view.voted.length;

  const option = (key: 'a' | 'b', text: string) => {
    const mine = view.myVote === key;
    const names = view.tally?.[key] ?? [];
    return (
      <div key={key} className="flex flex-col gap-2">
        <button
          type="button"
          aria-pressed={mine}
          disabled={!voting || view.myVote !== null}
          onClick={() => void send({ type: 'vote', choice: key })}
          className={`btn min-h-20 justify-center rounded-2xl border-2 text-center text-lg ${
            mine
              ? 'border-indigo-600 bg-indigo-50 font-bold ring-4 ring-indigo-500/15'
              : 'border-ink/15 bg-white hover:border-ink/40'
          } disabled:cursor-default`}
        >
          <span>
            <span className="mr-1 font-bold">{key.toUpperCase()}.</span>
            {text}
            {mine && <span className="sr-only"> (your choice)</span>}
            {mine && <span aria-hidden="true"> ✔</span>}
          </span>
        </button>
        {view.tally && (
          <p
            className="text-center text-sm"
            aria-label={`${names.length} votes for ${key.toUpperCase()}`}
          >
            <strong>{names.length}</strong> {names.length === 1 ? 'vote' : 'votes'}
            {names.length > 0 && (
              <> · {names.map((id) => nameOf(view.players, id, meId)).join(', ')}</>
            )}
          </p>
        )}
      </div>
    );
  };

  return (
    <div className="flex flex-col gap-4">
      <Heading
        right={voting ? <Countdown deadlineAt={deadlineAt} clockOffset={clockOffset} /> : null}
      >
        Would you rather… ({view.round + 1}/{view.total})
      </Heading>
      <div className="flex flex-col gap-4">
        {option('a', view.prompt.a)}
        <p aria-hidden="true" className="text-center text-sm font-semibold text-slate-600">
          or
        </p>
        {option('b', view.prompt.b)}
      </div>
      {voting ? (
        <p role="status" className="text-center text-sm text-slate-700">
          {view.myVote === null
            ? `Pick one. ${view.voted.length} of ${view.players.length} voted.`
            : waitingFor > 0
              ? `Waiting for ${waitingFor} more…`
              : 'All votes in!'}
        </p>
      ) : (
        <>
          {view.tally && view.tally.none.length > 0 && (
            <p className="text-center text-sm text-slate-700">
              Did not vote: {view.tally.none.map((id) => nameOf(view.players, id, meId)).join(', ')}
            </p>
          )}
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => void send({ type: 'next', round: view.round })}
          >
            {view.round + 1 >= view.total ? 'See results' : 'Next round'}
          </button>
        </>
      )}
    </div>
  );
}
