import { useCallback, useEffect, useRef, useState, type RefObject } from 'react';

/** Games open full screen on every device (phones, tablets, laptops). Unit tests (no matchMedia) get the plain page. */
const prefersImmersive = () =>
  typeof window !== 'undefined' && typeof window.matchMedia === 'function';
const isTouch = () => window.matchMedia('(pointer: coarse), (max-width: 639px)').matches;

const canFullscreen = (el: HTMLElement | null) =>
  !!el && typeof el.requestFullscreen === 'function' && document.fullscreenEnabled !== false;

/**
 * "Play like a game, not a website": while immersive, the game covers the whole screen (no site header,
 * footer or bottom bar) and the page behind it cannot scroll. Where the browser supports it we also ask
 * for real fullscreen (hides the address bar). iPhone Safari has no fullscreen API for pages, so there the
 * CSS full-screen cover is what players get.
 */
export function useImmersive(wrap: RefObject<HTMLElement | null>, enabled = true) {
  const [immersive, setImmersive] = useState(prefersImmersive);
  const viaButton = useRef(false);
  const [native, setNative] = useState(false);
  const active = immersive && enabled;
  const nativeOk = typeof document !== 'undefined' && document.fullscreenEnabled === true;

  const requestNative = useCallback(() => {
    const el = wrap.current;
    if (canFullscreen(el) && !document.fullscreenElement) {
      el!.requestFullscreen({ navigationUI: 'hide' }).catch(() => {
        /* denied or unsupported: the CSS cover still works */
      });
    }
  }, [wrap]);

  const enter = useCallback(() => {
    viaButton.current = true;
    setImmersive(true);
    requestNative();
  }, [requestNative]);

  const exit = useCallback(() => {
    viaButton.current = false;
    setImmersive(false);
    if (document.fullscreenElement) void document.exitFullscreen().catch(() => undefined);
  }, []);

  // The first tap on a touch screen is the user gesture browsers need to allow real fullscreen.
  const onFirstTouch = useCallback(() => {
    if (active && prefersImmersive() && isTouch()) requestNative();
  }, [active, requestNative]);

  /** The ⛶ button while already full screen: browser fullscreen on or off (hides the address bar). */
  const toggleNative = useCallback(() => {
    if (document.fullscreenElement) void document.exitFullscreen().catch(() => undefined);
    else requestNative();
  }, [requestNative]);

  // Page behind the game must not scroll or show through.
  useEffect(() => {
    if (!active) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prev;
    };
  }, [active]);

  // Leaving native fullscreen with Esc / the system back gesture also leaves the desktop cover.
  useEffect(() => {
    const onChange = () => {
      setNative(!!document.fullscreenElement);
      if (!document.fullscreenElement && viaButton.current) {
        viaButton.current = false;
        setImmersive(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && viaButton.current) exit();
    };
    document.addEventListener('fullscreenchange', onChange);
    window.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('fullscreenchange', onChange);
      window.removeEventListener('keydown', onKey);
      if (document.fullscreenElement) void document.exitFullscreen().catch(() => undefined);
    };
  }, [exit]);

  return { immersive: active, enter, exit, onFirstTouch, native, nativeOk, toggleNative };
}

/** Cover-the-screen classes. `dvh` follows the visible area as phone browser bars hide and show. */
export const IMMERSIVE_WRAP =
  '[&>*]:mx-auto [&>*]:w-full [&>*]:max-w-[1500px] fixed inset-0 z-[70] flex h-dvh flex-col gap-2 bg-navy-950 px-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] pt-[max(0.5rem,env(safe-area-inset-top))] text-white';

/** ⛶ — from the page it opens full screen; while full screen it turns browser fullscreen on/off. */
export function FullscreenButton({
  immersive,
  native,
  nativeOk,
  onEnter,
  onToggleNative,
}: {
  immersive: boolean;
  native: boolean;
  nativeOk: boolean;
  onEnter: () => void;
  onToggleNative: () => void;
}) {
  if (immersive && !nativeOk) return null; // nothing more to offer (e.g. iPhone Safari)
  const label = immersive
    ? native
      ? 'Exit browser full screen'
      : 'Browser full screen'
    : 'Full screen';
  return (
    <button
      type="button"
      className={`btn ${immersive ? 'btn-light' : 'btn-secondary'}`}
      aria-label={label}
      title={label}
      onClick={immersive ? onToggleNative : onEnter}
    >
      {native ? '⤡' : '⛶'}
    </button>
  );
}
