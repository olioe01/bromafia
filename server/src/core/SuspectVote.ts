import type { VotingView } from '@shared/types/index';
import { type CastResult, type VoteTally, VotingManager } from './VotingManager';

export interface SuspectVoteResult {
  /** A lebuktatott játékos, vagy null (döntetlen az újraszavazás után is / senki nem szavazott). */
  accusedId: string | null;
  votes: Record<string, string>;
  tally: VoteTally;
  wasRevote: boolean;
}

export interface SuspectVoteOptions {
  voters: string[];
  candidates: string[];
  onComplete: (result: SuspectVoteResult) => void;
  /** Döntetlen esetén egyszer újraszavazás indul a holtversenyben lévők között. */
  onRevote: () => void;
}

/** Gyanúsított-szavazás döntetlenkezeléssel – mindhárom játékmód ezt használja. */
export class SuspectVote {
  private manager: VotingManager;
  private revote = false;
  private done = false;

  constructor(private readonly opts: SuspectVoteOptions) {
    this.manager = new VotingManager(opts.voters, opts.candidates);
  }

  get isRevote(): boolean {
    return this.revote;
  }

  get finished(): boolean {
    return this.done;
  }

  cast(voterId: string, targetId: string): CastResult {
    if (this.done) return { ok: false, error: 'WRONG_PHASE' };
    const res = this.manager.cast(voterId, targetId);
    if (res.ok && this.manager.allVoted) this.resolve();
    return res;
  }

  removePlayer(playerId: string): void {
    if (this.done) return;
    this.manager.removePlayer(playerId);
    if (this.manager.eligibleCount > 0 && this.manager.allVoted) this.resolve();
  }

  /** Lezárás (mindenki szavazott vagy lejárt az idő). */
  resolve(): void {
    if (this.done) return;
    const tally = this.manager.tally();
    if (tally.isTie && !this.revote) {
      this.revote = true;
      this.manager = new VotingManager(this.manager.voterIds, tally.top);
      this.opts.onRevote();
      return;
    }
    this.done = true;
    this.opts.onComplete({
      accusedId: tally.winner,
      votes: this.manager.getVotes(),
      tally,
      wasRevote: this.revote,
    });
  }

  view(): VotingView {
    return {
      candidates: this.manager.candidates,
      votedPlayerIds: this.manager.votedIds,
      eligibleCount: this.manager.eligibleCount,
      isRevote: this.revote,
    };
  }
}
