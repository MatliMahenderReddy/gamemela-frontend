import { useCallback, useEffect, useState } from 'react';

type State<T> =
  { status: 'loading' } | { status: 'error'; error: Error } | { status: 'success'; data: T };

/** Runs `load` on mount and whenever `key` changes; `reload` retries. */
export function useFetch<T>(load: (signal: AbortSignal) => Promise<T>, key: string) {
  const [state, setState] = useState<State<T>>({ status: 'loading' });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    setState({ status: 'loading' });
    load(controller.signal)
      .then((data) => setState({ status: 'success', data }))
      .catch((err: unknown) => {
        if (controller.signal.aborted) return;
        setState({ status: 'error', error: err instanceof Error ? err : new Error('Failed') });
      });
    return () => controller.abort();
    // `load` is intentionally keyed by `key`
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, attempt]);

  const reload = useCallback(() => setAttempt((n) => n + 1), []);
  return { state, reload };
}
