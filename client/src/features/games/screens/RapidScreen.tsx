import { useEffect, useState } from 'react';
import { currentQuestion, type RapidState } from '@gamemela/shared';
import { Banner } from '../components';
import type { ScreenProps } from '../registry';

function useSecondsLeft(deadlineAt: number | null, active: boolean) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!active) return;
    const id = setInterval(() => setNow(Date.now()), 200);
    return () => clearInterval(id);
  }, [active]);
  return deadlineAt === null ? 0 : Math.max(0, Math.ceil((deadlineAt - now) / 1000));
}

export function RapidScreen({ state, dispatch, players, error }: ScreenProps) {
  const s = state as RapidState;
  const who = players[s.turn]!;
  const playing = s.phase === 'playing';
  const left = useSecondsLeft(s.deadlineAt, playing);
  const [showAnswer, setShowAnswer] = useState(false);
  const q = currentQuestion(s);

  useEffect(() => {
    if (playing && s.deadlineAt !== null && Date.now() >= s.deadlineAt)
      dispatch({ type: 'timeUp' });
  }, [left, playing, s.deadlineAt, dispatch]);

  useEffect(() => setShowAnswer(false), [s.pos]);

  const next = s.turn + 1 >= s.players.length ? 'See results' : 'Next player';
  const label = players.length > 1 ? who.nickname : 'You';

  if (s.phase === 'ready')
    return (
      <div className="flex flex-col items-center gap-4 text-center">
        <h2 className="text-2xl font-bold">
          {players.length > 1 ? `${who.nickname}, you're up!` : 'Ready?'}
        </h2>
        <p>
          You have <strong>{s.seconds} seconds</strong>. Say the answer out loud. Tap ✔ if it is
          right, or Pass to skip.
        </p>
        <button
          type="button"
          className="btn btn-primary w-full"
          onClick={() => dispatch({ type: 'start' })}
        >
          Start
        </button>
        {players.length > 1 && (
          <p className="text-sm text-slate-600">Pass the device to {who.nickname}.</p>
        )}
      </div>
    );

  if (s.phase === 'turnOver')
    return (
      <div className="flex flex-col gap-4 text-center">
        <Banner tone="info">
          ⏰ Time's up!
          <div className="text-base font-normal">
            {label} got {s.turnCorrect} right and passed {s.turnPassed}.
          </div>
        </Banner>
        <button
          type="button"
          className="btn btn-primary"
          onClick={() => dispatch({ type: 'next' })}
        >
          {next}
        </button>
      </div>
    );

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between gap-3">
        <p className="font-semibold">{label}</p>
        <p
          role="timer"
          aria-label={`${left} seconds left`}
          className="rounded-full bg-navy-950 px-4 py-1.5 font-display text-xl font-bold tabular-nums text-white"
        >
          {left}s
        </p>
      </div>
      <progress className="h-2 w-full" max={s.seconds} value={left} aria-hidden="true" />
      <p className="text-sm text-slate-600">
        {q.topic} · correct this turn: {s.turnCorrect}
      </p>
      <p className="min-h-24 rounded-2xl bg-white p-5 text-center text-2xl font-semibold shadow-sm">
        {q.question}
      </p>
      <button
        type="button"
        className="btn btn-secondary"
        aria-pressed={showAnswer}
        onClick={() => setShowAnswer((v) => !v)}
      >
        {showAnswer ? `Answer: ${q.answers[0]}` : 'Show answer'}
      </button>
      <div className="grid grid-cols-2 gap-3">
        <button
          type="button"
          className="btn btn-primary"
          onClick={() => dispatch({ type: 'correct' })}
        >
          ✔ Correct
        </button>
        <button
          type="button"
          className="btn btn-secondary"
          onClick={() => dispatch({ type: 'pass' })}
        >
          Pass →
        </button>
      </div>
      {error && (
        <p role="alert" className="text-center text-red-700">
          {error}
        </p>
      )}
    </div>
  );
}
