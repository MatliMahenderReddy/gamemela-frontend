import { useEffect, useRef, useState } from 'react';
import { Link, Navigate, useNavigate, useParams } from 'react-router-dom';
import { GAMES, roomCodeSchema, type PublicRoom, type Reward } from '@gamemela/shared';
import { Banner } from '../features/games/components';
import { recordSession } from '../features/progress/store';
import { RewardCard } from '../features/progress/RewardCard';
import { Avatar } from '../components/art';
import { ONLINE_SETTING_FIELDS, OnlineGame } from '../features/online/OnlineGame';
import { useRoom } from '../features/rooms/useRoom';
import { clearRoom, loadRoom, type StoredRoom } from '../features/rooms/session';
import { EmptyState, Loading } from '../components/States';
import { NotFound } from './NotFound';

export function Room() {
  const { code = '' } = useParams();
  const parsed = roomCodeSchema.safeParse(code);
  if (!parsed.success) return <NotFound />;
  const creds = loadRoom(parsed.data);
  if (!creds) return <Navigate to={`/join/${parsed.data}`} replace />;
  return <RoomView creds={creds} />;
}

function useNoIndex() {
  useEffect(() => {
    const meta = document.createElement('meta');
    meta.name = 'robots';
    meta.content = 'noindex, nofollow';
    document.head.appendChild(meta);
    return () => meta.remove();
  }, []);
}

function CopyButton({
  text,
  label,
  doneLabel,
}: {
  text: string;
  label: string;
  doneLabel: string;
}) {
  const [state, setState] = useState<'idle' | 'done' | 'failed'>('idle');
  return (
    <button
      type="button"
      className="btn btn-secondary flex-1 justify-center"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(text);
          setState('done');
        } catch {
          setState('failed');
        }
        setTimeout(() => setState('idle'), 2500);
      }}
    >
      {state === 'done'
        ? `✔ ${doneLabel}`
        : state === 'failed'
          ? 'Copy failed – select it manually'
          : label}
    </button>
  );
}

