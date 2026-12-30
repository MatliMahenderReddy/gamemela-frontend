import type { z } from 'zod';

export type PlayerId = string;
export interface Player {
  id: PlayerId;
  nickname: string;
}

export interface GameContext {
  /** Injected clock (ms). Never call Date.now() inside rules. */
  now: number;
}

export interface GameSetup<Settings> {
  players: Player[];
  settings: Settings;
  seed: number;
  now: number;
}

export interface GameResults {
  scores: Record<PlayerId, number>;
  winnerIds: PlayerId[];
}

export class GameError extends Error {
  constructor(
    readonly code: string,
    message: string,
  ) {
    super(message);
    this.name = 'GameError';
  }
}

/**
 * Contract every game implements. Rules are pure and deterministic so the same code
 * runs in the browser (one device) and, from Phase 5, on the server (online).
 * `by` is the acting player, or null on a shared device.
 * getPublicView (secret-stripping for online play) is added in Phase 5.
 */
export interface GameModule<State, Action, Settings> {
  slug: string;
  minPlayers: number;
  maxPlayers: number;
  /** False for party games with no winner (results screen says "thanks for playing"). */
  competitive: boolean;
  settingsSchema: z.ZodType<Settings, unknown>;
  defaultSettings: Settings;
  init(setup: GameSetup<Settings>): State;
  reduce(state: State, action: Action, by: PlayerId | null, ctx: GameContext): State;
  getActivePlayerId(state: State): PlayerId | null;
  isFinished(state: State): boolean;
  getResults(state: State): GameResults;
}

export function validatePlayers(players: Player[], min: number, max: number): void {
  if (players.length < min || players.length > max) {
    throw new GameError('PLAYER_COUNT', `This game needs ${min}–${max} players.`);
  }
}

export function rankResults(scores: Record<PlayerId, number>, competitive = true): GameResults {
  const values = Object.values(scores);
  const top = values.length ? Math.max(...values) : 0;
  const winnerIds =
    competitive && top > 0 ? Object.keys(scores).filter((id) => scores[id] === top) : [];
  return { scores, winnerIds };
}

/** Lowercase, strip accents/punctuation/articles so "The Lion King!" matches "lion king". */
export function normalizeAnswer(s: string): string {
  return s
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/&/g, ' and ')
    .replace(/[\u200b-\u200d\u2060\ufeff]/g, '')
    .replace(/[^\p{L}\p{N}\p{M}\s]/gu, ' ')
    .replace(/\b(the|a|an)\b/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Server-authoritative games. The server owns the state; each client only ever receives
 * `getPublicView(state, viewer)`, which must never contain another player's secret
 * (hidden votes, answers, charades titles) before the reveal phase.
 */
export interface OnlineGameModule<State, Action, View, Settings> extends GameModule<
  State,
  Action,
  Settings
> {
  actionSchema: z.ZodType<Action, unknown>;
  getPublicView(state: State, viewer: PlayerId): View;
  /** Absolute ms timestamp when `onTimeout` should run, or null. */
  getDeadline(state: State): number | null;
  /** Time-driven transition. Must be a no-op if the deadline has not passed. */
  onTimeout(state: State, ctx: GameContext): State;
}

/** What the server sends a player after every state change. */
export interface GameStatePayload<View = unknown> {
  /** Unique per started game; changes on rematch. */
  gameId?: string;
  version: number;
  view: View;
  deadlineAt: number | null;
  serverNow: number;
  finished: boolean;
  results: GameResults | null;
}

export function requirePlayer(players: Player[], by: PlayerId | null): PlayerId {
  if (by === null) throw new GameError('NO_PLAYER', 'This game needs a signed-in player.');
  if (!players.some((p) => p.id === by))
    throw new GameError('NOT_IN_GAME', 'You are not in this game.');
  return by;
}
