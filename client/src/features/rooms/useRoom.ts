import { useCallback, useEffect, useRef, useState } from 'react';
import { io, type Socket } from 'socket.io-client';
import {
  ROOM_EVENTS as E,
  type Ack,
  type GameStatePayload,
  type PublicRoom,
  type RacePos,
} from '@gamemela/shared';
import type { StoredRoom } from './session';

export type Connection = 'connecting' | 'connected' | 'reconnecting';

const BASE = import.meta.env.VITE_API_BASE_URL || undefined;

function emitWithAck(
  socket: Socket,
  event: string,
  payload?: unknown,
): Promise<Ack<{ room?: PublicRoom }>> {
  return new Promise((resolve) => {
    const timer = setTimeout(
      () => resolve({ ok: false, code: 'TIMEOUT', message: 'No response from the server.' }),
      6000,
    );
    socket.emit(event, payload, (a: Ack<{ room?: PublicRoom }>) => {
      clearTimeout(timer);
      resolve(a);
    });
  });
}

/** Live connection to one room. Rejoins automatically after every reconnect. */
export function useRoom(creds: StoredRoom) {
  const [room, setRoom] = useState<PublicRoom | null>(null);
  const [conn, setConn] = useState<Connection>('connecting');
  const [ended, setEnded] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [game, setGame] = useState<GameStatePayload | null>(null);
  /** serverNow - clientNow at the moment the last state arrived; keeps countdowns honest. */
  const [clockOffset, setClockOffset] = useState(0);
  const socketRef = useRef<Socket | null>(null);
  const posListeners = useRef(new Set<(p: RacePos & { id: string }) => void>());

  useEffect(() => {
    const socket = io(BASE, { reconnection: true, reconnectionDelayMax: 5000 });
    socketRef.current = socket;

    const join = async () => {
      const ack = await emitWithAck(socket, E.rejoin, {
        code: creds.code,
        playerId: creds.playerId,
        token: creds.token,
      });
      if (ack.ok) {
        if (ack.room) setRoom(ack.room);
        setConn('connected');
      } else {
        setEnded(
          ack.code === 'UNAUTHORIZED' || ack.code === 'ROOM_NOT_FOUND'
            ? 'This room is no longer available.'
            : ack.message,
        );
        socket.disconnect();
      }
    };

    socket.on('connect', () => void join());
    socket.on('disconnect', (reason) => {
      if (reason !== 'io client disconnect') setConn('reconnecting');
    });
    socket.io.on('reconnect_attempt', () => setConn('reconnecting'));
    socket.on(E.updated, (r: PublicRoom) => {
      setRoom(r);
      if (r.status === 'waiting') setGame(null); // rematch: the old game is gone
    });
    socket.on(E.gameState, (p: GameStatePayload) => {
      setClockOffset(p.serverNow - Date.now());
      setGame((prev) => (prev && p.version <= prev.version ? prev : p));
    });
    socket.on(E.racePos, (p: RacePos & { id: string }) =>
      posListeners.current.forEach((l) => l(p)),
    );
    socket.on(E.closed, (d: { reason?: string }) => {
      setEnded(d.reason ?? 'The room was closed.');
      socket.disconnect();
    });
    socket.on(E.left, () => {
      setEnded('You left the room.');
      socket.disconnect();
    });
    socket.on(E.error, (d: { code?: string; message?: string }) => {
      if (d.code === 'REPLACED') {
        setEnded('This room was opened in another tab.');
        socket.disconnect();
      }
    });

    return () => {
      socket.removeAllListeners();
      socket.io.removeAllListeners();
      socket.disconnect();
      socketRef.current = null;
    };
  }, [creds.code, creds.playerId, creds.token]);

  const send = useCallback(async (event: string, payload?: unknown) => {
    const s = socketRef.current;
    if (!s || !s.connected) {
      setActionError('You are offline. Reconnecting…');
      return false;
    }
    const ack = await emitWithAck(s, event, payload);
    setActionError(ack.ok ? null : ack.message);
    return ack.ok;
  }, []);

  /** Live car positions from the other racers. Returns an unsubscribe function. */
  const onRacePos = useCallback((cb: (p: RacePos & { id: string }) => void) => {
    posListeners.current.add(cb);
    return () => {
      posListeners.current.delete(cb);
    };
  }, []);
  /** Fire-and-forget: a late position is worthless, so it is never queued or retried. */
  const sendRacePos = useCallback((p: RacePos) => {
    const s = socketRef.current;
    if (s?.connected) s.volatile.emit(E.racePos, p);
  }, []);

  return {
    room,
    game,
    clockOffset,
    conn,
    ended,
    actionError,
    setReady: (ready: boolean) => send(E.ready, { ready }),
    setSettings: (settings: Record<string, unknown>) => send(E.settings, { settings }),
    sendAction: (action: unknown) => send(E.action, { action }),
    onRacePos,
    sendRacePos,
    start: () => send(E.start),
    rematch: () => send(E.rematch),
    closeRoom: () => send(E.close),
    leave: () => send(E.leave),
  };
}
