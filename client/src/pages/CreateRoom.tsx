import { useState, type FormEvent } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { ONLINE_GAME_MODULES, nicknameSchema } from '@gamemela/shared';
import { playersLabel } from '../components/GameCard';
import { EmptyState, ErrorState, Loading } from '../components/States';
import { loadNickname, saveNickname, saveRoom } from '../features/rooms/session';
import { useFetch } from '../hooks/useFetch';
import { fetchGames } from '../services/api';
import { createRoom } from '../services/roomApi';

export function CreateRoom() {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const { state, reload } = useFetch((s) => fetchGames({ mode: 'online' }, s), 'online-games');
  const [picked, setPicked] = useState(params.get('game') ?? '');
  const [nickname, setNickname] = useState(loadNickname);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  if (state.status === 'loading') return <Loading />;
  if (state.status === 'error')
    return <ErrorState message={state.error.message} onRetry={reload} />;
  const games = state.data;
  if (games.length === 0) return <EmptyState title="No online games yet" />;
  const slug = games.some((g) => g.slug === picked) ? picked : games[0]!.slug;

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const nick = nicknameSchema.safeParse(nickname);
    if (!nick.success) return setError(nick.error.issues[0]?.message ?? 'Enter a nickname');
    setBusy(true);
    setError(null);
    try {
      const c = await createRoom(slug, nick.data);
      saveNickname(nick.data);
      saveRoom({ code: c.code, playerId: c.playerId, token: c.token, nickname: nick.data });
      navigate(`/room/${c.code}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not create the room.');
      setBusy(false);
    }
  };

  return (
    <form
      onSubmit={submit}
      className="mx-auto flex max-w-xl flex-col gap-5 overflow-hidden rounded-3xl bg-white p-5 shadow-md ring-1 ring-indigo-100 sm:p-8"
      noValidate
    >
      <div>
        <p className="eyebrow">Host a game night</p>
        <h1 className="text-3xl sm:text-4xl">Create a room</h1>
        <p className="mt-1 text-slate-700">
          Pick a game, then share the 5-letter code with your friends.
        </p>
      </div>

      <fieldset className="flex flex-col gap-2">
        <legend className="mb-1 font-bold">Choose a game</legend>
        {games.map((g) => (
          <label
            key={g.slug}
            className={`flex min-h-11 cursor-pointer items-center gap-3 rounded-xl border-2 p-3 ${
              g.slug === slug
                ? 'border-indigo-600 bg-indigo-50 ring-4 ring-indigo-500/15 shadow-violet'
                : 'border-ink/15 bg-white hover:border-ink/40'
            }`}
          >
            <input
              type="radio"
              name="game"
              className="size-5"
              checked={g.slug === slug}
              onChange={() => setPicked(g.slug)}
            />
            <span aria-hidden="true" className="text-2xl">
              {g.emoji}
            </span>
            <span className="flex flex-col">
              <span className="font-semibold">{g.title}</span>
              <span className="text-sm text-slate-600">
                {playersLabel(ONLINE_GAME_MODULES[g.slug] ?? g)}
              </span>
            </span>
          </label>
        ))}
      </fieldset>

      <label className="flex flex-col gap-1 font-bold">
        Your nickname
        <input
          className="field"
          value={nickname}
          maxLength={20}
          autoComplete="nickname"
          aria-invalid={!!error}
          aria-describedby={error ? 'create-error' : undefined}
          onChange={(e) => setNickname(e.target.value)}
        />
      </label>

      {error && (
        <p id="create-error" role="alert" className="text-red-700">
          {error}
        </p>
      )}
      <button type="submit" className="btn btn-primary" disabled={busy}>
        {busy ? 'Creating…' : 'Create room'}
      </button>
      <p className="flex flex-wrap items-center justify-center text-sm">
        Have a code?{' '}
        <Link to="/join" className="btn font-medium text-indigo-700 underline">
          Join a room
        </Link>
      </p>
    </form>
  );
}
