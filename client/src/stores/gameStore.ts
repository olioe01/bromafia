import { create } from 'zustand';
import type { GameStateMessage, MatchView, RoomView, ServerInfo } from '@shared/types/index';
import { type Session, sessionStore } from '../services/session';

export interface Toast {
  id: number;
  kind: 'info' | 'warn' | 'error';
  message: string;
}

export type ConnectionStatus = 'idle' | 'connecting' | 'connected' | 'disconnected';

interface GameStore {
  status: ConnectionStatus;
  session: Session | null;
  /** TV / néző mód szobakódja. */
  displayCode: string | null;
  room: RoomView | null;
  match: MatchView | null;
  game: GameStateMessage | null;
  serverInfo: ServerInfo | null;
  kicked: 'kicked' | 'closed' | null;
  toasts: Toast[];
  pushToast(kind: Toast['kind'], message: string): void;
  dismissToast(id: number): void;
  setSession(s: Session | null): void;
  clearRoomState(): void;
}

let toastId = 0;

export const useGameStore = create<GameStore>((set) => ({
  status: 'idle',
  session: sessionStore.get(),
  displayCode: null,
  room: null,
  match: null,
  game: null,
  serverInfo: null,
  kicked: null,
  toasts: [],
  pushToast: (kind, message) => {
    const id = ++toastId;
    set((s) => ({ toasts: [...s.toasts.filter((t) => t.message !== message), { id, kind, message }].slice(-3) }));
    setTimeout(() => set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })), 3500);
  },
  dismissToast: (id) => set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })),
  setSession: (session) => {
    sessionStore.set(session);
    set({ session });
  },
  clearRoomState: () => set({ room: null, match: null, game: null }),
}));

/** Saját játékos (lobby nézetből). */
export function useMe() {
  return useGameStore((s) => s.room?.players.find((p) => p.id === s.session?.playerId) ?? null);
}

export function usePlayers() {
  return useGameStore((s) => s.room?.players ?? []);
}
