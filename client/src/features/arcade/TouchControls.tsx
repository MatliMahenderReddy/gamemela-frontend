import type { ControlAction, GameHandle } from './types';

const hold = (handle: () => GameHandle | null, a: ControlAction) => {
  const set = (down: boolean) => () => handle()?.control?.(a, down);
  return {
    onPointerDown: set(true),
    onPointerUp: set(false),
    onPointerLeave: set(false),
    onPointerCancel: set(false),
  };
};

const touchBtn =
  'grid size-16 touch-manipulation select-none place-items-center rounded-full border-2 border-white/60 bg-navy-900/70 text-2xl text-white active:bg-navy-700';

/** Left-thumb group, right-thumb group. */
const GROUPS = {
  dpad: [
    [
      ['left', '◀'],
      ['right', '▶'],
    ],
    [
      ['up', '▲'],
      ['down', '▼'],
    ],
  ],
  racer: [
    [
      ['left', '◀'],
      ['right', '▶'],
    ],
    [
      ['brake', '🛑'],
      ['nitro', '🔥'],
    ],
  ],
} as const;

/**
 * On-screen buttons for phones and tablets. They sit below the game area, never over it, and only
 * show on touch screens or small windows (keyboards use the arrow keys instead).
 */
export function TouchControls({
  kind,
  getHandle,
  overlay = false,
}: {
  kind: 'runner' | 'racer' | 'dpad';
  getHandle: () => GameHandle | null;
  /** Full-screen play: thumb-sized buttons float over the bottom corners of the game. */
  overlay?: boolean;
}) {
  const btn = overlay
    ? `${touchBtn} pointer-events-auto !bg-navy-950/55 backdrop-blur-sm`
    : touchBtn;
  const group = overlay ? 'pointer-events-auto flex gap-3' : 'contents';
  return (
    <div
      className={
        overlay
          ? 'pointer-events-none absolute inset-x-0 bottom-3 z-10 hidden items-end justify-between px-3 pointer-coarse:flex max-sm:flex'
          : 'hidden justify-center gap-3 pointer-coarse:flex max-sm:flex'
      }
      data-testid="touch-controls"
    >
      {kind === 'runner' ? (
        <>
          <div className={group}>
            <button
              type="button"
              aria-label="Left"
              className={btn}
              onPointerDown={() => getHandle()?.control?.('left')}
            >
              ◀
            </button>
          </div>
          <div className={group}>
            <button
              type="button"
              aria-label="Jump"
              className={btn}
              onPointerDown={() => getHandle()?.control?.('jump')}
            >
              ⏫
            </button>
          </div>
          <div className={group}>
            <button
              type="button"
              aria-label="Right"
              className={btn}
              onPointerDown={() => getHandle()?.control?.('right')}
            >
              ▶
            </button>
          </div>
        </>
      ) : (
        GROUPS[kind].map((g, i) => (
          <div key={i} className={group}>
            {g.map(([a, label]) => (
              <button key={a} type="button" aria-label={a} className={btn} {...hold(getHandle, a)}>
                {label}
              </button>
            ))}
          </div>
        ))
      )}
    </div>
  );
}
