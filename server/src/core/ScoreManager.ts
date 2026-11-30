import type { Award, PlayerStats, ScoringConfig } from '@shared/types/index';
import type { RoundOutcome } from './GameModule';

const emptyStats = (): PlayerStats => ({
  points: 0,
  roundsPlayed: 0,
  impostorRounds: 0,
  impostorWins: 0,
  impostorPoints: 0,
  impostorSurvived: 0,
  votesReceivedAsImpostor: 0,
  votesReceived: 0,
  votesCast: 0,
  correctVotes: 0,
});

/** Pontok és statisztikák vezetése; a pontozási szabályok konfigurálhatók. */
export class ScoreManager {
  private readonly stats = new Map<string, PlayerStats>();

  constructor(private readonly scoring: ScoringConfig) {}

  private get(id: string): PlayerStats {
    let s = this.stats.get(id);
    if (!s) {
      s = emptyStats();
      this.stats.set(id, s);
    }
    return s;
  }

  ensurePlayers(ids: readonly string[]): void {
    for (const id of ids) this.get(id);
  }

  /** Egy forduló pontozása. Visszaadja a játékosonkénti pontváltozást. */
  applyRound(outcome: RoundOutcome, participants: readonly string[]): Record<string, number> {
    const deltas: Record<string, number> = Object.fromEntries(participants.map((id) => [id, 0]));
    if (outcome.noScore) return deltas;

    const impostors = new Set(outcome.impostorIds);
    const caught = new Set(outcome.caughtIds);
    const add = (id: string, pts: number) => {
      if (!(id in deltas)) return;
      deltas[id] = (deltas[id] ?? 0) + pts;
    };

    for (const id of participants) {
      const s = this.get(id);
      s.roundsPlayed++;
      if (impostors.has(id)) {
        s.impostorRounds++;
        if (outcome.winner === 'impostor') s.impostorWins++;
        if (!caught.has(id)) {
          s.impostorSurvived++;
          add(id, this.scoring.impostorSurvive);
        }
        if (outcome.impostorSpecialWin) add(id, this.scoring.impostorSpecialWin);
      } else if (outcome.winner === 'crew') {
        add(id, this.scoring.crewWin);
      }
    }

    for (const [voter, target] of Object.entries(outcome.votes)) {
      if (!participants.includes(voter)) continue;
      const vs = this.get(voter);
      vs.votesCast++;
      const ts = this.get(target);
      ts.votesReceived++;
      if (impostors.has(target)) {
        ts.votesReceivedAsImpostor++;
        if (!impostors.has(voter)) {
          vs.correctVotes++;
          add(voter, this.scoring.correctVote);
        }
      }
    }

    for (const [id, pts] of Object.entries(deltas)) {
      const s = this.get(id);
      s.points += pts;
      if (impostors.has(id)) s.impostorPoints += pts;
    }
    return deltas;
  }

  adjust(id: string, delta: number): void {
    this.get(id).points += delta;
  }

  scores(): Record<string, number> {
    return Object.fromEntries([...this.stats].map(([id, s]) => [id, s.points]));
  }

  allStats(): Record<string, PlayerStats> {
    return Object.fromEntries([...this.stats].map(([id, s]) => [id, { ...s }]));
  }

  /** Meccs végi díjak. Csak akkor jár díj, ha az érték pozitív. */
  awards(): Award[] {
    const entries = [...this.stats];
    const best = (
      id: Award['id'],
      value: (s: PlayerStats) => number,
      tiebreak: (s: PlayerStats) => number = () => 0,
    ): Award | null => {
      let winner: [string, PlayerStats] | null = null;
      for (const e of entries) {
        if (!winner) {
          winner = e;
          continue;
        }
        const [a, b] = [value(e[1]), value(winner[1])];
        if (a > b || (a === b && tiebreak(e[1]) > tiebreak(winner[1]))) winner = e;
      }
      if (!winner || value(winner[1]) <= 0) return null;
      return { id, playerId: winner[0], value: Math.round(value(winner[1]) * 100) / 100 };
    };

    return [
      best('champion', (s) => s.points, (s) => s.correctVotes),
      best('bestImpostor', (s) => s.impostorPoints, (s) => s.impostorWins),
      best(
        'bestDetective',
        (s) => (s.votesCast > 0 ? s.correctVotes / s.votesCast : 0),
        (s) => s.correctVotes,
      ),
      best('bestBluffer', (s) => s.impostorSurvived, (s) => -s.votesReceivedAsImpostor),
      best('mostAccused', (s) => s.votesReceived),
      best('mostCorrectVotes', (s) => s.correctVotes),
    ].filter((a): a is Award => a !== null);
  }
}
