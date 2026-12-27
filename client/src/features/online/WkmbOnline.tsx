import type { WkmbView } from '@gamemela/shared';
import { Scoreboard } from '../games/components';
import { Countdown, Heading, nameOf, type OnlineScreenProps } from './shared';

export function WkmbOnline({
  view,
  send,
  meId,
  deadlineAt,
  clockOffset,
}: OnlineScreenProps<WkmbView>) {
  if (view.phase === 'finished' || !view.question) return null;
  const isSubject = view.subjectId === meId;
  const subject = nameOf(view.players, view.subjectId, meId);
  const q = view.question;
  const reveal = view.phase === 'reveal';

  const canPick =
    (view.phase === 'answering' && isSubject) ||
    (view.phase === 'guessing' && !isSubject && view.myGuess === null);
  const type = view.phase === 'answering' ? 'answer' : 'guess';
  const waitingGuessers = view.players.length - 1 - view.guessed.length;

  let status: string;
  if (view.phase === 'answering')
    status = isSubject
      ? 'Your turn! Pick your real answer in secret.'
      : `${subject} is picking an answer…`;
  else if (view.phase === 'guessing')
    status = isSubject
      ? `Everyone is guessing your answer. Waiting for ${waitingGuessers} more…`
      : view.myGuess === null
        ? `What did ${view.players.find((p) => p.id === view.subjectId)?.nickname} pick?`
        : `Locked in. Waiting for ${waitingGuessers} more…`;
  else
    status =
      view.answer === null
        ? `${subject} did not answer in time. No points this round.`
        : `The answer was “${q.options[view.answer]}”.`;

  return (
    <div className="flex flex-col gap-4">
      <Scoreboard
        players={view.players}
        scores={view.scores}
        activeId={view.phase === 'answering' ? view.subjectId : null}
      />
      <Heading
        right={
          view.phase === 'reveal' ? null : (
            <Countdown deadlineAt={deadlineAt} clockOffset={clockOffset} />
          )
        }
      >
        Round {view.turn + 1} of {view.total}
      </Heading>
      <p className="text-sm text-slate-700">
        In the spotlight: <strong>{subject}</strong>
      </p>
      <p className="rounded-2xl bg-white p-4 text-center text-xl font-semibold shadow-sm">
        {isSubject
          ? q.text
          : q.text.replace(
              /^My /,
              `${view.players.find((p) => p.id === view.subjectId)?.nickname}'s `,
            )}
      </p>

      <ul className="flex flex-col gap-2">
        {q.options.map((text, i) => {
          const mineGuess = view.myGuess === i;
          const correct = view.answer === i && (reveal || isSubject);
          return (
            <li key={text}>
              <button
                type="button"
                disabled={!canPick}
                aria-pressed={mineGuess || (isSubject && view.answer === i)}
                onClick={() => void send({ type, option: i })}
                className={`btn min-h-14 w-full justify-start rounded-xl border-2 text-left ${
                  correct
                    ? 'border-emerald-600 bg-emerald-50 font-bold'
                    : mineGuess
                      ? 'border-indigo-600 bg-indigo-50 ring-4 ring-indigo-500/15'
                      : 'border-ink/15 bg-white hover:border-ink/40'
                } disabled:cursor-default`}
              >
                <span className="font-bold">{String.fromCharCode(65 + i)}.</span> {text}
                {correct && <span> ✔ {reveal ? 'Answer' : 'Your answer'}</span>}
                {mineGuess && !correct && <span> (your guess)</span>}
              </button>
            </li>
          );
        })}
      </ul>

      <p role="status" className="text-center text-sm text-slate-700">
        {status}
      </p>

      {reveal && view.guesses && (
        <ul
          aria-label="Guesses"
          className="divide-y divide-slate-200 rounded-xl border border-slate-200 bg-white"
        >
          {view.players
            .filter((p) => p.id !== view.subjectId)
            .map((p) => {
              const g = view.guesses![p.id];
              const ok = view.correctIds?.includes(p.id);
              return (
                <li key={p.id} className="flex justify-between gap-2 p-3 text-sm">
                  <span>{nameOf(view.players, p.id, meId)}</span>
                  <span>
                    {g === undefined
                      ? 'No guess'
                      : `${String.fromCharCode(65 + g)}. ${q.options[g]}`}{' '}
                    {ok ? '✔ +1' : g === undefined ? '' : '✖'}
                  </span>
                </li>
              );
            })}
        </ul>
      )}

      {reveal && (
        <button
          type="button"
          className="btn btn-primary"
          onClick={() => void send({ type: 'next', turn: view.turn })}
        >
          {view.turn + 1 >= view.total ? 'See results' : 'Next round'}
        </button>
      )}
    </div>
  );
}
