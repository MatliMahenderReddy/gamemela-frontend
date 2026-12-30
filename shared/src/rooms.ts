import { z } from 'zod';

export const ROOM_CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // no 0/O/1/I
export const ROOM_CODE_LENGTH = 5;
export const ROOM_STATUSES = ['waiting', 'starting', 'playing', 'finished', 'expired'] as const;
export type RoomStatus = (typeof ROOM_STATUSES)[number];

/** Strip control characters and angle brackets, collapse whitespace, 1–20 chars. */
export const nicknameSchema = z
  .string()
  .transform((s) =>
    s
      // eslint-disable-next-line no-control-regex
      .replace(/[\u0000-\u001f\u007f<>]/g, '')
      .replace(/\s+/g, ' ')
      .trim(),
  )
  .pipe(z.string().min(1, 'Enter a nickname').max(20, 'Use at most 20 characters'));

export const roomCodeSchema = z
  .string()
  .transform((s) => s.replace(/\s+/g, '').toUpperCase())
  .pipe(
    z
      .string()
      .regex(
        new RegExp(`^[${ROOM_CODE_ALPHABET}]{${ROOM_CODE_LENGTH}}$`),
        `Room codes have ${ROOM_CODE_LENGTH} letters and numbers`,
      ),
  );

export const tokenSchema = z.string().min(16).max(128);

export const publicPlayerSchema = z.object({
  id: z.string(),
  nickname: z.string(),
  connected: z.boolean(),
  ready: z.boolean(),
  isHost: z.boolean(),
});
export type PublicPlayer = z.infer<typeof publicPlayerSchema>;

export const publicRoomSchema = z.object({
  code: z.string(),
  gameSlug: z.string(),
  status: z.enum(ROOM_STATUSES),
  hostId: z.string(),
  minPlayers: z.number().int(),
  maxPlayers: z.number().int(),
  /** Host-chosen game options (rounds, timers). Never contains secrets. */
  settings: z.record(z.string(), z.unknown()),
  players: z.array(publicPlayerSchema),
});
export type PublicRoom = z.infer<typeof publicRoomSchema>;

// ---- REST ----
export const createRoomRequestSchema = z.object({
  gameSlug: z.string().regex(/^[a-z0-9-]+$/),
  nickname: nicknameSchema,
});
export const joinRoomRequestSchema = z.object({ code: roomCodeSchema, nickname: nicknameSchema });
export const leaveRoomRequestSchema = z.object({
  playerId: z.string().min(1).max(64),
  token: tokenSchema,
});

export const credentialsResponseSchema = z.object({
  code: z.string(),
  playerId: z.string(),
  token: z.string(),
  room: publicRoomSchema,
});
export type CredentialsResponse = z.infer<typeof credentialsResponseSchema>;

export const roomInfoSchema = z.object({
  code: z.string(),
  gameSlug: z.string(),
  status: z.enum(ROOM_STATUSES),
  playerCount: z.number().int(),
  maxPlayers: z.number().int(),
  joinable: z.boolean(),
});
export type RoomInfo = z.infer<typeof roomInfoSchema>;

// ---- Socket.IO ----
export const ROOM_EVENTS = {
  join: 'room:join',
  rejoin: 'room:rejoin',
  leave: 'room:leave',
  updated: 'room:updated',
  closed: 'room:closed',
  left: 'room:left',
  ready: 'player:ready',
  settings: 'room:settings',
  action: 'game:action',
  gameState: 'game:state',
  /** Live car positions in a Turbo Racing room. Relayed to the other players, never stored. */
  racePos: 'race:pos',
  start: 'game:start',
  rematch: 'room:rematch',
  close: 'room:close',
  error: 'error:event',
} as const;

export const roomAuthPayloadSchema = z.object({
  code: roomCodeSchema,
  playerId: z.string().min(1).max(64),
  token: tokenSchema,
});
export const settingsPayloadSchema = z.object({ settings: z.record(z.string(), z.unknown()) });
export const actionPayloadSchema = z.object({ action: z.unknown() });
export const readyPayloadSchema = z.object({ ready: z.boolean() });
/** One car's position. Bounds are generous but finite, so junk never reaches other players. */
export const racePosPayloadSchema = z.object({
  x: z.number().finite().min(-12).max(12),
  d: z.number().finite().min(0).max(20_000),
  v: z.number().finite().min(0).max(300),
});
export type RacePos = z.infer<typeof racePosPayloadSchema>;
export const emptyPayloadSchema = z.undefined().or(z.null()).or(z.object({}).strict());

export type Ack<T = object> = ({ ok: true } & T) | { ok: false; code: string; message: string };
