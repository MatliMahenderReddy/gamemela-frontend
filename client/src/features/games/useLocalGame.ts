import { useCallback, useRef, useState } from 'react';
import { GameError, type AnyGameModule, type Player } from '@gamemela/shared';

export interface LocalGameConfig {
  players: Player[];
  settings: unknown;
}

/** Runs a shared GameModule on this device (solo / pass-and-play). */
export function useLocalGame(module: AnyGameModule, config: LocalGameConfig) {
  const [state, setState] = useState(() =>
    module.init({
      players: config.players,
      settings: config.settings,
      seed: (Math.random() * 2 ** 32) >>> 0,
      now: Date.now(),
    }),
  );
  const ref = useRef(state);
  const [error, setError] = useState<string | null>(null);

  const dispatch = useCallback(
    (action: unknown) => {
      try {
        const next = module.reduce(ref.current, action, null, { now: Date.now() });
        ref.current = next;
        setState(next);
        setError(null);
      } catch (e) {
        if (e instanceof GameError) setError(e.message);
        else throw e;
      }
    },
    [module],
  );

  return { state, dispatch, error, clearError: () => setError(null) };
}
