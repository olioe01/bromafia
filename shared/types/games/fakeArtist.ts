import type { VotingView } from '../game';

export type FakeArtistPhase =
  | 'reveal'
  | 'drawing'
  | 'discussion'
  | 'voting'
  | 'revote'
  | 'impostorGuess'
  | 'result';

export interface Stroke {
  id: string;
  playerId: string;
  color: string;
  points: [number, number][];
}

export interface FakeArtistPublic {
  category: string;
  turnOrder: string[];
  turnIndex: number;
  totalTurns: number;
  currentDrawerId: string | null;
  strokes: Stroke[];
  readyIds: string[];
  voting: VotingView | null;
  accusedId: string | null;
  result: FakeArtistResultInfo | null;
}

export interface FakeArtistResultInfo {
  word: string;
  category: string;
  impostorIds: string[];
  accusedId: string | null;
  impostorGuess: string | null;
  guessCorrect: boolean;
  reason: 'notCaught' | 'tie' | 'guessCorrect' | 'guessWrong' | 'aborted';
}

export type FakeArtistPrivate =
  | { role: 'crew'; category: string; word: string }
  | { role: 'impostor'; category: string };

export type FakeArtistAction =
  | { type: 'ready' }
  | { type: 'stroke'; strokeId: string; points: [number, number][]; done: boolean }
  | { type: 'vote'; targetId: string }
  | { type: 'guessWord'; word: string }
  | { type: 'hostSkipTurn' };
