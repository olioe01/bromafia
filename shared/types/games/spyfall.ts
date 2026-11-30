import type { VotingView } from '../game';

export type SpyfallPhase = 'reveal' | 'questioning' | 'voting' | 'revote' | 'result';

export interface SpyfallPublic {
  locations: { id: string; name: string }[];
  suggestions: string[];
  askerId: string | null;
  targetId: string | null;
  /** Aki az aktuális kérdezőt kérdezte – őt nem lehet "visszakérdezni". */
  previousAskerId: string | null;
  questionCount: number;
  voteRequestIds: string[];
  voteRequestThreshold: number;
  readyIds: string[];
  voting: VotingView | null;
  result: SpyfallResultInfo | null;
}

export interface SpyfallResultInfo {
  locationName: string;
  impostorIds: string[];
  accusedId: string | null;
  impostorGuess: { playerId: string; locationName: string; correct: boolean } | null;
  reason: 'caught' | 'wrongAccusation' | 'tie' | 'guessCorrect' | 'guessWrong' | 'aborted';
}

export type SpyfallPrivate =
  | { role: 'crew'; locationId: string; locationName: string; roleName: string | null }
  | { role: 'impostor'; canGuess: boolean };

export type SpyfallAction =
  | { type: 'ready' }
  | { type: 'ask'; targetId: string }
  | { type: 'answered' }
  | { type: 'requestVote' }
  | { type: 'guess'; locationId: string }
  | { type: 'vote'; targetId: string }
  | { type: 'hostSkipAsker' };
