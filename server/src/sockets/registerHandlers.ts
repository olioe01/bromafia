import type { Server, Socket } from 'socket.io';
import type {
  AckResponse,
  ClientEventResults,
  ClientToServerEvents,
  ServerToClientEvents,
} from '@shared/events/index';
import { type ClientEventName, clientEventSchemas } from '@shared/schemas/events';
import type { z } from 'zod';
import type { Room, Transport } from '../core/Room';
import type { RoomManager } from '../core/RoomManager';
import type { ContentService } from '../services/ContentService';
import { assert, GameError } from '../utils/errors';
import { DEFAULT_RATE_LIMITS, type RateLimits, TokenBucket } from './RateLimiter';

export interface SocketData {
  roomCode?: string;
  playerId?: string;
  display?: boolean;
}

export type AppServer = Server<ClientToServerEvents, ServerToClientEvents, Record<string, never>, SocketData>;
type AppSocket = Socket<ClientToServerEvents, ServerToClientEvents, Record<string, never>, SocketData>;

export const roomChannel = (code: string) => `room:${code}`;
export const displayChannel = (code: string) => `display:${code}`;

export function createTransport(io: AppServer): Transport {
  return {
    toSocket: (socketId, event, payload) => {
      (io.to(socketId).emit as (e: string, p: unknown) => void)(event, payload);
    },
    toRoom: (code, event, payload, exceptSocketId) => {
      const target = exceptSocketId ? io.to(roomChannel(code)).except(exceptSocketId) : io.to(roomChannel(code));
      (target.emit as (e: string, p: unknown) => void)(event, payload);
    },
    toDisplays: (code, event, payload) => {
      (io.to(displayChannel(code)).emit as (e: string, p: unknown) => void)(event, payload);
    },
    disconnect: (socketId) => {
      io.sockets.sockets.get(socketId)?.disconnect(true);
    },
  };
}

export interface HandlerDeps {
  rooms: RoomManager;
  content: ContentService;
  devMode: boolean;
  rateLimits?: RateLimits;
  log?: (msg: string, err?: unknown) => void;
}

type Handler<E extends ClientEventName> = (
  data: z.output<(typeof clientEventSchemas)[E]>,
) => ClientEventResults[E] | void;

/** Kliens IP: a Cloudflare fejlécét csak helyi (tunnel) kapcsolatnál fogadjuk el. */
function clientIp(socket: AppSocket): string {
  const addr = socket.handshake.address;
  const isLoopback = addr === '127.0.0.1' || addr === '::1' || addr === '::ffff:127.0.0.1';
  const cf = socket.handshake.headers['cf-connecting-ip'];
  return isLoopback && typeof cf === 'string' && cf ? cf : addr;
}

/** Csatlakozási próbálkozások (szobakód-találgatás) korlátozása IP-nként. */
const JOIN_EVENTS = new Set<ClientEventName>(['room:join', 'room:resume', 'room:watch']);
const JOIN_FAILURE_CODES = new Set(['ROOM_NOT_FOUND', 'INVALID_TOKEN']);

