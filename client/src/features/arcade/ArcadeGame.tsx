import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import type { GameMeta, Reward } from '@gamemela/shared';
import { RewardCard } from '../progress/RewardCard';
import { FullscreenButton, IMMERSIVE_WRAP, useImmersive } from './Immersive';
import { TouchControls } from './TouchControls';
import { getProgress, newSessionId, recordSession } from '../progress/store';
import type { ArcadeEntry } from './registry';
import type { GameHandle, GameResult } from './types';

/**
 * Runs one real-time game: HUD, pause, restart, touch controls and the result screen.
 * Rewards go through the shared reward system, once per finished run.
 */
export function ArcadeGame({ game, entry }: { game: GameMeta; entry: ArcadeEntry }) {
  const wrap = useRef<HTMLDivElement>(null);
  const host = useRef<HTMLDivElement>(null);
  const { immersive, enter, onFirstTouch, native, nativeOk, toggleNative } = useImmersive(wrap);
  const navigate = useNavigate();
  const handle = useRef<GameHandle | null>(null);
  const [run, setRun] = useState(0);
  const [score, setScore] = useState(0);
  const [info, setInfo] = useState('');
  const [paused, setPaused] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [result, setResult] = useState<(GameResult & { reward: Reward; best: number }) | null>(
    null,
  );
  const pausedRef = useRef(paused);
  pausedRef.current = paused;
  const sessionId = useRef(newSessionId());
  const ended = useRef(false);

  const onEnd = useCallback(
    (r: GameResult) => {
      if (ended.current) return;
      ended.current = true;
      const reward = recordSession({
        sessionId: sessionId.current,
        slug: game.slug,
        score: r.score,
        won: r.won,
        finished: true,
      });
      setResult({ ...r, reward, best: getProgress().games[game.slug]?.best ?? r.score });
    },
    [game.slug],
  );
  const endRef = useRef(onEnd);
  endRef.current = onEnd;

  useEffect(() => {
    const el = host.current;
    if (!el) return;
    let cancelled = false;
    setLoadError(null);
    entry
      .load()
      .then((mount) => {
        if (cancelled) return;
        const h = mount(el, {
          onScore: setScore,
          onInfo: setInfo,
          onEnd: (r) => endRef.current(r),
        });
        handle.current = h;
        if (pausedRef.current) h.pause(); // paused while the game was still loading
      })
      .catch((e: unknown) => {
        if (!cancelled) setLoadError(e instanceof Error ? e.message : String(e));
      });
    return () => {
      cancelled = true;
      handle.current?.destroy();
      handle.current = null;
    };
  }, [entry, run]);

  useEffect(() => {
    if (paused) handle.current?.pause();
    else handle.current?.resume();
  }, [paused]);

  const restart = () => {
    sessionId.current = newSessionId();
    ended.current = false;
    setRun((n) => n + 1);
    setScore(0);
    setInfo('');
    setPaused(false);
    setResult(null);
  };

  const getHandle = () => handle.current;
  const showTouch = !result && !paused && entry.controls;

  return (
    <div
      ref={wrap}
      onPointerDownCapture={onFirstTouch}
      className={immersive ? IMMERSIVE_WRAP : 'flex flex-col gap-3'}
    >
      <div className="flex items-center gap-2">
        <p
          aria-label="Score"
          className={`rounded-full px-3.5 py-1.5 font-display text-lg font-bold ${immersive ? 'glass text-white' : 'bg-white shadow-sm'}`}
        >
          ⭐ {score.toLocaleString()}
        </p>
        <p
          aria-live="polite"
          className={`line-clamp-2 min-w-0 flex-1 text-xs font-bold leading-tight sm:text-sm ${immersive ? 'sr-only' : 'text-slate-700'}`}
        >
          {info}
        </p>
        {immersive && <span className="flex-1" />}
        <button
          type="button"
          className={`btn ${immersive ? 'btn-light' : 'btn-secondary'}`}
          aria-label={paused ? 'Resume' : 'Pause'}
          disabled={!!result}
          onClick={() => setPaused((p) => !p)}
        >
          {paused ? '▶' : '⏸'}
        </button>
        <button
          type="button"
          className={`btn ${immersive ? 'btn-light' : 'btn-secondary'}`}
          aria-label="Restart"
          onClick={restart}
        >
          ↻
        </button>
        <FullscreenButton
          immersive={immersive}
          native={native}
          nativeOk={nativeOk}
          onEnter={enter}
          onToggleNative={toggleNative}
        />
        {immersive && (
          <button
            type="button"
            className="btn btn-light"
            aria-label="Quit game"
            title="Quit game"
            onClick={() => navigate(`/games/${game.slug}`)}
          >
            ✕
          </button>
        )}
      </div>

      <div
        role="region"
        aria-label={`${game.title} game area`}
        className={`stage relative overflow-hidden shadow-md ${
          immersive
            ? 'min-h-0 flex-1 rounded-2xl'
            : 'h-[min(62dvh,640px)] min-h-[340px] rounded-3xl'
        }`}
      >
        <div ref={host} className="absolute inset-0 touch-none" data-testid="arcade-host" />
        {immersive && info && (
          <p
            aria-hidden="true"
            className="glass pointer-events-none absolute left-2 top-2 z-10 max-w-[58%] rounded-xl px-2.5 py-1.5 text-xs font-bold leading-snug text-white"
          >
            {info}
          </p>
        )}

        {loadError && (
          <div
            role="alert"
            className="absolute inset-0 z-10 grid place-items-center bg-navy-950/90 p-6 text-center"
          >
            <div>
              <p className="font-display text-xl font-bold">Could not load this game</p>
              <p className="mt-1 text-white/80">{loadError}</p>
              <button type="button" className="btn btn-primary mt-4" onClick={restart}>
                Try again
              </button>
            </div>
          </div>
        )}

        {paused && !result && (
          <div className="absolute inset-0 z-10 grid place-items-center bg-navy-950/80 p-6 text-center">
            <div className="flex flex-col items-center gap-3">
              <h2 className="text-3xl">Paused</h2>
              <button type="button" className="btn btn-primary" onClick={() => setPaused(false)}>
                Resume
              </button>
            </div>
          </div>
        )}

        {result && (
          <div className="absolute inset-0 z-10 overflow-y-auto bg-navy-950/85 p-4 sm:p-6">
            <div className="mx-auto flex min-h-full max-w-md flex-col items-center justify-center gap-4 text-center">
              <p aria-hidden="true" className="text-6xl">
                {result.won ? '🏆' : '💥'}
              </p>
              <h2 id="arcade-result" className="text-3xl sm:text-4xl">
                {result.won ? 'You win!' : 'Game over'}
              </h2>
              <p className="font-display text-xl font-bold">
                Score: {result.score.toLocaleString()}
              </p>
              <div className="w-full text-ink">
                <RewardCard reward={result.reward} best={result.best} />
              </div>
              <div className="grid w-full gap-2 sm:grid-cols-2">
                <button type="button" className="btn btn-primary" onClick={restart}>
                  Play again
                </button>
                <Link to="/games" className="btn btn-light">
                  Choose another game
                </Link>
              </div>
            </div>
          </div>
        )}
        {immersive && !result && (
          <p className="pointer-events-none absolute inset-x-0 bottom-2 z-[5] px-3 text-center text-xs font-bold text-white/75 pointer-coarse:hidden max-sm:hidden">
            {entry.keys}
          </p>
        )}
        {showTouch && immersive && (
          <TouchControls overlay kind={entry.controls!} getHandle={getHandle} />
        )}
      </div>
      {showTouch && !immersive && <TouchControls kind={entry.controls!} getHandle={getHandle} />}
      {!immersive && <p className="text-sm text-slate-700">{entry.keys}</p>}
    </div>
  );
}
