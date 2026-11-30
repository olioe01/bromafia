import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { io as ioClient, type Socket } from 'socket.io-client';
import type { AckResponse, JoinResult } from '@shared/events/index';
import type { GameStateMessage, RoomView, SpyfallPrivate } from '@shared/types/index';
import { type BroMafiaServer, createBroMafiaServer } from '../server/src/app';
import { loadConfig } from '../server/src/config/env';
import { CONTENT_DIR } from './helpers';

let server: BroMafiaServer;
let url: string;
const sockets: Socket[] = [];

beforeAll(async () => {
  const config = { ...loadConfig({}), port: 0, host: '127.0.0.1', contentDir: CONTENT_DIR, staticDir: '/nonexistent' };
  server = createBroMafiaServer(config);
  const port = await server.listen();
  url = `http://127.0.0.1:${port}`;
});

afterAll(async () => {
  for (const s of sockets) s.disconnect();
  await server.close();
});

async function client(): Promise<Socket> {
  const s = ioClient(url, { transports: ['websocket'], forceNew: true });
  sockets.push(s);
  await new Promise<void>((r) => s.on('connect', () => r()));
  return s;
}

function send<T = unknown>(s: Socket, event: string, payload: unknown): Promise<AckResponse<T>> {
  return new Promise((r) => s.emit(event, payload, r));
}

function nextEvent<T>(s: Socket, event: string, pred: (v: T) => boolean = () => true, timeout = 3000): Promise<T> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(`Nem érkezett: ${event}`)), timeout);
    const handler = (v: T) => {
      if (!pred(v)) return;
      clearTimeout(timer);
      s.off(event, handler);
      resolve(v);
    };
    s.on(event, handler);
  });
}

async function setupRoom(n: number) {
  const host = await client();
  const created = await send<JoinResult>(host, 'room:create', { name: 'Host', avatar: '🎩' });
  if (!created.ok) throw new Error(created.error);
  const code = created.data.roomCode;
  const players = [{ socket: host, ...created.data }];
  for (let i = 1; i < n; i++) {
    const s = await client();
    const res = await send<JoinResult>(s, 'room:join', { code, name: `P${i}`, avatar: '🦊' });
    if (!res.ok) throw new Error(res.error);
    players.push({ socket: s, ...res.data });
  }
  return { code, players, host: players[0]! };
}

describe('Socket.IO – csatlakozás', () => {
  it('szoba létrehozása és csatlakozás, room:state mindenkinek', async () => {
    const host = await client();
    const statePromise = nextEvent<RoomView>(host, 'room:state', (r) => r.players.length === 2);
    const created = await send<JoinResult>(host, 'room:create', { name: 'Host', avatar: '🎩' });
    expect(created.ok).toBe(true);
    const guest = await client();
    const joined = await send<JoinResult>(guest, 'room:join', {
      code: (created as { data: JoinResult }).data.roomCode.toLowerCase(),
      name: 'Vendég',
      avatar: '🦊',
    });
    expect(joined.ok).toBe(true);
    const state = await statePromise;
    expect(state.players.map((p) => p.name)).toEqual(['Host', 'Vendég']);
    // A nyilvános állapotban nincs token
    expect(JSON.stringify(state)).not.toContain((created as { data: JoinResult }).data.token);
  });

  it('újracsatlakozás tokennel új socketen; rossz token elutasítva', async () => {
    const { code, players } = await setupRoom(2);
    const p = players[1]!;
    p.socket.disconnect();
    const s2 = await client();
    expect(await send(s2, 'room:resume', { code, playerId: p.playerId, token: 'rossz-token-123' })).toEqual({
      ok: false,
      error: 'INVALID_TOKEN',
    });
    const ok = await send<JoinResult>(s2, 'room:resume', { code, playerId: p.playerId, token: p.token });
    expect(ok.ok).toBe(true);
  });

  it('a nevekből a vezérlőkaraktereket eltávolítja', async () => {
    const s = await client();
    const statePromise = nextEvent<RoomView>(s, 'room:state');
    const res = await send<JoinResult>(s, 'room:create', { name: '  Don\u200B\u0007 Pepe  ', avatar: '🎩' });
    expect(res.ok).toBe(true);
    const state = await statePromise;
    expect(state.players[0]?.name).toBe('Don Pepe');
  });
});

