import type { ContentLevel, GameId } from '../constants/index';

export interface PublicPlayer {
  id: string;
  name: string;
  avatar: string;
  color: string;
  isHost: boolean;
  ready: boolean;
  connected: boolean;
}

export interface ScoringConfig {
  /** Impostor, akit nem buktattak le. */
  impostorSurvive: number;
  /** Impostor játékmód-specifikus győzelme (kitalálta a helyszínt / szót). */
  impostorSpecialWin: number;
  /** Szavazat egy valódi impostorra. */
  correctVote: number;
  /** Minden nem-impostor, ha a csapat nyer. */
  crewWin: number;
}

export interface SpyfallOptions {
  /** Kapjanak-e a normál játékosok szerepet is a helyszín mellé. */
  showRoles: boolean;
  /** Kérdezési szakasz hossza mp-ben. */
  questioningSec: number;
}

export interface FakeArtistOptions {
  turnsPerPlayer: number;
  turnTimeSec: number;
  discussionSec: number;
}

export const FAKIN_IT_TASK_TYPES = ['HAND_UP', 'POINT', 'NUMBER', 'FACE', 'TEXT'] as const;
export type FakinItTaskType = (typeof FAKIN_IT_TASK_TYPES)[number];

export interface FakinItOptions {
  tasksPerRound: number;
  taskTypes: FakinItTaskType[];
  /** Használt kérdéscsomagok azonosítói. */
  packs: string[];
  explainSec: number;
  textAnswerSec: number;
}

export interface GameOptions {
  spyfall: SpyfallOptions;
  'fake-artist': FakeArtistOptions;
  'fakin-it': FakinItOptions;
}

export type MatchMode = 'quick' | 'championship';

export interface RoomSettings {
  mode: MatchMode;
  /** Quick Play játékmód. */
  quickGame: GameId;
  /** Fordulók száma (quick play-ben is). */
  rounds: number;
  /** Bajnokságban használt játékmódok. */
  championshipGames: GameId[];
  impostorCount: number;
  /** 18+ tartalom engedélyezése (SPICY / BRUTAL csomagok). */
  adultContent: boolean;
  /** A legdurvább engedett tartalmi szint. */
  maxContentLevel: ContentLevel;
  /** Opcionális ivós mód (sosem kötelező; helyettesíthető). */
  drinkingMode: boolean;
  /** Fordulónként új impostor (alapból igen). */
  rotateImpostors: boolean;
  scoring: ScoringConfig;
  games: GameOptions;
}

export type RoomStatus = 'lobby' | 'match';

export interface RoomView {
  code: string;
  hostId: string | null;
  players: PublicPlayer[];
  settings: RoomSettings;
  locked: boolean;
  status: RoomStatus;
  devMode: boolean;
}

export interface ServerInfo {
  /** Tunnel vagy beállított publikus URL (ha van). */
  publicUrl: string | null;
  /** Helyi hálózati URL-ek (LAN IP-k). */
  lanUrls: string[];
  tunnelMode: 'off' | 'quick' | 'named';
  tunnelStatus: 'off' | 'starting' | 'online' | 'error';
  devMode: boolean;
  enabledGames: GameId[];
  packs: PackSummary[];
}

export interface PackSummary {
  id: string;
  name: string;
  level: ContentLevel;
  questionCount: number;
  custom: boolean;
}