export function registerSocketHandlers(io: AppServer, deps: HandlerDeps): void {
  const limits = deps.rateLimits ?? DEFAULT_RATE_LIMITS;
  const log = deps.log ?? ((msg, err) => console.error(`[socket] ${msg}`, err ?? ''));
  const joinFailures = new Map<string, TokenBucket>();
  const failureBucket = (ip: string) => {
    let b = joinFailures.get(ip);
    if (!b) {
      // 15 hibás próbálkozás azonnal, utána percenként kb. 10.
      b = new TokenBucket(limits.joinFailures?.capacity ?? 15, limits.joinFailures?.perSec ?? 10 / 60);
      joinFailures.set(ip, b);
    }
    return b;
  };
  const cleanup = setInterval(() => joinFailures.clear(), 30 * 60_000);
  cleanup.unref?.();
  io.engine.on('close', () => clearInterval(cleanup));

  io.on('connection', (socket: AppSocket) => {
    const buckets = {
      default: new TokenBucket(limits.default.capacity, limits.default.perSec),
      stroke: new TokenBucket(limits.stroke.capacity, limits.stroke.perSec),
    };

    /** Validáció + rate limit + hibakezelés minden eseményhez. */
    function on<E extends ClientEventName>(event: E, handler: Handler<E>): void {
      (socket.on as (e: string, fn: (...args: unknown[]) => void) => void)(event, (payload: unknown, ack: unknown) => {
        const reply = (typeof ack === 'function' ? ack : () => {}) as (r: AckResponse<unknown>) => void;
        const isStroke =
          event === 'game:action' &&
          typeof payload === 'object' &&
          payload !== null &&
          (payload as { action?: { type?: unknown } }).action?.type === 'stroke';
        if (!(isStroke ? buckets.stroke : buckets.default).take()) {
          return reply({ ok: false, error: 'RATE_LIMITED' });
        }
        const parsed = clientEventSchemas[event].safeParse(payload);
        if (!parsed.success) return reply({ ok: false, error: 'INVALID_PAYLOAD' });
        const isJoin = JOIN_EVENTS.has(event);
        const ip = isJoin ? clientIp(socket) : '';
        if (isJoin && !failureBucket(ip).peek()) return reply({ ok: false, error: 'RATE_LIMITED' });
        try {
          const data = handler(parsed.data as never);
          reply({ ok: true, data: data ?? undefined });
        } catch (err) {
          if (err instanceof GameError) {
            if (isJoin && JOIN_FAILURE_CODES.has(err.code)) failureBucket(ip).take();
            return reply({ ok: false, error: err.code });
          }
          log(`Hiba a(z) ${event} eseményben`, err);
          reply({ ok: false, error: 'INTERNAL' });
        }
      });
    }

    function current(): { room: Room; playerId: string } {
      const { roomCode, playerId } = socket.data;
      assert(roomCode && playerId, 'NOT_IN_ROOM');
      const room = deps.rooms.get(roomCode);
      assert(room && room.players.get(playerId), 'NOT_IN_ROOM');
      return { room, playerId };
    }

    function detachFromCurrent(): void {
      const { roomCode, playerId, display } = socket.data;
      if (roomCode) {
        void socket.leave(roomChannel(roomCode));
        void socket.leave(displayChannel(roomCode));
        if (playerId && !display) deps.rooms.get(roomCode)?.disconnect(playerId, socket.id);
      }
      socket.data = {};
    }

    function attach(room: Room, playerId: string): void {
      if (socket.data.roomCode !== room.code || socket.data.playerId !== playerId) detachFromCurrent();
      socket.data = { roomCode: room.code, playerId };
      void socket.join(roomChannel(room.code));
      room.connect(playerId, socket.id);
    }

    on('time:sync', () => ({ serverTime: Date.now() }));

    on('room:create', ({ name, avatar }) => {
      const { room, player } = deps.rooms.create(name, avatar);
      attach(room, player.id);
      return { roomCode: room.code, playerId: player.id, token: player.token };
    });

    on('room:join', ({ code, name, avatar }) => {
      const room = deps.rooms.require(code);
      const player = room.join(name, avatar);
      attach(room, player.id);
      return { roomCode: room.code, playerId: player.id, token: player.token };
    });

    on('room:resume', ({ code, playerId, token }) => {
      const room = deps.rooms.require(code);
      const player = room.resume(playerId, token);
      attach(room, player.id);
      return { roomCode: room.code, playerId: player.id, token: player.token };
    });

    on('room:leave', () => {
      const { room, playerId } = current();
      detachFromCurrent();
      room.leave(playerId);
      if (room.isEmpty) deps.rooms.delete(room.code);
    });

    on('room:watch', ({ code }) => {
      const room = deps.rooms.require(code);
      detachFromCurrent();
      socket.data = { roomCode: room.code, display: true };
      void socket.join(roomChannel(room.code));
      void socket.join(displayChannel(room.code));
      room.syncDisplay(socket.id);
    });

    on('lobby:ready', ({ ready }) => {
      const { room, playerId } = current();
      room.setReady(playerId, ready);
    });

    on('lobby:profile', ({ name, avatar }) => {
      const { room, playerId } = current();
      room.setProfile(playerId, name, avatar);
    });

    on('lobby:settings', ({ settings }) => {
      const { room, playerId } = current();
      room.updateSettings(playerId, settings);
    });

    on('lobby:kick', ({ playerId: target }) => {
      const { room, playerId } = current();
      room.kick(playerId, target);
    });

    on('lobby:transferHost', ({ playerId: target }) => {
      const { room, playerId } = current();
      room.transferHost(playerId, target);
    });

    on('lobby:lock', ({ locked }) => {
      const { room, playerId } = current();
      room.setLocked(playerId, locked);
    });

    on('match:start', () => {
      const { room, playerId } = current();
      room.startMatch(playerId);
    });

    on('match:next', () => {
      const { room, playerId } = current();
      room.nextRound(playerId);
    });

    on('match:end', () => {
      const { room, playerId } = current();
      room.endMatch(playerId);
    });

    on('match:penalty', ({ choice }) => {
      const { room, playerId } = current();
      room.choosePenalty(playerId, choice);
    });

    on('game:action', ({ action }) => {
      const { room, playerId } = current();
      const res = room.gameAction(playerId, action);
      if (!res.ok) throw new GameError(res.error as never);
    });

    /** Tartalomszerkesztő: csak egy szoba hostja (vagy fejlesztői módban bárki). */
    function requireEditor(): void {
      if (deps.devMode) return;
      const { room, playerId } = current();
      assert(room.players.hostId === playerId, 'NOT_HOST');
    }

    on('content:get', () => {
      requireEditor();
      return deps.content.bundle();
    });

    on('content:save', ({ kind, data }) => {
      requireEditor();
      deps.content.save(kind, data);
    });

    socket.on('disconnect', () => detachFromCurrent());
  });
}