describe('Socket.IO – érvénytelen események elutasítása', () => {
  it('hibás payload → INVALID_PAYLOAD', async () => {
    const s = await client();
    expect(await send(s, 'room:create', { name: '', avatar: '🎩' })).toEqual({ ok: false, error: 'INVALID_PAYLOAD' });
    expect(await send(s, 'room:create', { name: 'X', avatar: '<script>' })).toEqual({ ok: false, error: 'INVALID_PAYLOAD' });
    expect(await send(s, 'room:join', { code: 'AB', name: 'X', avatar: '🎩' })).toEqual({ ok: false, error: 'INVALID_PAYLOAD' });
    expect(await send(s, 'room:create', 'nem objektum')).toEqual({ ok: false, error: 'INVALID_PAYLOAD' });
  });

  it('szoba nélküli játékakció → NOT_IN_ROOM', async () => {
    const s = await client();
    expect(await send(s, 'game:action', { action: { type: 'vote', targetId: 'x' } })).toEqual({ ok: false, error: 'NOT_IN_ROOM' });
  });

  it('nem-host nem indíthat, nem rúghat ki és nem érheti el a tartalomszerkesztőt', async () => {
    const { players } = await setupRoom(3);
    const guest = players[1]!.socket;
    expect(await send(guest, 'match:start', {})).toEqual({ ok: false, error: 'NOT_HOST' });
    expect(await send(guest, 'lobby:kick', { playerId: players[2]!.playerId })).toEqual({ ok: false, error: 'NOT_HOST' });
    expect(await send(guest, 'content:get', {})).toEqual({ ok: false, error: 'NOT_HOST' });
    const hostContent = await send(players[0]!.socket, 'content:get', {});
    expect(hostContent.ok).toBe(true);
  });

  it('rate limiting', async () => {
    const s = await client();
    const results = await Promise.all(Array.from({ length: 60 }, () => send(s, 'time:sync', { clientTime: 1 })));
    expect(results.some((r) => !r.ok && r.error === 'RATE_LIMITED')).toBe(true);
  });
});

describe('Socket.IO – titkos információk', () => {
  it('mindenki csak a saját szerepét kapja; a TV kijelző privát adatot nem kap; más nevében nem lehet szavazni', async () => {
    const { code, players, host } = await setupRoom(4);
    const tv = await client();
    await send(tv, 'room:watch', { code });

    const stateFor = (s: Socket) =>
      nextEvent<GameStateMessage<unknown, SpyfallPrivate>>(s, 'game:state', (g) => g !== null && g.phase === 'reveal');
    const promises = players.map((p) => stateFor(p.socket));
    const tvPromise = nextEvent<GameStateMessage | null>(tv, 'game:state', (g) => g !== null);
    expect(await send(host.socket, 'match:start', {})).toEqual({ ok: true, data: undefined });
    const states = await Promise.all(promises);
    const tvState = await tvPromise;

    const privates = states.map((s) => s.private!);
    expect(privates.filter((p) => p.role === 'impostor')).toHaveLength(1);
    const crew = privates.find((p) => p.role === 'crew') as Extract<SpyfallPrivate, { role: 'crew' }>;
    const impostorIdx = privates.findIndex((p) => p.role === 'impostor');
    // A helyszínlista (referencia) publikus, de hogy melyik az igazi, az csak a privát részben van.
    expect(JSON.stringify(states[impostorIdx]!.private)).not.toContain(crew.locationId);
    expect(JSON.stringify(states[impostorIdx]!.public)).not.toContain('"locationName"');
    expect(tvState!.private).toBeNull();
    expect(JSON.stringify(tvState)).not.toContain('"role"');

    // Szavazás csak a saját nevünkben: a payloadban megadott "voterId" figyelmen kívül marad.
    for (const p of players) await send(p.socket, 'game:action', { action: { type: 'ready' } });
    for (const p of players.slice(0, 2)) await send(p.socket, 'game:action', { action: { type: 'requestVote' } });
    const voter = players[0]!;
    const target = players[1]!.playerId;
    const res = await send(voter.socket, 'game:action', {
      action: { type: 'vote', targetId: target, voterId: players[2]!.playerId },
    });
    expect(res.ok).toBe(true);
    const again = await send(voter.socket, 'game:action', { action: { type: 'vote', targetId: players[2]!.playerId } });
    expect(again).toEqual({ ok: false, error: 'ALREADY_VOTED' });
    const third = await send(players[2]!.socket, 'game:action', { action: { type: 'vote', targetId: target } });
    expect(third.ok).toBe(true);
  });
});

// Ennek kell utolsónak lennie: kimeríti a 127.0.0.1 csatlakozási keretét.
describe('Socket.IO – szobakód-találgatás elleni védelem', () => {
  it('IP-nként korlátozza a sikertelen csatlakozási kísérleteket, új socketről is', async () => {
    const results: string[] = [];
    for (let i = 0; i < 25; i++) {
      const s = i % 5 === 0 ? await client() : sockets[sockets.length - 1]!;
      const res = await send(s, 'room:join', { code: 'QQQQQ', name: `Tipp${i}`, avatar: '🎩' });
      results.push(res.ok ? 'ok' : res.error);
    }
    expect(results.slice(0, 10).every((r) => r === 'ROOM_NOT_FOUND')).toBe(true);
    expect(results.slice(-5).every((r) => r === 'RATE_LIMITED')).toBe(true);
  });
});
