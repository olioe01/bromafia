import type { GameId } from '../constants/index';

/** Szavazási állapot – minden szavazós fázisban azonos szerkezetű. */
export interface VotingView {
  candidates: string[];
  votedPlayerIds: string[];
  eligibleCount: number;
  isRevote: boolean;
}

/** Amit egy játékos (vagy a TV) egy játékmódról kap. */
export interface GameStateMessage<TPublic = unknown, TPrivate = unknown> {
  gameId: GameId;
  phase: string;
  /** Szerveridő (ms) – a kliens a szinkronizált órával számol vissza. */
  phaseEndsAt: number | null;
  public: TPublic;
  /** null a TV / néző számára. */
  private: TPrivate | null;
}

/** Folyamatos (delta) események, pl. rajzvonal-pontok. */
export type GameEvent =
  | { type: 'stroke'; playerId: string; strokeId: string; color: string; points: [number, number][]; done: boolean };

export type ActionResult = { ok: true } | { ok: false; error: string };
