import {
  HOST_GRACE_MS,
  LOBBY_DISCONNECT_REMOVE_MS,
  MAX_PLAYERS,
} from '@shared/constants/index';
import type { ServerToClientEvents } from '@shared/events/index';
import type { ActionResult, PenaltyChoice, RoomSettings, RoomStatus, RoomView } from '@shared/types/index';
import type { ContentService } from '../services/ContentService';
import { assert, GameError } from '../utils/errors';
import type { Rng } from '../utils/random';
import { GameManager } from './GameManager';
import type { GameRegistry } from './GameRegistry';
import { type Player, PlayerManager } from './PlayerManager';
import { TimerManager } from './TimerManager';

type EventName = keyof ServerToClientEvents;
type EventArg<E extends EventName> = Parameters<ServerToClientEvents[E]>[0];

/** A core és a hálózati réteg közötti határ – a tesztek memóriás változatot használnak. */
export interface Transport {
  toSocket<E extends EventName>(socketId: string, event: E, payload: EventArg<E>): void;
  toRoom<E extends EventName>(code: string, event: E, payload: EventArg<E>, exceptSocketId?: string): void;
  toDisplays<E extends EventName>(code: string, event: E, payload: EventArg<E>): void;
  disconnect(socketId: string): void;
}

export interface RoomDeps {
  registry: GameRegistry;
  content: ContentService;
  rng: Rng;
  transport: Transport;
  devMode: boolean;
  defaultSettings: () => RoomSettings;
}

/** Egy szoba: lobby, játékosok, host-jogok és az aktuális meccs. */
export class Room {
  readonly players = new PlayerManager();
  private settingsValue: RoomSettings;
  private lockedValue = false;
  private match: GameManager | null = null;
  private readonly timers = new TimerManager();
  private syncScheduled = false;
  lastActivity = Date.now();

  constructor(
    readonly code: string,
    private readonly deps: RoomDeps,
  ) {
    this.settingsValue = deps.defaultSettings();
  }

  get status(): RoomStatus {
    return this.match ? 'match' : 'lobby';
  }

  get settings(): RoomSettings {
    return this.settingsValue;
  }

  get currentMatch(): GameManager | null {
    return this.match;
  }

  get isEmpty(): boolean {
    return this.players.count === 0;
  }

  get hasConnectedPlayers(): boolean {
    return this.players.connected().length > 0;
  }

  /**
   * Host biztosítása: ha nincs host, azonnal lesz. Ha a host csak lecsatlakozott, a türelmi idő
   * alatt megtartja a jogát – csak utána száll át a következő aktív játékosra.
   */
  private refreshHost(): void {
    if (this.timers.has('hostGrace')) this.players.ensureHost(false);
    else this.players.ensureHost(true);
  }

  private touch(): void {
    this.lastActivity = Date.now();
  }

  private requireHost(playerId: string): void {
    assert(this.players.hostId === playerId, 'NOT_HOST');
  }

  view(): RoomView {
    return {
      code: this.code,
      hostId: this.players.hostId,
      players: this.players.toPublic(),
      settings: this.settingsValue,
      locked: this.lockedValue,
      status: this.status,
      devMode: this.deps.devMode,
    };
  }

  // ---- Csatlakozás ----

  join(name: string, avatar: string): Player {
    assert(!this.match, 'MATCH_IN_PROGRESS');
    assert(!this.lockedValue, 'ROOM_LOCKED');
    assert(this.players.count < MAX_PLAYERS, 'ROOM_FULL');
    assert(!this.players.isNameTaken(name), 'NAME_TAKEN');
    this.touch();
    const player = this.players.add(name, avatar);
    this.scheduleSync();
    return player;
  }

  resume(playerId: string, token: string): Player {
    const player = this.players.verifyToken(playerId, token);
    if (!player) throw new GameError('INVALID_TOKEN');
    return player;
  }

  /** Socket hozzárendelése (új csatlakozás vagy újracsatlakozás). A régi socket lecsatlakozik. */
  connect(playerId: string, socketId: string): void {
    const p = this.players.get(playerId);
    if (!p) return;
    if (p.socketId && p.socketId !== socketId) this.deps.transport.disconnect(p.socketId);
    this.players.attach(playerId, socketId);
    this.timers.clear(`remove:${playerId}`);
    if (this.players.hostId === playerId) this.timers.clear('hostGrace');
    this.refreshHost();
    this.touch();
    this.syncNow();
  }

  disconnect(playerId: string, socketId: string): void {
    const p = this.players.get(playerId);
    if (!p || p.socketId !== socketId) return;
    this.players.detach(playerId);
    this.touch();
    if (this.players.hostId === playerId) {
      this.timers.set('hostGrace', HOST_GRACE_MS, () => {
        if (this.players.ensureHost(true)) this.scheduleSync();
      });
    }
    if (!this.match) {
      this.timers.set(`remove:${playerId}`, LOBBY_DISCONNECT_REMOVE_MS, () => {
        if (!this.match && !this.players.isConnected(playerId)) this.removePlayer(playerId);
      });
    }
    this.scheduleSync();
  }

  leave(playerId: string): void {
    this.removePlayer(playerId);
  }

  kick(byId: string, targetId: string): void {
    this.requireHost(byId);
    assert(byId !== targetId, 'NOT_ALLOWED');
    const target = this.players.get(targetId);
    assert(target, 'PLAYER_NOT_FOUND');
    if (target.socketId) {
      this.deps.transport.toSocket(target.socketId, 'room:kicked', { reason: 'kicked' });
      this.deps.transport.disconnect(target.socketId);
    }
    this.removePlayer(targetId);
  }

