import { z } from 'zod';
import type {
  ActionResult,
  SpyfallLocation,
  SpyfallPhase,
  SpyfallPrivate,
  SpyfallPublic,
  SpyfallResultInfo,
} from '@shared/types/index';
import type { GameRound, RoundContext, RoundOutcome } from '../../core/GameModule';
import { PhaseManager, type TransitionTable } from '../../core/PhaseManager';
import { ReadyTracker } from '../../core/ReadyTracker';
import { SuspectVote, type SuspectVoteResult } from '../../core/SuspectVote';
import { messages } from '../../i18n/hu';
import { assert } from '../../utils/errors';
import { pick, shuffle } from '../../utils/random';
import {
  abortedOutcome,
  evaluateVote,
  impostorWinHeadline,
  nameOf,
  namesOf,
  parseAction,
  pickFresh,
  REVEAL_MS,
  REVOTE_MS,
  runAction,
  VOTE_MS,
} from '../common';

export const SPYFALL_TRANSITIONS: TransitionTable<SpyfallPhase> = {
  reveal: ['questioning', 'result'],
  questioning: ['voting', 'result'],
  voting: ['revote', 'result'],
  revote: ['result'],
  result: [],
};

const id = z.string().min(1).max(64);
export const spyfallActionSchema = z.discriminatedUnion('type', [
  z.object({ type: z.literal('ready') }),
  z.object({ type: z.literal('ask'), targetId: id }),
  z.object({ type: z.literal('answered') }),
  z.object({ type: z.literal('requestVote') }),
  z.object({ type: z.literal('guess'), locationId: id }),
  z.object({ type: z.literal('vote'), targetId: id }),
  z.object({ type: z.literal('hostSkipAsker') }),
]);

export class SpyfallRound implements GameRound {
  private readonly phases: PhaseManager<SpyfallPhase>;
  private location!: SpyfallLocation;
  private allLocations: { id: string; name: string }[] = [];
  private readonly roles = new Map<string, string | null>();
  private readonly playerIds: string[];
  private askerId: string | null = null;
  private targetId: string | null = null;
  private previousAskerId: string | null = null;
  private questionCount = 0;
  private readonly voteRequests = new Set<string>();
  private readonly ready: ReadyTracker;
  private vote: SuspectVote | null = null;
  private result: SpyfallResultInfo | null = null;
  private suggestions: string[] = [];

  constructor(private readonly ctx: RoundContext) {
    this.playerIds = ctx.players.map((p) => p.id);
    this.phases = new PhaseManager(SPYFALL_TRANSITIONS, 'reveal', ctx.timers, () => ctx.update());
    this.ready = new ReadyTracker(() => this.playerIds.filter((p) => ctx.isConnected(p)));
  }

  private get isImpostor() {
    return (playerId: string) => this.ctx.impostorIds.includes(playerId);
  }

  start(): void {
    const locations = this.ctx.content.spyfallLocations();
    this.location = pickFresh(this.ctx, locations, 'spyfall');
    this.allLocations = locations.map((l) => ({ id: l.id, name: l.name })).sort((a, b) => a.name.localeCompare(b.name, 'hu'));
    this.suggestions = shuffle(this.ctx.rng, this.ctx.content.spyfallQuestions()).slice(0, 30);

    const showRoles = this.ctx.settings.games.spyfall.showRoles;
    const roles = shuffle(this.ctx.rng, this.location.roles);
    this.playerIds
      .filter((p) => !this.isImpostor(p))
      .forEach((p, i) => this.roles.set(p, showRoles ? (roles[i % roles.length] ?? null) : null));

    this.askerId = pick(this.ctx.rng, this.playerIds);
    this.phases.startTimer({ durationMs: REVEAL_MS, onTimeout: () => this.startQuestioning() });
  }

  getPhase() {
    return { phase: this.phases.phase, endsAt: this.phases.endsAt };
  }

