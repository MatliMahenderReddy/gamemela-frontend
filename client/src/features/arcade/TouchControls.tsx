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

const PADS = {
  dpad: [
    ['left', '◀'],
    ['up', '▲'],
    ['down', '▼'],
    ['right', '▶'],
  ],
  racer: [
    ['left', '◀'],
    ['right', '▶'],
    ['brake', '🛑'],
    ['nitro', '🔥'],
  ],
} as const;

/**
 * On-screen buttons for phones and tablets. They sit below the game area, never over it, and only
 * show on touch screens or small windows (keyboards use the arrow keys instead).
 */
export function TouchControls({
  kind,
  getHandle,
}: {
  kind: 'runner' | 'racer' | 'dpad';
  getHandle: () => GameHandle | null;
}) {
  return (
    <div
      className="hidden justify-center gap-3 pointer-coarse:flex max-sm:flex"
      data-testid="touch-controls"
    >
      {kind === 'runner' ? (
        <>
          <button
            type="button"
            aria-label="Left"
            className={touchBtn}
            onPointerDown={() => getHandle()?.control?.('left')}
          >
            ◀
          </button>
          <button
            type="button"
            aria-label="Jump"
            className={touchBtn}
            onPointerDown={() => getHandle()?.control?.('jump')}
          >
            ⏫
          </button>
          <button
            type="button"
            aria-label="Right"
            className={touchBtn}
            onPointerDown={() => getHandle()?.control?.('right')}
          >
            ▶
          </button>
        </>
      ) : (
        PADS[kind].map(([a, label]) => (
          <button key={a} type="button" aria-label={a} className={touchBtn} {...hold(getHandle, a)}>
            {label}
          </button>
        ))
      )}
    </div>
  );
}
