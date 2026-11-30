import type { ClientEventResults } from '@shared/events/index';
import type { ClientEventName, ClientEventPayload } from '@shared/schemas/events';
import type { ServerInfo } from '@shared/types/index';
import { errorText } from '../i18n';
import { useGameStore } from '../stores/gameStore';
import type { Profile } from './session';
import { emit, socket } from './socket';
import { recordSample, resetTimeSync } from './timeSync';

let initialized = false;

async function syncClock(): Promise<void> {
  resetTimeSync();
  for (let i = 0; i < 4; i++) {
    const sent = Date.now();
    const res = await emit('time:sync', { clientTime: sent }, 4000);
    if (res.ok) recordSample(sent, res.data.serverTime, Date.now());
  }
}

async function restore(): Promise<void> {
  const { session, displayCode, setSession, clearRoomState } = useGameStore.getState();
  if (displayCode) {
    await emit('room:watch', { code: displayCode });
    return;
  }
  if (!session) return;
  const res = await emit('room:resume', { code: session.roomCode, playerId: session.playerId, token: session.token });
  if (!res.ok && (res.error === 'INVALID_TOKEN' || res.error === 'ROOM_NOT_FOUND')) {
    setSession(null);
    clearRoomState();
  }
}

/** A socket események bekötése a store-ba – egyszer, az alkalmazás indulásakor. */
export function initConnection(): void {
  if (initialized) return;
  initialized = true;
  const store = useGameStore;

  socket.on('connect', () => {
    store.setState({ status: 'connected' });
    void restore();
    void syncClock();
  });
  socket.on('disconnect', () => store.setState({ status: 'disconnected' }));
  socket.io.on('reconnect_attempt', () => store.setState({ status: 'connecting' }));
  socket.on('room:state', (room) => store.setState({ room }));
  socket.on('match:state', (match) => store.setState({ match }));
  socket.on('game:state', (game) => store.setState({ game }));
  socket.on('toast', ({ kind, message }) => store.getState().pushToast(kind, message));
  socket.on('room:kicked', ({ reason }) => {
    store.getState().setSession(null);
    store.setState({ room: null, match: null, game: null, kicked: reason });
  });

  store.setState({ status: 'connecting' });
  socket.connect();
  void refreshServerInfo();
}

export async function refreshServerInfo(): Promise<ServerInfo | null> {
  try {
    const res = await fetch('/api/info', { cache: 'no-store' });
    const info = (await res.json()) as ServerInfo;
    useGameStore.setState({ serverInfo: info });
    return info;
  } catch {
    return null;
  }
}

/** Esemény küldése; hiba esetén toast. Visszaadja az adatot vagy null-t. */
export async function call<E extends ClientEventName>(
  event: E,
  payload: ClientEventPayload<E>,
  opts: { silent?: boolean } = {},
): Promise<{ ok: true; data: ClientEventResults[E] } | { ok: false; error: string }> {
  const res = await emit(event, payload);
  if (!res.ok && !opts.silent) useGameStore.getState().pushToast('error', errorText(res.error));
  return res;
}

export async function createRoom(profile: Profile): Promise<string | null> {
  const res = await call('room:create', profile);
  if (!res.ok) return null;
  useGameStore.setState({ kicked: null, displayCode: null });
  useGameStore.getState().setSession(res.data);
  return res.data.roomCode;
}

export async function joinRoom(code: string, profile: Profile): Promise<string | null> {
  const res = await call('room:join', { code, ...profile });
  if (!res.ok) return null;
  useGameStore.setState({ kicked: null, displayCode: null });
  useGameStore.getState().setSession(res.data);
  return res.data.roomCode;
}

export async function leaveRoom(): Promise<void> {
  await call('room:leave', {}, { silent: true });
  useGameStore.getState().setSession(null);
  useGameStore.getState().clearRoomState();
}

export async function watchRoom(code: string): Promise<boolean> {
  useGameStore.setState({ displayCode: code.toUpperCase() });
  const res = await call('room:watch', { code });
  if (!res.ok) useGameStore.setState({ displayCode: null });
  return res.ok;
}

/** Játékakció küldése az aktuális játékmódnak. */
export async function act(action: { type: string } & Record<string, unknown>): Promise<boolean> {
  const res = await call('game:action', { action });
  return res.ok;
}

