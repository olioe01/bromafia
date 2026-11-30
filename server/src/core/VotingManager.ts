import type { ErrorCode } from '@shared/events/index';

export interface VoteTally {
  counts: Record<string, number>;
  /** A legtöbb szavazatot kapott jelölt(ek). */
  top: string[];
  isTie: boolean;
  /** Egyértelmű győztes, ha van (és kapott legalább egy szavazatot). */
  winner: string | null;
}

export type CastResult = { ok: true } | { ok: false; error: ErrorCode };

/**
 * Titkos szavazás egy fázisra: jogosult szavazók, érvényes jelöltek,
 * fejenként egyetlen, visszavonhatatlan szavazat, önmagára nem lehet szavazni.
 */
export class VotingManager {
  private readonly votes = new Map<string, string>();
  private readonly voters: Set<string>;
  private readonly candidateSet: Set<string>;

  constructor(voters: readonly string[], candidates: readonly string[]) {
    this.voters = new Set(voters);
    this.candidateSet = new Set(candidates);
  }

  get candidates(): string[] {
    return [...this.candidateSet];
  }

  get voterIds(): string[] {
    return [...this.voters];
  }

  get eligibleCount(): number {
    return this.voters.size;
  }

  cast(voterId: string, targetId: string): CastResult {
    if (!this.voters.has(voterId)) return { ok: false, error: 'NOT_ALLOWED' };
    if (this.votes.has(voterId)) return { ok: false, error: 'ALREADY_VOTED' };
    if (!this.candidateSet.has(targetId) || targetId === voterId) {
      return { ok: false, error: 'INVALID_TARGET' };
    }
    this.votes.set(voterId, targetId);
    return { ok: true };
  }

  hasVoted(voterId: string): boolean {
    return this.votes.has(voterId);
  }

  /** Kilépett / kirúgott játékos eltávolítása a szavazók és jelöltek közül. */
  removePlayer(playerId: string): void {
    this.voters.delete(playerId);
    this.candidateSet.delete(playerId);
    this.votes.delete(playerId);
    for (const [voter, target] of this.votes) if (target === playerId) this.votes.delete(voter);
  }

  get votedIds(): string[] {
    return [...this.votes.keys()];
  }

  get allVoted(): boolean {
    return this.votes.size >= this.voters.size;
  }

  getVotes(): Record<string, string> {
    return Object.fromEntries(this.votes);
  }

  tally(): VoteTally {
    const counts: Record<string, number> = {};
    for (const target of this.votes.values()) counts[target] = (counts[target] ?? 0) + 1;
    const max = Math.max(0, ...Object.values(counts));
    const top = max === 0 ? [] : Object.keys(counts).filter((id) => counts[id] === max);
    const isTie = top.length > 1;
    return { counts, top, isTie, winner: top.length === 1 ? (top[0] ?? null) : null };
  }
}
