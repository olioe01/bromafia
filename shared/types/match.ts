import type { GameId } from '../constants/index';

export type Team = 'crew' | 'impostor';

export interface RoundResultView {
  roundIndex: number;
  gameId: GameId;
  winner: Team;
  impostorIds: string[];
  caughtIds: string[];
  /** Szavazó → akire szavazott (a forduló végén nyilvános). */
  votes: Record<string, string>;
  headline: string;
  details: string[];
  scoreDeltas: Record<string, number>;
  /** Ivós mód: akiknek büntetést kell választaniuk. */
  penaltyPlayerIds: string[];
}

export type PenaltyChoice = 'sip' | 'soft' | 'points' | 'challenge';

export interface PenaltyView {
  playerId: string;
  choice: PenaltyChoice | null;
  challenge: string | null;
}

export type AwardId =
  | 'champion'
  | 'bestImpostor'
  | 'bestDetective'
  | 'bestBluffer'
  | 'mostAccused'
  | 'mostCorrectVotes';

export interface Award {
  id: AwardId;
  playerId: string;
  value: number;
}

export interface PlayerStats {
  points: number;
  roundsPlayed: number;
  impostorRounds: number;
  impostorWins: number;
  impostorPoints: number;
  /** Impostorként hányszor úszta meg, hogy ő kapja a legtöbb szavazatot. */
  impostorSurvived: number;
  /** Impostorként kapott szavazatok összesen. */
  votesReceivedAsImpostor: number;
  votesReceived: number;
  votesCast: number;
  correctVotes: number;
}

export type MatchStatus = 'round' | 'roundResult' | 'finished';

export interface MatchView {
  status: MatchStatus;
  mode: 'quick' | 'championship';
  roundIndex: number;
  totalRounds: number;
  gameId: GameId;
  scores: Record<string, number>;
  lastResult: RoundResultView | null;
  penalties: PenaltyView[];
  awards: Award[];
  stats: Record<string, PlayerStats>;
}