  handleAction(playerId: string, raw: unknown): ActionResult {
    return runAction(() => {
      const action = parseAction(spyfallActionSchema, raw);
      switch (action.type) {
        case 'ready':
          assert(this.phases.is('reveal'), 'WRONG_PHASE');
          this.ready.mark(playerId);
          if (this.ready.reached) this.startQuestioning();
          else this.ctx.update();
          return;
        case 'ask':
          return this.ask(playerId, action.targetId);
        case 'answered':
          return this.answered(playerId);
        case 'requestVote':
          return this.requestVote(playerId);
        case 'guess':
          return this.guess(playerId, action.locationId);
        case 'vote': {
          assert(this.phases.is('voting', 'revote') && this.vote, 'WRONG_PHASE');
          const res = this.vote.cast(playerId, action.targetId);
          if (!res.ok) assert(false, res.error);
          this.ctx.update();
          return;
        }
        case 'hostSkipAsker':
          assert(this.ctx.isHost(playerId), 'NOT_HOST');
          assert(this.phases.is('questioning'), 'WRONG_PHASE');
          this.passAskerTo(this.randomOther(this.askerId));
          return;
      }
    });
  }

  private startQuestioning(): void {
    if (!this.phases.is('reveal')) return;
    this.phases.transition('questioning', {
      durationMs: this.ctx.settings.games.spyfall.questioningSec * 1000,
      onTimeout: () => this.startVoting(),
    });
  }

  private ask(playerId: string, targetId: string): void {
    assert(this.phases.is('questioning'), 'WRONG_PHASE');
    assert(playerId === this.askerId, 'NOT_YOUR_TURN');
    assert(this.targetId === null, 'WRONG_PHASE');
    assert(this.playerIds.includes(targetId) && targetId !== playerId, 'INVALID_TARGET');
    // Aki téged kérdezett, azt nem kérdezheted vissza (ha van más választás).
    const others = this.playerIds.filter((p) => p !== playerId);
    if (others.length > 1) assert(targetId !== this.previousAskerId, 'INVALID_TARGET');
    this.targetId = targetId;
    this.ctx.update();
  }

  private answered(playerId: string): void {
    assert(this.phases.is('questioning'), 'WRONG_PHASE');
    assert(this.targetId !== null, 'WRONG_PHASE');
    assert(playerId === this.targetId || playerId === this.askerId, 'NOT_YOUR_TURN');
    this.questionCount++;
    this.passAskerTo(this.targetId);
  }

  private passAskerTo(next: string | null): void {
    this.previousAskerId = this.askerId;
    this.askerId = next;
    this.targetId = null;
    this.ctx.update();
  }

  private randomOther(except: string | null): string | null {
    const candidates = this.playerIds.filter((p) => p !== except && this.ctx.isConnected(p));
    const pool = candidates.length ? candidates : this.playerIds.filter((p) => p !== except);
    return pool.length ? pick(this.ctx.rng, pool) : null;
  }

  private get voteThreshold(): number {
    return Math.max(2, Math.ceil(this.playerIds.length / 2));
  }

  private requestVote(playerId: string): void {
    assert(this.phases.is('questioning'), 'WRONG_PHASE');
    if (this.voteRequests.has(playerId)) this.voteRequests.delete(playerId);
    else this.voteRequests.add(playerId);
    if (this.voteRequests.size >= this.voteThreshold) this.startVoting();
    else this.ctx.update();
  }

