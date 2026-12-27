/** Per-tab room credentials, so a refresh or a dropped connection can rejoin. */
export interface StoredRoom {
  code: string;
  playerId: string;
  token: string;
  nickname: string;
}

const key = (code: string) => `gamemela.room.${code}`;

export function saveRoom(r: StoredRoom): void {
  try {
    sessionStorage.setItem(key(r.code), JSON.stringify(r));
  } catch {
    /* storage unavailable (private mode): the player simply cannot refresh-rejoin */
  }
}

export function loadRoom(code: string): StoredRoom | null {
  try {
    const raw = sessionStorage.getItem(key(code));
    if (!raw) return null;
    const v = JSON.parse(raw) as Partial<StoredRoom>;
    return v.code === code && v.playerId && v.token ? (v as StoredRoom) : null;
  } catch {
    return null;
  }
}

export function clearRoom(code: string): void {
  try {
    sessionStorage.removeItem(key(code));
  } catch {
    /* ignore */
  }
}

const NICK = 'gamemela.nickname';
export const loadNickname = (): string => {
  try {
    return localStorage.getItem(NICK) ?? '';
  } catch {
    return '';
  }
};
export const saveNickname = (n: string): void => {
  try {
    localStorage.setItem(NICK, n);
  } catch {
    /* ignore */
  }
};
