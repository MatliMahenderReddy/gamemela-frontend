import { useSyncExternalStore } from 'react';
import {
  applyResult,
  emptyProgress,
  parseProgress,
  type Progress,
  type Reward,
  type SessionResult,
} from '@gamemela/shared';

const KEY = 'gamemela.progress.v1';

function load(): Progress {
  try {
    const raw = localStorage.getItem(KEY);
    return raw ? parseProgress(JSON.parse(raw)) : emptyProgress();
  } catch {
    return emptyProgress();
  }
}

let state: Progress = load();
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

function save() {
  try {
    localStorage.setItem(KEY, JSON.stringify(state));
  } catch {
    // Private mode or full storage: progress still works for this visit.
  }
}

export const getProgress = (): Progress => state;

export function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/**
 * Rewards one finished game. Safe to call twice with the same sessionId (React StrictMode, a
 * re-render, a reconnect): the second call returns the same result with `duplicate: true`.
 */
export function recordSession(result: Omit<SessionResult, 'now'>): Reward {
  // Another tab may have earned rewards since we loaded.
  state = load();
  const { progress, reward } = applyResult(state, { ...result, now: Date.now() });
  if (progress !== state) {
    state = progress;
    save();
    emit();
  }
  return reward;
}

export function useProgress(): Progress {
  return useSyncExternalStore(subscribe, getProgress, getProgress);
}

if (typeof window !== 'undefined') {
  window.addEventListener('storage', (e) => {
    if (e.key === KEY) {
      state = load();
      emit();
    }
  });
}

/** Test helper: forget everything. */
export function resetProgress(): void {
  state = emptyProgress();
  save();
  emit();
}

/** crypto.randomUUID needs a secure context; phones on a LAN address are not one. */
export function newSessionId(): string {
  const c = globalThis.crypto;
  if (c && typeof c.randomUUID === 'function') return c.randomUUID();
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}-${Math.random().toString(36).slice(2)}`;
}
