import { useState, type FormEvent } from 'react';
import { currentItem, type QuizState } from '@gamemela/shared';
import { Banner } from '../components';
import type { ScreenProps } from '../registry';

export function QuizScreen({ state, dispatch, players, error, lang }: ScreenProps) {
  const s = state as QuizState;
  const [text, setText] = useState('');
  const item = currentItem(s);
  const who = players.find((p) => p.id === s.players[s.index % s.players.length]!.id)!;
  const emojiOnly = item.clues.length === 1;
  const lastClue = s.cluesShown >= item.clues.length;
  const pointsNow = Math.max(1, item.clues.length - s.cluesShown + 1);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    dispatch({ type: 'answer', text });
    setText('');
  };

  return (
    <div className="flex flex-col gap-4">
      <p className="text-sm text-slate-600">
        Question {s.index + 1} of {s.items.length} · <span lang={lang}>{item.category}</span>
      </p>
      <p className="text-lg font-semibold">
        {players.length > 1 ? `${who.nickname}'s turn` : 'Your turn'}
        {!emojiOnly && s.phase === 'asking' && (
          <span className="ml-2 text-sm font-normal text-slate-600">
            ({pointsNow} {pointsNow === 1 ? 'point' : 'points'} available)
          </span>
        )}
      </p>

      {emojiOnly ? (
        <p
          role="img"
          aria-label="Emoji clue"
          className="rounded-2xl bg-white p-6 text-center text-6xl leading-tight shadow-sm"
        >
          {item.clues[0]}
        </p>
      ) : (
        <ol className="space-y-2">
          {item.clues.slice(0, s.cluesShown).map((c, i) => (
            <li key={c} className="rounded-xl bg-white p-3 shadow-sm">
              <span className="mr-2 font-semibold text-indigo-700">Clue {i + 1}:</span>
              <span lang={lang}>{c}</span>
            </li>
          ))}
        </ol>
      )}

      {s.phase === 'asking' && (
        <>
          <form onSubmit={submit} className="flex flex-col gap-3">
            <label className="flex flex-col gap-1 font-medium">
              Your answer
              <input
                className="field"
                value={text}
                maxLength={100}
                autoComplete="off"
                autoCapitalize="none"
                enterKeyHint="send"
                lang={lang}
                aria-describedby={lang === 'te' ? 'answer-hint' : undefined}
                onChange={(e) => setText(e.target.value)}
              />
            </label>
            {lang === 'te' && (
              <p id="answer-hint" className="text-sm text-slate-600">
                Type in Telugu or in English letters (for example “chandrudu”).
              </p>
            )}
            <button type="submit" className="btn btn-primary" disabled={!text.trim()}>
              Check answer
            </button>
          </form>
          <div className="flex flex-col gap-2 min-[480px]:flex-row">
            {!lastClue && (
              <button
                type="button"
                className="btn btn-secondary flex-1"
                onClick={() => dispatch({ type: 'clue' })}
              >
                Another clue (fewer points)
              </button>
            )}
            <button
              type="button"
              className="btn btn-secondary flex-1"
              onClick={() => dispatch({ type: 'reveal' })}
            >
              Show answer
            </button>
          </div>
        </>
      )}

      {s.phase !== 'asking' && (
        <div className="flex flex-col gap-3">
          {s.resolved === 'correct' && (
            <Banner tone="good">
              ✔ Correct! +{s.pointsAwarded} {s.pointsAwarded === 1 ? 'point' : 'points'}
              <div className="text-base font-normal" lang={lang}>
                {item.reveal}
              </div>
            </Banner>
          )}
          {s.resolved === 'wrong' && (
            <Banner tone="bad">
              ✖ Not quite{s.lastGuess ? ` (you said “${s.lastGuess}”)` : ''}
              <div className="text-base font-normal">
                Answer: <span lang={lang}>{item.reveal}</span>
              </div>
            </Banner>
          )}
          {s.resolved === 'pending' && (
            <Banner tone="info">
              The answer is
              <div className="text-2xl font-bold" lang={lang}>
                {item.reveal}
              </div>
              Did {players.length > 1 ? who.nickname : 'you'} get it?
            </Banner>
          )}

          {s.resolved === 'pending' ? (
            <div className="flex flex-col gap-2 min-[480px]:flex-row">
              <button
                type="button"
                className="btn btn-primary flex-1"
                onClick={() => dispatch({ type: 'judge', correct: true })}
              >
                ✔ Yes, got it
              </button>
              <button
                type="button"
                className="btn btn-secondary flex-1"
                onClick={() => dispatch({ type: 'judge', correct: false })}
              >
                ✖ Not this time
              </button>
            </div>
          ) : (
            <>
              {s.resolved === 'wrong' && !s.overridden && (
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => dispatch({ type: 'judge', correct: true })}
                >
                  My answer was right (spelling) – count it
                </button>
              )}
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => dispatch({ type: 'next' })}
              >
                {s.index + 1 >= s.items.length ? 'See results' : 'Next question'}
              </button>
            </>
          )}
        </div>
      )}

      {error && (
        <p role="alert" className="text-center text-red-700">
          {error}
        </p>
      )}
    </div>
  );
}
