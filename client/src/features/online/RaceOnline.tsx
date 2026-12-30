import { useEffect, useRef, useState } from 'react';
import { RACE_GOAL, type RacePos, type RaceView } from '@gamemela/shared';
import { Avatar } from '../../components/art';
import { ARCADE_REGISTRY } from '../arcade/registry';
import { TouchControls } from '../arcade/TouchControls';
import type { GameHandle } from '../arcade/types';
import { Heading, nameOf, type OnlineScreenProps } from './shared';

export interface RaceLink {
  /** Live positions of the other racers. Returns an unsubscribe function. */
  onPos: (cb: (p: RacePos & { id: string }) => void) => () => void;
  sendPos: (p: RacePos) => void;
}

/** Re-sync the server's idea of our distance this often (the server clamps it to a possible value). */
const PROGRESS_EVERY_MS = 1000;
/** Joining this long after the start (a reload) cannot catch up with the shared traffic. */
const LATE_MS = 2500;

export function RaceOnline({
  view,
  send,
  meId,
  clockOffset,
  race,
}: OnlineScreenProps<RaceView> & { race: RaceLink }) {
  const host = useRef<HTMLDivElement>(null);
  const handle = useRef<GameHandle | null>(null);
  const offset = useRef(clockOffset);
  offset.current = clockOffset;
  const sendRef = useRef(send);
  sendRef.current = send;
  const raceRef = useRef(race);
  raceRef.current = race;
  const playersRef = useRef(view.players);
  playersRef.current = view.players;

  const serverNow = () => Date.now() + offset.current;
  const [left, setLeft] = useState(() => Math.ceil((view.startsAt - serverNow()) / 1000));
  const [score, setScore] = useState(0);
  const [info, setInfo] = useState('');
  const [mine, setMine] = useState<'racing' | 'done'>('racing');
  const [error, setError] = useState<string | null>(null);
  const [late] = useState(() => serverNow() > view.startsAt + LATE_MS);
  const finished = view.phase === 'finished';

  // Countdown number, ticking until the start.
  useEffect(() => {
    const id = setInterval(() => setLeft(Math.ceil((view.startsAt - serverNow()) / 1000)), 100);
    return () => clearInterval(id);
  }, [view.startsAt]);

  // On a phone the room-code card sits above the track: bring the track and its buttons into view.
  useEffect(() => {
    if (!late)
      host.current?.parentElement?.scrollIntoView?.({ block: 'start', behavior: 'smooth' });
  }, [late, view.startsAt]);

  // The race itself: mounted once per race, started exactly at the shared start time.
  useEffect(() => {
    const el = host.current;
    if (!el || late) return;
    let cancelled = false;
    let startTimer: ReturnType<typeof setTimeout> | undefined;
    let unsub: (() => void) | undefined;
    let last = { x: 0, d: 0, v: 0 };
    let lastProgress = 0;
    ARCADE_REGISTRY['turbo-racing']!.load()
      .then((mount) => {
        if (cancelled) return;
        const h = mount(
          el,
          {
            onScore: setScore,
            onInfo: setInfo,
            onState: (s) => {
              last = s;
              raceRef.current.sendPos(s);
              const t = Date.now();
              if (t - lastProgress >= PROGRESS_EVERY_MS) {
                lastProgress = t;
                void sendRef.current({ type: 'progress', d: s.d });
              }
            },
            onEnd: (r) => {
              setMine('done');
              // A win means the goal was reached; otherwise report how far the car got.
              void sendRef.current({ type: 'finish', d: r.won ? RACE_GOAL : last.d });
            },
          },
          { seed: view.seed },
        );
        handle.current = h;
        h.pause(); // wait for the shared start
        const wait = view.startsAt - serverNow();
        startTimer = setTimeout(() => !cancelled && h.resume(), Math.max(0, wait));
        unsub = raceRef.current.onPos((p) => {
          if (p.id === meId) return;
          const name = playersRef.current.find((x) => x.id === p.id)?.nickname ?? 'Racer';
          h.setPeer?.({ id: p.id, name, x: p.x, d: p.d, v: p.v });
        });
      })
      .catch((e: unknown) => setError(e instanceof Error ? e.message : String(e)));
    return () => {
      cancelled = true;
      clearTimeout(startTimer);
      unsub?.();
      handle.current?.destroy();
      handle.current = null;
    };
  }, [view.seed, view.startsAt, late, meId]);

  // The race is over for everyone: free the 3D scene.
  useEffect(() => {
    if (finished) {
      handle.current?.pause();
    }
  }, [finished]);

  const standings = [...view.players].sort(
    (a, b) => (view.progress[b.id]?.d ?? 0) - (view.progress[a.id]?.d ?? 0),
  );
  const racing = !finished && !late && mine === 'racing';

  return (
    <div className="flex flex-col gap-4">
      <Heading>Turbo Racing</Heading>

      {late && !finished && (
        <p role="status" className="rounded-2xl bg-white p-4 text-center shadow-sm">
          The race already started, so it cannot be rejoined part-way. Your car stopped where it
          was; the standings below keep updating.
        </p>
      )}

      {!late && (
        <>
          <div className="flex items-center gap-2">
            <p
              aria-label="Score"
              className="rounded-full bg-white px-3.5 py-1.5 font-display text-lg font-bold shadow-sm"
            >
              ⭐ {score.toLocaleString()}
            </p>
            <p
              aria-live="off"
              className="line-clamp-2 min-w-0 flex-1 text-xs font-bold leading-tight text-slate-700 sm:text-sm"
            >
              {info}
            </p>
          </div>
          <div
            role="region"
            aria-label="Turbo Racing game area"
            className="stage relative scroll-mt-20 h-[min(60dvh,600px)] min-h-[320px] overflow-hidden rounded-3xl shadow-md"
          >
            <div ref={host} className="absolute inset-0 touch-none" data-testid="race-host" />
            {left > 0 && !finished && (
              <div
                role="status"
                className="absolute inset-0 z-10 grid place-items-center bg-navy-950/60"
              >
                <p
                  className="font-display text-8xl font-bold text-sun"
                  data-testid="race-countdown"
                >
                  {left}
                </p>
              </div>
            )}
            {mine === 'done' && !finished && (
              <div className="absolute inset-0 z-10 grid place-items-center bg-navy-950/75 p-6 text-center">
                <div>
                  <h3 className="text-2xl">Your race is over</h3>
                  <p className="mt-1 text-white/80">Waiting for the others to finish…</p>
                </div>
              </div>
            )}
            {error && (
              <div
                role="alert"
                className="absolute inset-0 z-10 grid place-items-center bg-navy-950/90 p-6 text-center"
              >
                <p>Could not load the race: {error}</p>
              </div>
            )}
          </div>
          {racing && left <= 0 && <TouchControls kind="racer" getHandle={() => handle.current} />}
        </>
      )}

      <section aria-label="Standings">
        <ol className="divide-y divide-ink/10 overflow-hidden rounded-3xl bg-white shadow-sm">
          {standings.map((p, i) => {
            const pr = view.progress[p.id];
            return (
              <li key={p.id} className="flex items-center gap-3 p-3">
                <span className="w-6 text-center font-display font-bold text-slate-600">
                  {i + 1}
                </span>
                <Avatar name={p.nickname} className="size-8 text-sm" />
                <span className="flex-1 font-bold">{nameOf(view.players, p.id, meId)}</span>
                <span className="text-sm text-slate-600">
                  {pr?.finishedAt ? '🏁 finished' : pr?.done ? 'out' : ''}
                </span>
                <span className="font-display font-bold tabular-nums">
                  {Math.min(RACE_GOAL, Math.floor(pr?.d ?? 0))} m
                </span>
              </li>
            );
          })}
        </ol>
      </section>
    </div>
  );
}