  private removePlayer(playerId: string): void {
    if (!this.players.get(playerId)) return;
    this.timers.clear(`remove:${playerId}`);
    this.players.remove(playerId);
    this.match?.removePlayer(playerId);
    this.refreshHost();
    this.scheduleSync();
  }

  // ---- Lobby ----

  setReady(playerId: string, ready: boolean): void {
    const p = this.players.get(playerId);
    assert(p, 'PLAYER_NOT_FOUND');
    p.ready = ready;
    this.scheduleSync();
  }

  setProfile(playerId: string, name: string, avatar: string): void {
    assert(!this.match, 'MATCH_IN_PROGRESS');
    const p = this.players.get(playerId);
    assert(p, 'PLAYER_NOT_FOUND');
    assert(!this.players.isNameTaken(name, playerId), 'NAME_TAKEN');
    p.name = name;
    p.avatar = avatar;
    this.scheduleSync();
  }

  updateSettings(byId: string, settings: RoomSettings): void {
    this.requireHost(byId);
    assert(!this.match, 'MATCH_IN_PROGRESS');
    const known = this.deps.content.packSummaries().map((p) => p.id);
    const packs = settings.games['fakin-it'].packs.filter((id) => known.includes(id));
    this.settingsValue = {
      ...settings,
      games: { ...settings.games, 'fakin-it': { ...settings.games['fakin-it'], packs: packs.length ? packs : known.slice(0, 1) } },
    };
    this.scheduleSync();
  }

  transferHost(byId: string, targetId: string): void {
    this.requireHost(byId);
    assert(this.players.setHost(targetId), 'PLAYER_NOT_FOUND');
    this.scheduleSync();
  }

  setLocked(byId: string, locked: boolean): void {
    this.requireHost(byId);
    this.lockedValue = locked;
    this.scheduleSync();
  }

  // ---- Meccs ----

  startMatch(byId: string): void {
    this.requireHost(byId);
    assert(!this.match, 'MATCH_IN_PROGRESS');
    const minPlayers = Math.min(...this.deps.registry.list().map((m) => m.minPlayers));
    assert(this.players.count >= minPlayers, 'NOT_ENOUGH_PLAYERS');
    for (const t of this.players.ids()) this.timers.clear(`remove:${t}`);
    const gm = new GameManager({
      settings: structuredClone(this.settingsValue),
      registry: this.deps.registry,
      content: this.deps.content,
      rng: this.deps.rng,
      host: {
        players: () =>
          this.players.list().map((p) => ({ id: p.id, name: p.name, color: p.color })),
        isConnected: (id) => this.players.isConnected(id),
        isHost: (id) => this.players.hostId === id,
        changed: () => this.scheduleSync(),
        gameEvent: (event, except) => {
          const exceptSocket = except ? (this.players.get(except)?.socketId ?? undefined) : undefined;
          this.deps.transport.toRoom(this.code, 'game:event', event, exceptSocket);
        },
      },
    });
    this.match = gm;
    try {
      gm.start();
    } catch (err) {
      gm.dispose();
      this.match = null;
      throw err;
    }
    this.touch();
    this.scheduleSync();
  }

  nextRound(byId: string): void {
    this.requireHost(byId);
    assert(this.match, 'NO_MATCH');
    this.match.next();
  }

  endMatch(byId: string): void {
    this.requireHost(byId);
    assert(this.match, 'NO_MATCH');
    this.match.dispose();
    this.match = null;
    for (const p of this.players.list()) {
      p.ready = false;
      if (!p.socketId) this.disconnectCleanup(p.id);
    }
    this.syncNow();
  }

  private disconnectCleanup(playerId: string): void {
    this.timers.set(`remove:${playerId}`, LOBBY_DISCONNECT_REMOVE_MS, () => {
      if (!this.match && !this.players.isConnected(playerId)) this.removePlayer(playerId);
    });
  }

  choosePenalty(playerId: string, choice: PenaltyChoice): void {
    assert(this.match, 'NO_MATCH');
    this.match.choosePenalty(playerId, choice);
  }

  gameAction(playerId: string, action: unknown): ActionResult {
    if (!this.match) return { ok: false, error: 'NO_MATCH' };
    this.touch();
    return this.match.handleAction(playerId, action);
  }

  // ---- Szinkronizálás ----

  /** Több egymás utáni változást egyetlen kiküldésbe von össze. */
  scheduleSync(): void {
    if (this.syncScheduled) return;
    this.syncScheduled = true;
    queueMicrotask(() => {
      this.syncScheduled = false;
      this.syncNow();
    });
  }

  syncNow(): void {
    const t = this.deps.transport;
    t.toRoom(this.code, 'room:state', this.view());
    t.toRoom(this.code, 'match:state', this.match?.matchView() ?? null);
    for (const p of this.players.list()) {
      if (p.socketId) t.toSocket(p.socketId, 'game:state', this.match?.gameMessage(p.id) ?? null);
    }
    t.toDisplays(this.code, 'game:state', this.match?.gameMessage(null) ?? null);
  }

  /** Új néző (TV) kapja meg az aktuális állapotot. */
  syncDisplay(socketId: string): void {
    const t = this.deps.transport;
    t.toSocket(socketId, 'room:state', this.view());
    t.toSocket(socketId, 'match:state', this.match?.matchView() ?? null);
    t.toSocket(socketId, 'game:state', this.match?.gameMessage(null) ?? null);
  }

  close(): void {
    for (const p of this.players.list()) {
      if (p.socketId) this.deps.transport.toSocket(p.socketId, 'room:kicked', { reason: 'closed' });
    }
    this.match?.dispose();
    this.timers.dispose();
  }
}
