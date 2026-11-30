import { io, type Socket } from 'socket.io-client';
import type {
  AckResponse,
  ClientEventResults,
  ClientToServerEvents,
  ServerToClientEvents,
} from '@shared/events/index';
import type { ClientEventName, ClientEventPayload } from '@shared/schemas/events';

export type AppSocket = Socket<ServerToClientEvents, ClientToServerEvents>;

/** Egyetlen Socket.IO kapcsolat ugyanarra az originre (dev: Vite proxy, prod: ugyanaz a port). */
export const socket: AppSocket = io({
  autoConnect: false,
  reconnection: true,
  reconnectionDelay: 500,
  reconnectionDelayMax: 4000,
  timeout: 10000,
});

/** Esemény küldése ack-kel, Promise-ként. */
export function emit<E extends ClientEventName>(
  event: E,
  payload: ClientEventPayload<E>,
  timeoutMs = 8000,
): Promise<AckResponse<ClientEventResults[E]>> {
  return new Promise((resolve) => {
    const s = socket as unknown as Socket;
    s.timeout(timeoutMs).emit(event, payload, (err: Error | null, res: AckResponse<ClientEventResults[E]>) => {
      if (err) resolve({ ok: false, error: 'INTERNAL' });
      else resolve(res);
    });
  });
}
