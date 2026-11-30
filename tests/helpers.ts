import { fileURLToPath } from 'node:url';
import type { GameEvent, RoomSettings } from '@shared/types/index';
import { defaultSettings } from '../server/src/config/defaults';
import type { RoundContext, RoundOutcome, RoundPlayer } from '../server/src/core/GameModule';
import { Room, type Transport } from '../server/src/core/Room';
import { RoomManager } from '../server/src/core/RoomManager';
import { TimerManager } from '../server/src/core/TimerManager';
import { createGameRegistry } from '../server/src/games/index';
import { ContentService } from '../server/src/services/ContentService';
import { seededRng } from '../server/src/utils/random';

export const CONTENT_DIR = fileURLToPath(new URL('../content', import.meta.url));
export const content = new ContentService(CONTENT_DIR);

export function testSettings(patch: Partial<RoomSettings> = {}): RoomSettings {
  return { ...defaultSettings(content.packSummaries().map((p) => p.id)), ...patch };
}

export interface Sent {
  target: string;
  event: string;
  payload: unknown;
}

/** Memóriás transport: minden kimenő üzenetet rögzít. */
export function memoryTransport() {
  const sent: Sent[] = [];
  const disconnected: string[] = [];
  const transport: Transport = {
    toSocket: (id, event, payload) => void sent.push({ target: `socket:${id}`, event, payload }),
    toRoom: (code, event, payload) => void sent.push({ target: `room:${code}`, event, payload }),
    toDisplays: (code, event, payload) => void sent.push({ target: `display:${code}`, event, payload }),
    disconnect: (id) => void disconnected.push(id),
  };
  return { transport, sent, disconnected };
}

export function makeRoomManager(seed = 42) {
  const mem = memoryTransport();
  const manager = new RoomManager({
    registry: createGameRegistry(),
    content,
    rng: seededRng(seed),
    transport: mem.transport,
    devMode: false,
    defaultSettings: () => testSettings(),
  });
  return { manager, ...mem };
}

/** Szoba N csatlakoztatott játékossal. */
export function roomWithPlayers(n: number, seed = 42) {
  const env = makeRoomManager(seed);
  const { room, player: host } = env.manager.create('Host', '🎩');
  room.connect(host.id, 'sock-0');
  const players = [host];
  for (let i = 1; i < n; i++) {
    const p = room.join(`Player${i}`, '🦊');
    room.connect(p.id, `sock-${i}`);
    players.push(p);
  }
  return { ...env, room, players, host };
}

export const flush = () => new Promise<void>((r) => queueMicrotask(r));

/** Közvetlen modul-teszteléshez: kézzel épített RoundContext. */
export function makeRoundContext(opts: {
  playerCount: number;
  impostorIndexes?: number[];
  settings?: RoomSettings;
  seed?: number;
  hostIndex?: number;
}) {
  const players: RoundPlayer[] = Array.from({ length: opts.playerCount }, (_, i) => ({
    id: `p${i}`,
    name: `P${i}`,
    color: '#ff0000',
  }));
  const impostorIds = (opts.impostorIndexes ?? [1]).map((i) => `p${i}`);
  const result: { outcome: RoundOutcome | null; updates: number; events: { event: GameEvent; except?: string }[] } = {
    outcome: null,
    updates: 0,
    events: [],
  };
  const timers = new TimerManager();
  const connected = new Set(players.map((p) => p.id));
  const ctx: RoundContext = {
    players,
    impostorIds,
    settings: opts.settings ?? testSettings(),
    content,
    timers,
    rng: seededRng(opts.seed ?? 7),
    recentContent: new Set(),
    isConnected: (id) => connected.has(id),
    isHost: (id) => id === `p${opts.hostIndex ?? 0}`,
    update: () => void result.updates++,
    broadcast: (event, except) => void result.events.push({ event, except }),
    finish: (o) => {
      result.outcome = o;
    },
  };
  return { ctx, result, players, impostorIds, timers, connected };
}

export type { Room };
