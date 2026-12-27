import {
  credentialsResponseSchema,
  roomInfoSchema,
  type CredentialsResponse,
  type RoomInfo,
} from '@gamemela/shared';
import { request } from './api';

export async function createRoom(gameSlug: string, nickname: string): Promise<CredentialsResponse> {
  return credentialsResponseSchema.parse(
    await request('/api/rooms', { method: 'POST', body: { gameSlug, nickname } }),
  );
}

export async function joinRoom(code: string, nickname: string): Promise<CredentialsResponse> {
  return credentialsResponseSchema.parse(
    await request('/api/rooms/join', { method: 'POST', body: { code, nickname } }),
  );
}

export async function getRoomInfo(code: string, signal?: AbortSignal): Promise<RoomInfo> {
  return roomInfoSchema.parse(await request(`/api/rooms/${encodeURIComponent(code)}`, { signal }));
}

export async function leaveRoomRest(code: string, playerId: string, token: string): Promise<void> {
  await request(`/api/rooms/${encodeURIComponent(code)}/leave`, {
    method: 'POST',
    body: { playerId, token },
  });
}
