import { EMPTY_ROOM_TTL_MS, ROOM_CODE_ALPHABET, ROOM_CODE_LENGTH } from '@shared/constants/index';
import { GameError } from '../utils/errors';
import type { Player } from './PlayerManager';
import { Room, type RoomDeps } from './Room';

/** Szobák létrehozása, keresése és takarítása. */
export class RoomManager {
  private readonly rooms = new Map<string, Room>();
  private cleanupHandle: ReturnType<typeof setInterval> | null = null;

  constructor(private readonly deps: RoomDeps) {}

  /** Kriptográfiailag biztonságos, félreérthetetlen karakterekből álló szobakód. */
  generateCode(): string {
    for (let attempt = 0; attempt < 100; attempt++) {
      let code = '';
      for (let i = 0; i < ROOM_CODE_LENGTH; i++) {
        code += ROOM_CODE_ALPHABET[this.deps.rng.int(ROOM_CODE_ALPHABET.length)];
      }
      if (!this.rooms.has(code)) return code;
    }
    throw new GameError('INTERNAL');
  }

  create(hostName: string, avatar: string): { room: Room; player: Player } {
    const room = new Room(this.generateCode(), this.deps);
    this.rooms.set(room.code, room);
    const player = room.join(hostName, avatar);
    return { room, player };
  }

  get(code: string): Room | undefined {
    return this.rooms.get(code.toUpperCase());
  }

  require(code: string): Room {
    const room = this.get(code);
    if (!room) throw new GameError('ROOM_NOT_FOUND');
    return room;
  }

  get size(): number {
    return this.rooms.size;
  }

  all(): Room[] {
    return [...this.rooms.values()];
  }

  delete(code: string): void {
    const room = this.rooms.get(code);
    if (!room) return;
    room.close();
    this.rooms.delete(code);
  }

  /** Üres vagy régóta elhagyott szobák törlése. */
  cleanup(now = Date.now()): void {
    for (const room of this.rooms.values()) {
      if (room.isEmpty || (!room.hasConnectedPlayers && now - room.lastActivity > EMPTY_ROOM_TTL_MS)) {
        this.delete(room.code);
      }
    }
  }

  startCleanup(intervalMs = 60_000): void {
    this.cleanupHandle ??= setInterval(() => this.cleanup(), intervalMs);
    this.cleanupHandle.unref?.();
  }

  dispose(): void {
    if (this.cleanupHandle) clearInterval(this.cleanupHandle);
    for (const code of [...this.rooms.keys()]) this.delete(code);
  }
}
