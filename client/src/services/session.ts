import type { AvatarId } from '@shared/constants/index';
import { storageKey } from './slot';

export interface Session {
  roomCode: string;
  playerId: string;
  token: string;
}

export interface Profile {
  name: string;
  avatar: AvatarId;
}

function read<T>(key: string): T | null {
  try {
    const raw = localStorage.getItem(storageKey(key));
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

function write(key: string, value: unknown): void {
  try {
    if (value === null) localStorage.removeItem(storageKey(key));
    else localStorage.setItem(storageKey(key), JSON.stringify(value));
  } catch {
    /* privát mód: nincs tárolás */
  }
}

export const sessionStore = {
  get: () => read<Session>('session'),
  set: (s: Session | null) => write('session', s),
  getProfile: () => read<Profile>('profile'),
  setProfile: (p: Profile) => write('profile', p),
  getBool: (key: string, fallback: boolean) => read<boolean>(key) ?? fallback,
  setBool: (key: string, v: boolean) => write(key, v),
};