function PlayerList({ room, meId }: { room: PublicRoom; meId: string }) {
  return (
    <section aria-labelledby="players-h">
      <h2 id="players-h" className="mb-3 text-2xl">
        Players ({room.players.length}/{room.maxPlayers})
      </h2>
      <ul className="divide-y divide-ink/10 overflow-hidden rounded-3xl bg-white shadow-sm">
        {room.players.map((p) => (
          <li key={p.id} className="flex flex-wrap items-center justify-between gap-2 p-3">
            <span className="flex items-center gap-3 font-bold">
              <Avatar name={p.nickname} />
              <span>
                {p.nickname}
                {p.id === meId && <span className="font-normal text-slate-600"> (you)</span>}
              </span>
            </span>
            <span className="flex flex-wrap gap-1 text-sm">
              {p.isHost && (
                <span className="rounded-full bg-indigo-100 px-2 py-0.5 text-indigo-900">Host</span>
              )}
              {!p.connected ? (
                <span className="rounded-full bg-slate-200 px-2 py-0.5">Offline</span>
              ) : p.ready ? (
                <span className="rounded-full bg-green-100 px-2 py-0.5 text-green-900">
                  ✔ Ready
                </span>
              ) : (
                <span className="rounded-full bg-amber-100 px-2 py-0.5 text-amber-900">
                  Not ready
                </span>
              )}
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}

function LobbySettings({
  room,
  isHost,
  onChange,
}: {
  room: PublicRoom;
  isHost: boolean;
  onChange: (settings: Record<string, unknown>) => void;
}) {
  const fields = ONLINE_SETTING_FIELDS[room.gameSlug] ?? [];
  if (fields.length === 0) return null;
  return (
    <section aria-labelledby="settings-h">
      <h2 id="settings-h" className="mb-3 text-2xl">
        Game options
      </h2>
      {isHost ? (
        <div className="grid gap-3 min-[420px]:grid-cols-2">
          {fields.map((f) => (
            <label key={f.key} className="flex flex-col gap-1 text-sm font-medium">
              {f.label}
              <select
                className="field"
                value={String(room.settings[f.key] ?? '')}
                onChange={(e) => onChange({ [f.key]: Number(e.target.value) })}
              >
                {f.options.map(([v, l]) => (
                  <option key={v} value={v}>
                    {l}
                  </option>
                ))}
              </select>
            </label>
          ))}
        </div>
      ) : (
        <p className="text-slate-700">
          {fields.map((f) => `${f.label}: ${String(room.settings[f.key] ?? '–')}`).join(' · ')}
        </p>
      )}
    </section>
  );
}

function RoomView({ creds }: { creds: StoredRoom }) {
  useNoIndex();
  const navigate = useNavigate();
  const r = useRoom(creds);
  const [confirmClose, setConfirmClose] = useState(false);

  useEffect(() => {
    if (r.ended) clearRoom(creds.code);
  }, [r.ended, creds.code]);

  // Reward each finished online game once per player. gameId is unique per started game, so a
  // reconnect or page reload cannot pay twice and a rematch is a new game.
  const [reward, setReward] = useState<Reward | null>(null);
  const rewardedKey = useRef<string | null>(null);
  const gameSlug = r.room?.gameSlug;
  const live = r.game;
  useEffect(() => {
    if (!live?.finished || !live.results || !live.gameId || !gameSlug) {
      if (!live?.finished) setReward(null);
      return;
    }
    const key = `${creds.code}:${live.gameId}`;
    if (rewardedKey.current === key) return;
    rewardedKey.current = key;
    setReward(
      recordSession({
        sessionId: key,
        slug: gameSlug,
        score: live.results.scores[creds.playerId] ?? 0,
        won: live.results.winnerIds.includes(creds.playerId),
        finished: true,
      }),
    );
  }, [live, gameSlug, creds.code, creds.playerId]);

  if (r.ended)
    return (
      <EmptyState title="You are out of this room">
        <p className="mb-4">{r.ended}</p>
        <div className="flex flex-col items-center gap-2 sm:flex-row sm:justify-center">
          <Link to="/create" className="btn btn-primary">
            Create a room
          </Link>
          <Link to="/" className="btn btn-secondary">
            Home
          </Link>
        </div>
      </EmptyState>
    );

  const room = r.room;
  if (!room) return <Loading label="Joining room…" />;

  const game = GAMES.find((g) => g.slug === room.gameSlug);
  const me = room.players.find((p) => p.id === creds.playerId);
  const isHost = room.hostId === creds.playerId;
  const connected = room.players.filter((p) => p.connected);
  const enough = connected.length >= room.minPlayers;
  const allReady = connected.every((p) => p.ready);
  const inviteUrl = `${window.location.origin}/join/${room.code}`;
  const canShare = typeof navigator.share === 'function';

  const leave = async () => {
    await r.leave();
    clearRoom(creds.code);
    navigate('/');
  };

  const startHint = !enough
    ? `Waiting for at least ${room.minPlayers} players.`
    : !allReady
      ? 'Waiting for everyone to be ready.'
      : 'Everyone is ready!';

  return (
    <div
      className={`mx-auto flex flex-col gap-5 ${
        room.gameSlug === 'ludo' && room.status !== 'waiting' ? 'max-w-5xl' : 'max-w-xl'
      }`}
    >
      {r.conn !== 'connected' && (
        <Banner tone="info">
          {r.conn === 'reconnecting'
            ? 'Connection lost. Reconnecting… your place is saved.'
            : 'Connecting…'}
        </Banner>
      )}

      <header className="flex items-center gap-3">
        <span aria-hidden="true" className="text-4xl">
          {game?.emoji}
        </span>
        <div>
          <h1 className="text-2xl font-bold">{game?.title ?? room.gameSlug}</h1>
          <p className="text-sm text-slate-600">
            {room.status === 'waiting'
              ? 'Waiting room'
              : room.status === 'finished'
                ? 'Game over'
                : 'Game in progress'}
          </p>
        </div>
      </header>

      <section
        aria-labelledby="code-h"
        className="stage relative overflow-hidden rounded-3xl p-5 text-center shadow-md"
      >
        <div
          aria-hidden="true"
          className="moon pointer-events-none absolute -right-5 -top-5 size-20 opacity-80"
        />
        <h2 id="code-h" className="text-base font-bold text-white/75">
          Room code
        </h2>
        <p
          aria-label={`Room code ${room.code.split('').join(' ')}`}
          className="select-all py-2 font-display text-6xl font-bold tracking-[0.2em] text-white"
        >
          {room.code}
        </p>
        <div className="flex flex-col gap-2 min-[420px]:flex-row" aria-live="polite">
          <CopyButton text={room.code} label="Copy code" doneLabel="Code copied" />
          {canShare ? (
            <button
              type="button"
              className="btn btn-secondary flex-1 justify-center"
              onClick={() =>
                void navigator
                  .share({
                    title: 'Moon World',
                    text: `Join my ${game?.title ?? 'game'} room!`,
                    url: inviteUrl,
                  })
                  .catch(() => undefined)
              }
            >
              Share invite
            </button>
          ) : (
            <CopyButton text={inviteUrl} label="Copy invite link" doneLabel="Link copied" />
          )}
        </div>
      </section>

      {room.status === 'waiting' && (
        <>
          <PlayerList room={room} meId={creds.playerId} />
          <LobbySettings room={room} isHost={isHost} onChange={(s) => void r.setSettings(s)} />
        </>
      )}

      {room.status === 'waiting' ? (
        <div className="flex flex-col gap-3">
          {isHost ? (
            <>
              <button
                type="button"
                className="btn btn-primary"
                disabled={!enough || !allReady || r.conn !== 'connected'}
                onClick={() => void r.start()}
              >
                Start game
              </button>
              <p className="text-center text-sm text-slate-700">{startHint}</p>
            </>
          ) : (
            <button
              type="button"
              className="btn btn-primary"
              aria-pressed={!!me?.ready}
              onClick={() => void r.setReady(!me?.ready)}
            >
              {me?.ready ? '✔ I am ready (tap to undo)' : 'I am ready'}
            </button>
          )}
        </div>
      ) : (
        <div className="flex flex-col gap-4">
          {r.game ? (
            <OnlineGame
              slug={room.gameSlug}
              game={r.game}
              players={room.players.map((p) => ({ id: p.id, nickname: p.nickname }))}
              meId={creds.playerId}
              clockOffset={r.clockOffset}
              send={r.sendAction}
              race={{ onPos: r.onRacePos, sendPos: r.sendRacePos }}
            />
          ) : (
            <Loading label="Starting the game…" />
          )}
          {reward && <RewardCard reward={reward} />}
          {room.players.some((p) => !p.connected) && (
            <p role="status" className="text-center text-sm text-slate-700">
              Offline:{' '}
              {room.players
                .filter((p) => !p.connected)
                .map((p) => p.nickname)
                .join(', ')}
              . They can rejoin.
            </p>
          )}
          {isHost &&
            (room.status === 'finished' ? (
              <button type="button" className="btn btn-primary" onClick={() => void r.rematch()}>
                Play again (back to waiting room)
              </button>
            ) : (
              <button type="button" className="btn btn-secondary" onClick={() => void r.rematch()}>
                End game and return to waiting room
              </button>
            ))}
          {!isHost && room.status === 'finished' && (
            <p className="text-center text-sm text-slate-700">
              Waiting for the host to start another game.
            </p>
          )}
        </div>
      )}

      {r.actionError && (
        <p role="alert" className="text-center text-red-700">
          {r.actionError}
        </p>
      )}

      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 pt-4">
        <button type="button" className="btn btn-secondary" onClick={() => void leave()}>
          Leave room
        </button>
        {isHost &&
          (confirmClose ? (
            <span
              role="group"
              aria-label="Confirm close"
              className="flex flex-wrap items-center gap-2"
            >
              <span className="text-sm">Close for everyone?</span>
              <button type="button" className="btn btn-primary" onClick={() => void r.closeRoom()}>
                Yes, close
              </button>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => setConfirmClose(false)}
              >
                Cancel
              </button>
            </span>
          ) : (
            <button
              type="button"
              className="btn text-red-800 underline"
              onClick={() => setConfirmClose(true)}
            >
              Close room
            </button>
          ))}
      </div>
    </div>
  );
}
