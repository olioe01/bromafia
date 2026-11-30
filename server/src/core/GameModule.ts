import type { GameId } from '@shared/constants/index';
import type { ErrorCode } from '@shared/events/index';
import type { ActionResult, GameEvent, RoomSettings, Team } from '@shared/types/index';
import type { ContentService } from '../services/ContentService';
import type { Rng } from '../utils/random';
import type { TimerManager } from './TimerManager';

export interface RoundPlayer {
  id: string;
  name: string;
  color: string;
}

/** Amit egy játékmód a forduló végén jelent – a pontozást a ScoreManager végzi. */
export interface RoundOutcome {
  winner: Team;
  impostorIds: string[];
  /** Lebuktatott impostorok. */
  caughtIds: string[];
  /** Szavazó → célpont (a végleges szavazási körből). */
  votes: Record<string, string>;
  /** Az impostor játékmód-specifikus győzelme (helyszín / szó kitalálása). */
  impostorSpecialWin: boolean;
  headline: string;
  details: string[];
  /** Pl. megszakított forduló: nincs pontozás. */
  noScore?: boolean;
}

export interface RoundContext {
  readonly players: readonly RoundPlayer[];
  readonly impostorIds: readonly string[];
  readonly settings: RoomSettings;
  readonly content: ContentService;
  readonly timers: TimerManager;
  readonly rng: Rng;
  /** A szoba által megjegyzett, nemrég használt tartalom-azonosítók (ismétlés elkerülése). */
  readonly recentContent: Set<string>;
  isConnected(playerId: string): boolean;
  isHost(playerId: string): boolean;
  /** Az állapot megváltozott → nézetek újraküldése. */
  update(): void;
  /** Publikus delta esemény (pl. rajz) – opcionálisan a küldő kihagyásával. */
  broadcast(event: GameEvent, exceptPlayerId?: string): void;
  /** Forduló vége. */
  finish(outcome: RoundOutcome): void;
}

export interface GameRound {
  start(): void;
  handleAction(playerId: string, action: unknown): ActionResult;
  getPhase(): { phase: string; endsAt: number | null };
  getPublicView(): unknown;
  getPrivateView(playerId: string): unknown;
  /** Játékos végleg kikerült (kirúgás / kilépés) a forduló közben. */
  onPlayerRemoved?(playerId: string): void;
  dispose(): void;
}

export interface GameModule {
  readonly id: GameId;
  readonly minPlayers: number;
  readonly maxPlayers: number;
  maxImpostors(playerCount: number): number;
  /** Indítás előtti ellenőrzés (pl. van-e elég engedélyezett tartalom). Hibakód vagy null. */
  validate?(settings: RoomSettings, content: ContentService): ErrorCode | null;
  createRound(ctx: RoundContext): GameRound;
}
