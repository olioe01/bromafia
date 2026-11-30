import { timingSafeEqual } from 'node:crypto';
import { PLAYER_COLORS } from '@shared/constants/index';
import type { PublicPlayer } from '@shared/types/index';
import { newId, newToken } from '../utils/random';

export interface Player {
  id: string;
  name: string;
  avatar: string;
  color: string;
  token: string;
  socketId: string | null;
  ready: boolean;
  joinedAt: number;
  disconnectedAt: number | null;
}

/** Játékosok, reconnect tokenek, színek és a host kezelése. */
export class PlayerManager {
  private readonly players = new Map<string, Player>();
  private hostIdValue: string | null = null;
  private joinCounter = 0;

  get hostId(): string | null {
    return this.hostIdValue;
  }

  get count(): number {
    return this.players.size;
  }

  list(): Player[] {
    return [...this.players.values()].sort((a, b) => a.joinedAt - b.joinedAt);
  }

  ids(): string[] {
    return this.list().map((p) => p.id);
  }

  connected(): Player[] {
    return this.list().filter((p) => p.socketId !== null);
  }

  get(id: string): Player | undefined {
    return this.players.get(id);
  }

  isNameTaken(name: string, exceptId?: string): boolean {
    const n = name.toLocaleLowerCase('hu');
    return this.list().some((p) => p.id !== exceptId && p.name.toLocaleLowerCase('hu') === n);
  }

  add(name: string, avatar: string): Player {
    const used = new Set(this.list().map((p) => p.color));
    const color = PLAYER_COLORS.find((c) => !used.has(c)) ?? PLAYER_COLORS[this.players.size % PLAYER_COLORS.length]!;
    const player: Player = {
      id: newId(),
      name,
      avatar,
      color,
      token: newToken(),
      socketId: null,
      ready: false,
      joinedAt: ++this.joinCounter,
      disconnectedAt: null,
    };
    this.players.set(player.id, player);
    if (!this.hostIdValue) this.hostIdValue = player.id;
    return player;
  }

  remove(id: string): Player | undefined {
    const p = this.players.get(id);
    if (!p) return undefined;
    this.players.delete(id);
    if (this.hostIdValue === id) {
      this.hostIdValue = null;
      this.ensureHost();
    }
    return p;
  }

  /** Időzítés-biztos token-ellenőrzés. */
  verifyToken(id: string, token: string): Player | undefined {
    const p = this.players.get(id);
    if (!p) return undefined;
    const a = Buffer.from(p.token);
    const b = Buffer.from(token);
    if (a.length !== b.length || !timingSafeEqual(a, b)) return undefined;
    return p;
  }

  attach(id: string, socketId: string): void {
    const p = this.players.get(id);
    if (!p) return;
    p.socketId = socketId;
    p.disconnectedAt = null;
  }

  detach(id: string): void {
    const p = this.players.get(id);
    if (!p) return;
    p.socketId = null;
    p.disconnectedAt = Date.now();
  }

  isConnected(id: string): boolean {
    return this.players.get(id)?.socketId != null;
  }

  setHost(id: string): boolean {
    if (!this.players.has(id)) return false;
    this.hostIdValue = id;
    return true;
  }

  /** Ha nincs (aktív) host, a legrégebben csatlakozott aktív játékos lesz az. */
  ensureHost(requireConnected = false): boolean {
    const current = this.hostIdValue ? this.players.get(this.hostIdValue) : undefined;
    if (current && (!requireConnected || current.socketId)) return false;
    const next = this.connected()[0] ?? (requireConnected ? undefined : this.list()[0]);
    if (!next || next.id === this.hostIdValue) return false;
    this.hostIdValue = next.id;
    return true;
  }

  toPublic(): PublicPlayer[] {
    return this.list().map((p) => ({
      id: p.id,
      name: p.name,
      avatar: p.avatar,
      color: p.color,
      isHost: p.id === this.hostIdValue,
      ready: p.ready,
      connected: p.socketId !== null,
    }));
  }
}
