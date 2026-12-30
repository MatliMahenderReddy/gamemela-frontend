import { useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { GAMES, nicknameSchema, roomCodeSchema, type RoomInfo } from '@gamemela/shared';
import { loadNickname, loadRoom, saveNickname, saveRoom } from '../features/rooms/session';
import { getRoomInfo, joinRoom } from '../services/roomApi';

export function JoinRoom() {
  const { code: codeParam = '' } = useParams();
  const navigate = useNavigate();
  const [code, setCode] = useState(codeParam.toUpperCase());
  const [nickname, setNickname] = useState(loadNickname);
  const [info, setInfo] = useState<RoomInfo | null>(null);
  const [infoError, setInfoError] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  // Already in this room in this tab? Go straight back.
  useEffect(() => {
    const parsed = roomCodeSchema.safeParse(codeParam);
    if (parsed.success && loadRoom(parsed.data))
      navigate(`/room/${parsed.data}`, { replace: true });
  }, [codeParam, navigate]);

  // Preview the room for invite links.
  useEffect(() => {
    const parsed = roomCodeSchema.safeParse(code);
    setInfo(null);
    setInfoError(null);
    if (!parsed.success) return;
    const controller = new AbortController();
    getRoomInfo(parsed.data, controller.signal)
      .then(setInfo)
      .catch((e: unknown) => {
        if (!controller.signal.aborted)
          setInfoError(e instanceof Error ? e.message : 'Room not found.');
      });
    return () => controller.abort();
  }, [code]);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const c = roomCodeSchema.safeParse(code);
    if (!c.success) return setError(c.error.issues[0]?.message ?? 'Check the room code');
    const n = nicknameSchema.safeParse(nickname);
    if (!n.success) return setError(n.error.issues[0]?.message ?? 'Enter a nickname');
    setBusy(true);
    setError(null);
    try {
      const creds = await joinRoom(c.data, n.data);
      saveNickname(n.data);
      saveRoom({
        code: creds.code,
        playerId: creds.playerId,
        token: creds.token,
        nickname: n.data,
      });
      navigate(`/room/${creds.code}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not join the room.');
      setBusy(false);
    }
  };

  const game = info ? GAMES.find((g) => g.slug === info.gameSlug) : undefined;

  return (
    <form
      onSubmit={submit}
      className="mx-auto flex max-w-xl flex-col gap-5 overflow-hidden rounded-3xl bg-white p-5 shadow-md ring-1 ring-indigo-100 sm:p-8"
      noValidate
    >
      <div>
        <p className="eyebrow">Join the fun</p>
        <h1 className="text-3xl sm:text-4xl">Join a room</h1>
        <p className="mt-1 text-slate-700">Enter the code your host shared with you.</p>
      </div>

      <label className="flex flex-col gap-1 font-bold">
        Room code
        <input
          className="field !min-h-16 text-center font-display text-3xl font-bold uppercase tracking-[0.3em]"
          value={code}
          maxLength={7}
          autoCapitalize="characters"
          autoCorrect="off"
          autoComplete="off"
          spellCheck={false}
          enterKeyHint="next"
          aria-describedby="code-info"
          onChange={(e) => setCode(e.target.value.toUpperCase())}
        />
      </label>

      <div id="code-info" aria-live="polite" className="min-h-6 text-sm">
        {info && (
          <p className={info.joinable ? 'text-slate-700' : 'text-red-700'}>
            {game?.emoji} {game?.title ?? info.gameSlug} · {info.playerCount}/{info.maxPlayers}{' '}
            players
            {!info.joinable && ' · not accepting players'}
          </p>
        )}
        {infoError && <p className="text-red-700">{infoError}</p>}
      </div>

      <label className="flex flex-col gap-1 font-bold">
        Your nickname
        <input
          className="field"
          value={nickname}
          maxLength={20}
          autoComplete="nickname"
          onChange={(e) => setNickname(e.target.value)}
        />
      </label>

      {error && (
        <p role="alert" className="text-red-700">
          {error}
        </p>
      )}
      <button type="submit" className="btn btn-primary" disabled={busy}>
        {busy ? 'Joining…' : 'Join room'}
      </button>
      <p className="flex flex-wrap items-center justify-center text-sm">
        Want to host?{' '}
        <Link to="/create" className="btn font-medium text-indigo-700 underline">
          Create a room
        </Link>
      </p>
    </form>
  );
}
