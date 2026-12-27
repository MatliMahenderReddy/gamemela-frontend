import type { CharadesView } from '@gamemela/shared';
import { Scoreboard } from '../games/components';
import { Banner } from '../games/components';
import { Countdown, Heading, nameOf, type OnlineScreenProps } from './shared';

export function DcOnline({
  view,
  send,
  meId,
  deadlineAt,
  clockOffset,
}: OnlineScreenProps<CharadesView>) {
  if (view.phase === 'finished') return null;
  const isActor = view.actorId === meId;
  const actor = nameOf(view.players, view.actorId, meId);
  const others = view.players.filter((p) => p.id !== meId);

  return (
    <div className="flex flex-col gap-4">
      <Scoreboard players={view.players} scores={view.scores} activeId={view.actorId} />
      <Heading
        right={
          view.phase === 'acting' ? (
            <Countdown deadlineAt={deadlineAt} clockOffset={clockOffset} />
          ) : null
        }
      >
        Turn {view.turn + 1} of {view.total}
      </Heading>

      {view.phase === 'ready' && (
        <div className="flex flex-col gap-3 text-center">
          <p className="text-lg font-semibold">{isActor ? "You're up!" : `${actor} is up next`}</p>
          {isActor ? (
            <>
              <p>
                Press Start to see the secret title and start the clock. Act it out without
                speaking, and don&apos;t show anyone your screen!
              </p>
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => void send({ type: 'start' })}
              >
                Start my turn
              </button>
            </>
          ) : (
            <p>Get ready to guess. Say your guesses out loud (or on your call).</p>
          )}
        </div>
      )}

      {view.phase === 'acting' && isActor && view.title && (
        <div className="flex flex-col gap-3">
          <p className="text-center text-sm font-medium uppercase tracking-wide text-slate-600">
            Secret {view.category?.toLowerCase()} – act it out!
          </p>
          <p className="rounded-2xl bg-indigo-50 p-5 text-center text-3xl font-bold">
            {view.title}
          </p>
          <p className="text-center text-sm">Someone guessed it? Tap their name:</p>
          <ul className="grid gap-2 min-[420px]:grid-cols-2">
            {others.map((p) => (
              <li key={p.id}>
                <button
                  type="button"
                  className="btn btn-primary w-full justify-center"
                  onClick={() => void send({ type: 'guessed', guesserId: p.id })}
                >
                  ✔ {p.nickname} got it
                </button>
              </li>
            ))}
          </ul>
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => void send({ type: 'skip' })}
          >
            Skip this one
          </button>
        </div>
      )}

      {view.phase === 'acting' && !isActor && (
        <div className="flex flex-col gap-2 text-center">
          <p className="text-lg font-semibold">{actor} is acting!</p>
          <p className="rounded-2xl bg-white p-4 shadow-sm">
            Hint: a <strong>{view.category}</strong> · {view.wordCount}{' '}
            {view.wordCount === 1 ? 'word' : 'words'}
          </p>
          <p className="text-sm text-slate-700">
            Shout out your guesses. {actor} will give a point to whoever gets it.
          </p>
        </div>
      )}

      {view.phase === 'result' && (
        <div className="flex flex-col gap-3 text-center">
          <Banner tone={view.outcome === 'guessed' ? 'good' : 'info'}>
            {view.outcome === 'guessed'
              ? `✔ ${nameOf(view.players, view.guesserId, meId)} guessed it! +1 each for ${nameOf(view.players, view.actorId, meId)} and the guesser`
              : view.outcome === 'timeout'
                ? "⏰ Time's up!"
                : 'Skipped'}
            <div className="mt-1 text-2xl font-bold">{view.title}</div>
          </Banner>
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => void send({ type: 'next', turn: view.turn })}
          >
            {view.turn + 1 >= view.total ? 'See results' : 'Next turn'}
          </button>
        </div>
      )}
    </div>
  );
}
