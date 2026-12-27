import {
  parsePack,
  gameResponseSchema,
  gamesListResponseSchema,
  healthResponseSchema,
  type GameMeta,
  type PackSummary,
  type QuizPack,
  type GamesQuery,
  type HealthResponse,
} from '@gamemela/shared';

const BASE = import.meta.env.VITE_API_BASE_URL ?? '';

export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly code: string = 'ERROR',
  ) {
    super(message);
  }
}

export async function request(
  path: string,
  init: { method?: string; body?: unknown; signal?: AbortSignal } = {},
): Promise<unknown> {
  let res: Response;
  try {
    res = await fetch(`${BASE}${path}`, {
      method: init.method ?? 'GET',
      signal: init.signal,
      headers: init.body === undefined ? undefined : { 'content-type': 'application/json' },
      body: init.body === undefined ? undefined : JSON.stringify(init.body),
    });
  } catch (e) {
    if (e instanceof DOMException && e.name === 'AbortError') throw e;
    throw new ApiError('Cannot reach the server. Check your connection.', 0, 'NETWORK');
  }
  if (!res.ok) {
    let message = `Request failed (${res.status})`;
    let code = 'ERROR';
    try {
      const body = (await res.json()) as { error?: { code?: string; message?: string } };
      message = body.error?.message ?? message;
      code = body.error?.code ?? code;
    } catch {
      /* non-JSON error body */
    }
    throw new ApiError(message, res.status, code);
  }
  return res.status === 204 ? undefined : res.json();
}

const getJson = (path: string, signal?: AbortSignal) => request(path, { signal });

export async function fetchHealth(signal?: AbortSignal): Promise<HealthResponse> {
  return healthResponseSchema.parse(await getJson('/api/health', signal));
}

export async function fetchGames(
  query: GamesQuery = {},
  signal?: AbortSignal,
): Promise<GameMeta[]> {
  const params = new URLSearchParams();
  for (const [k, v] of Object.entries(query))
    if (v !== undefined && v !== '') params.set(k, String(v));
  const qs = params.toString();
  return gamesListResponseSchema.parse(await getJson(`/api/games${qs ? `?${qs}` : ''}`, signal))
    .games;
}

export async function fetchGame(slug: string, signal?: AbortSignal): Promise<GameMeta> {
  return gameResponseSchema.parse(await getJson(`/api/games/${encodeURIComponent(slug)}`, signal))
    .game;
}

export async function fetchPackSummaries(
  query: { game?: string; language?: string },
  signal?: AbortSignal,
): Promise<PackSummary[]> {
  const params = new URLSearchParams();
  for (const [k, v] of Object.entries(query)) if (v) params.set(k, v);
  const body = (await getJson(`/api/packs?${params}`, signal)) as { packs: PackSummary[] };
  return body.packs;
}

export async function fetchPack(id: string, signal?: AbortSignal): Promise<QuizPack> {
  const body = (await getJson(`/api/packs/${encodeURIComponent(id)}`, signal)) as { pack: unknown };
  return parsePack(body.pack); // never trust the wire: re-validate before it reaches the game engine
}
