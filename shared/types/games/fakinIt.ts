import type { VotingView } from '../game';
import type { FakinItTaskType } from '../room';

export type FakinItPhase = 'prompt' | 'countdown' | 'action' | 'explain' | 'voting' | 'revote' | 'result';

export interface FakinItPublic {
  taskIndex: number;
  totalTasks: number;
  taskType: FakinItTaskType;
  skipsLeft: number;
  /** TEXT feladatnál a beküldők (csak azonosítók, tartalom nélkül). */
  submittedIds: string[];
  /** Csak az `explain` fázistól: a normál játékosok kérdése. */
  revealedPrompt: string | null;
  /** Csak az `explain` fázistól, TEXT feladatnál. */
  answers: { playerId: string; text: string }[] | null;
  readyIds: string[];
  voting: VotingView | null;
  result: FakinItResultInfo | null;
}

export interface FakinItResultInfo {
  impostorIds: string[];
  accusedId: string | null;
  reason: 'caught' | 'wrongAccusation' | 'tie' | 'aborted';
  prompts: string[];
}

/**
 * Az impostor és a normál játékos AZONOS szerkezetű kártyát kap
 * (cím + szöveg), hogy a képernyő ne árulkodjon.
 */
export interface FakinItPrivate {
  isImpostor: boolean;
  cardTitle: string;
  cardText: string;
  myAnswer: string | null;
}

export type FakinItAction =
  | { type: 'skip' }
  | { type: 'answer'; text: string }
  | { type: 'ready' }
  | { type: 'vote'; targetId: string };