  private guess(playerId: string, locationId: string): void {
    assert(this.isImpostor(playerId), 'NOT_ALLOWED');
    assert(this.phases.is('reveal', 'questioning'), 'WRONG_PHASE');
    const guessed = this.allLocations.find((l) => l.id === locationId);
    assert(guessed, 'INVALID_TARGET');
    const correct = locationId === this.location.id;
    const name = nameOf(this.ctx, playerId);
    const impostorGuess = { playerId, locationName: guessed.name, correct };
    if (correct) {
      this.end(
        {
          winner: 'impostor',
          impostorIds: [...this.ctx.impostorIds],
          caughtIds: [],
          votes: {},
          impostorSpecialWin: true,
          headline: impostorWinHeadline(this.ctx),
          details: [messages.spyfall.guessCorrect(name, guessed.name), messages.impostorWas(namesOf(this.ctx, this.ctx.impostorIds))],
        },
        { accusedId: null, impostorGuess, reason: 'guessCorrect' },
      );
    } else {
      this.end(
        {
          winner: 'crew',
          impostorIds: [...this.ctx.impostorIds],
          caughtIds: [playerId],
          votes: {},
          impostorSpecialWin: false,
          headline: messages.crewWins,
          details: [
            messages.spyfall.guessWrong(name, guessed.name),
            messages.spyfall.location(this.location.name),
            messages.impostorWas(namesOf(this.ctx, this.ctx.impostorIds)),
          ],
        },
        { accusedId: null, impostorGuess, reason: 'guessWrong' },
      );
    }
  }

  private startVoting(): void {
    if (!this.phases.is('questioning')) return;
    this.vote = new SuspectVote({
      voters: this.playerIds,
      candidates: this.playerIds,
      onRevote: () =>
        this.phases.transition('revote', { durationMs: REVOTE_MS, onTimeout: () => this.vote?.resolve() }),
      onComplete: (r) => this.onVoteComplete(r),
    });
    this.phases.transition('voting', { durationMs: VOTE_MS, onTimeout: () => this.vote?.resolve() });
  }

  private onVoteComplete(r: SuspectVoteResult): void {
    const { outcome, reason } = evaluateVote(this.ctx, r, [messages.spyfall.location(this.location.name)]);
    this.end(outcome, { accusedId: r.accusedId, impostorGuess: null, reason });
  }

  private end(outcome: RoundOutcome, info: Pick<SpyfallResultInfo, 'accusedId' | 'impostorGuess' | 'reason'>): void {
    if (this.phases.is('result')) return;
    this.result = {
      ...info,
      locationName: this.location.name,
      impostorIds: [...this.ctx.impostorIds],
    };
    this.phases.transition('result');
    this.ctx.finish(outcome);
  }

  onPlayerRemoved(playerId: string): void {
    if (this.phases.is('result')) return;
    const idx = this.playerIds.indexOf(playerId);
    if (idx >= 0) this.playerIds.splice(idx, 1);
    if (this.isImpostor(playerId)) {
      this.end(abortedOutcome(this.ctx, [messages.spyfall.location(this.location.name)]), {
        accusedId: null,
        impostorGuess: null,
        reason: 'aborted',
      });
      return;
    }
    this.voteRequests.delete(playerId);
    this.vote?.removePlayer(playerId);
    if (this.askerId === playerId || this.targetId === playerId) this.passAskerTo(this.randomOther(playerId));
    if (this.phases.is('questioning') && this.voteRequests.size >= this.voteThreshold) this.startVoting();
    this.ctx.update();
  }

  getPublicView(): SpyfallPublic {
    return {
      locations: this.allLocations,
      suggestions: this.suggestions,
      askerId: this.askerId,
      targetId: this.targetId,
      previousAskerId: this.previousAskerId,
      questionCount: this.questionCount,
      voteRequestIds: [...this.voteRequests],
      voteRequestThreshold: this.voteThreshold,
      readyIds: this.ready.ids,
      voting: this.vote && this.phases.is('voting', 'revote') ? this.vote.view() : null,
      result: this.result,
    };
  }

  getPrivateView(playerId: string): SpyfallPrivate {
    if (this.isImpostor(playerId)) {
      return { role: 'impostor', canGuess: this.phases.is('reveal', 'questioning') };
    }
    return {
      role: 'crew',
      locationId: this.location.id,
      locationName: this.location.name,
      roleName: this.roles.get(playerId) ?? null,
    };
  }

  dispose(): void {
    // Az időzítőket a GameManager (RoundContext.timers) takarítja.
  }
}
