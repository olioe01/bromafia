import type { ClientEventName, ClientEventPayload } from '../schemas/events';
import type { ContentBundle, GameEvent, GameStateMessage, MatchView, RoomView } from '../types/index';

export type Ack<T = undefined> = (res: AckResponse<T>) => void;
export type AckResponse<T = undefined> = { ok: true; data: T } | { ok: false; error: string };

export interface JoinResult {
  roomCode: string;
  playerId: string;
  token: string;
}

/** Az egyes kliens események válaszának adattípusa. */
export interface ClientEventResults {
  'time:sync': { serverTime: number };
  'room:create': JoinResult;
  'room:join': JoinResult;
  'room:resume': JoinResult;
  'room:leave': undefined;
  'room:watch': undefined;
  'lobby:ready': undefined;
  'lobby:profile': undefined;
  'lobby:settings': undefined;
  'lobby:kick': undefined;
  'lobby:transferHost': undefined;
  'lobby:lock': undefined;
  'match:start': undefined;
  'match:next': undefined;
  'match:end': undefined;
  'match:penalty': undefined;
  'game:action': undefined;
  'content:get': ContentBundle;
  'content:save': undefined;
}

export type ClientToServerEvents = {
  [E in ClientEventName]: (payload: ClientEventPayload<E>, ack: Ack<ClientEventResults[E]>) => void;
};

export interface ServerToClientEvents {
  'room:state': (room: RoomView) => void;
  'match:state': (match: MatchView | null) => void;
  'game:state': (state: GameStateMessage | null) => void;
  'game:event': (event: GameEvent) => void;
  'room:kicked': (payload: { reason: 'kicked' | 'closed' }) => void;
  toast: (payload: { kind: 'info' | 'warn' | 'error'; message: string }) => void;
}

/** Hibakódok – a kliens ezeket fordítja le (i18n). */
export const ERROR_CODES = [
  'INVALID_PAYLOAD',
  'RATE_LIMITED',
  'NOT_IN_ROOM',
  'ROOM_NOT_FOUND',
  'ROOM_FULL',
  'ROOM_LOCKED',
  'MATCH_IN_PROGRESS',
  'NAME_TAKEN',
  'INVALID_TOKEN',
  'NOT_HOST',
  'NOT_ENOUGH_PLAYERS',
  'GAME_DISABLED',
  'NO_MATCH',
  'NOT_ALLOWED',
  'WRONG_PHASE',
  'NOT_YOUR_TURN',
  'ALREADY_VOTED',
  'INVALID_TARGET',
  'ALREADY_USED',
  'PLAYER_NOT_FOUND',
  'CONTENT_INVALID',
  'INTERNAL',
] as const;
export type ErrorCode = (typeof ERROR_CODES)[number];
