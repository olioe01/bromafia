import { z } from 'zod';
import { IMPOSTOR_GUESS_MAX_LENGTH, MAX_STROKE_POINTS } from '@shared/constants/index';
import { safeText } from '@shared/schemas/common';
import type {
  ActionResult,
  DrawWord,
  FakeArtistPhase,
  FakeArtistPrivate,
  FakeArtistPublic,
  FakeArtistResultInfo,
  Stroke,
} from '@shared/types/index';
import type { GameRound, RoundContext, RoundOutcome } from '../../core/GameModule';
import { PhaseManager, type TransitionTable } from '../../core/PhaseManager';
import { ReadyTracker } from '../../core/ReadyTracker';
import { SuspectVote, type SuspectVoteResult } from '../../core/SuspectVote';
import { messages } from '../../i18n/hu';
import { assert } from '../../utils/errors';
import { shuffle } from '../../utils/random';
import { guessMatches } from '../../utils/text';
import {
  abortedOutcome,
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

export const FAKE_ARTIST_TRANSITIONS: TransitionTable<FakeArtistPhase> = {
  reveal: ['drawing', 'result'],
  drawing: ['discussion', 'result'],
  discussion: ['voting', 'result'],
  voting: ['revote', 'impostorGuess', 'result'],
  revote: ['impostorGuess', 'result'],
  impostorGuess: ['result'],
  result: [],
};

export const IMPOSTOR_GUESS_MS = 40_000;
const MAX_POINTS_PER_MESSAGE = 200;

const coord = z.number().finite().transform((n) => Math.round(Math.min(1, Math.max(0, n)) * 1000) / 1000);
export const fakeArtistActionSchema = z.discriminatedUnion('type', [
  z.object({ type: z.literal('ready') }),
  z.object({
    type: z.literal('stroke'),
    strokeId: z.string().regex(/^[A-Za-z0-9_-]{4,32}$/),
    points: z.array(z.tuple([coord, coord])).max(MAX_POINTS_PER_MESSAGE),
    done: z.boolean(),
  }),
  z.object({ type: z.literal('vote'), targetId: z.string().min(1).max(64) }),
  z.object({ type: z.literal('guessWord'), word: safeText(IMPOSTOR_GUESS_MAX_LENGTH) }),
  z.object({ type: z.literal('hostSkipTurn') }),
]);

export class FakeArtistRound implements GameRound {
  private readonly phases: PhaseManager<FakeArtistPhase>;
  private word!: DrawWord;
  private readonly playerIds: string[];
  private turnOrder: string[] = [];
  private turnIndex = 0;
  private readonly strokes: Stroke[] = [];
  /** Az aktuális körben elkezdett vonal (körönként csak egy lehet). */
  private currentStroke: Stroke | null = null;
  private readonly ready: ReadyTracker;
  private vote: SuspectVote | null = null;
  private accusedId: string | null = null;
  private votes: Record<string, string> = {};
  private result: FakeArtistResultInfo | null = null;

  constructor(private readonly ctx: RoundContext) {
    this.playerIds = ctx.players.map((p) => p.id);
    this.phases = new PhaseManager(FAKE_ARTIST_TRANSITIONS, 'reveal', ctx.timers, () => ctx.update());
    this.ready = new ReadyTracker(() => this.playerIds.filter((p) => ctx.isConnected(p)));
  }

  private isImpostor(id: string): boolean {
    return this.ctx.impostorIds.includes(id);
  }

  private get opts() {
    return this.ctx.settings.games['fake-artist'];
  }

  get totalTurns(): number {
    return this.turnOrder.length * this.opts.turnsPerPlayer;
  }

  get currentDrawerId(): string | null {
    if (!this.phases.is('drawing') || this.turnOrder.length === 0) return null;
    return this.turnOrder[this.turnIndex % this.turnOrder.length] ?? null;
  }

  start(): void {
    this.word = pickFresh(this.ctx, this.ctx.content.drawWords(), 'word');
    // Véletlen sorrend, de impostor nem kezdhet (a klasszikus szabály szerint).
    const order = shuffle(this.ctx.rng, this.playerIds);
    const firstCrew = order.findIndex((p) => !this.isImpostor(p));
    if (firstCrew > 0) order.unshift(...order.splice(firstCrew, 1));
    this.turnOrder = order;
    this.phases.startTimer({ durationMs: REVEAL_MS, onTimeout: () => this.startDrawing() });
  }

  getPhase() {
    return { phase: this.phases.phase, endsAt: this.phases.endsAt };
  }

  handleAction(playerId: string, raw: unknown): ActionResult {
    return runAction(() => {
      const action = parseAction(fakeArtistActionSchema, raw);
      switch (action.type) {
        case 'ready':
          assert(this.phases.is('reveal', 'discussion'), 'WRONG_PHASE');
          this.ready.mark(playerId);
          if (this.ready.reached) {
            if (this.phases.is('reveal')) this.startDrawing();
            else this.startVoting();
          } else this.ctx.update();
          return;
        case 'stroke':
          return this.stroke(playerId, action.strokeId, action.points, action.done);
        case 'vote': {
          assert(this.phases.is('voting', 'revote') && this.vote, 'WRONG_PHASE');
          const res = this.vote.cast(playerId, action.targetId);
          if (!res.ok) assert(false, res.error);
          this.ctx.update();
          return;
        }
        case 'guessWord':
          assert(this.phases.is('impostorGuess'), 'WRONG_PHASE');
          assert(playerId === this.accusedId, 'NOT_ALLOWED');
          return this.finishGuess(action.word);
        case 'hostSkipTurn':
          assert(this.ctx.isHost(playerId), 'NOT_HOST');
          assert(this.phases.is('drawing'), 'WRONG_PHASE');
          return this.endTurn();
      }
    });
  }

  private startDrawing(): void {
    if (!this.phases.is('reveal')) return;
    this.ready.reset();
    this.turnIndex = 0;
    this.phases.transition('drawing', this.turnTimer());
  }

  private turnTimer() {
    return { durationMs: this.opts.turnTimeSec * 1000, onTimeout: () => this.endTurn() };
  }

  private stroke(playerId: string, strokeId: string, points: [number, number][], done: boolean): void {
    assert(this.phases.is('drawing'), 'WRONG_PHASE');
    assert(playerId === this.currentDrawerId, 'NOT_YOUR_TURN');
    if (!this.currentStroke) {
      const color = this.ctx.players.find((p) => p.id === playerId)?.color ?? '#ffffff';
      this.currentStroke = { id: strokeId, playerId, color, points: [] };
      this.strokes.push(this.currentStroke);
    }
    assert(this.currentStroke.id === strokeId, 'NOT_ALLOWED');
    const room = MAX_STROKE_POINTS - this.currentStroke.points.length;
    const accepted = points.slice(0, Math.max(0, room));
    this.currentStroke.points.push(...accepted);
    const finished = done || room <= accepted.length;
    this.ctx.broadcast(
      { type: 'stroke', playerId, strokeId, color: this.currentStroke.color, points: accepted, done: finished },
      playerId,
    );
    if (finished) this.endTurn();
  }

  /** Kör vége: a vonal lezárul, jön a következő rajzoló (vagy a vita). */
  private endTurn(): void {
    if (!this.phases.is('drawing')) return;
    if (this.currentStroke && this.currentStroke.points.length === 0) {
      this.strokes.splice(this.strokes.indexOf(this.currentStroke), 1);
    }
    this.currentStroke = null;
    this.turnIndex++;
    if (this.turnIndex >= this.totalTurns) {
      this.phases.transition('discussion', {
        durationMs: this.opts.discussionSec * 1000,
        onTimeout: () => this.startVoting(),
      });
    } else {
      this.phases.restartTimer(this.turnTimer());
    }
  }

  private startVoting(): void {
    if (!this.phases.is('discussion')) return;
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
    this.votes = r.votes;
    this.accusedId = r.accusedId;
    if (r.accusedId && this.isImpostor(r.accusedId)) {
      // Lebukott – de még egy utolsó tipp jár neki.
      this.phases.transition('impostorGuess', {
        durationMs: IMPOSTOR_GUESS_MS,
        onTimeout: () => this.finishGuess(null),
      });
      return;
    }
    const wordLine = messages.fakeArtist.word(this.word.category, this.word.word);
    const line = r.accusedId
      ? messages.wrongAccusation(nameOf(this.ctx, r.accusedId))
      : Object.keys(r.votes).length === 0
        ? messages.noVotes
        : messages.tie;
    this.end(
      {
        winner: 'impostor',
        impostorIds: [...this.ctx.impostorIds],
        caughtIds: [],
        votes: r.votes,
        impostorSpecialWin: false,
        headline: impostorWinHeadline(this.ctx),
        details: [line, wordLine, messages.impostorWas(namesOf(this.ctx, this.ctx.impostorIds))],
      },
      { impostorGuess: null, guessCorrect: false, reason: r.accusedId ? 'notCaught' : 'tie' },
    );
  }

  private finishGuess(guess: string | null): void {
    if (!this.phases.is('impostorGuess') || !this.accusedId) return;
    const correct = guess !== null && guessMatches(guess, [this.word.word, ...this.word.aliases]);
    const name = nameOf(this.ctx, this.accusedId);
    const details = [
      guess === null
        ? messages.fakeArtist.noGuess(name)
        : correct
          ? messages.fakeArtist.guessCorrect(name, guess)
          : messages.fakeArtist.guessWrong(name, guess),
      messages.fakeArtist.word(this.word.category, this.word.word),
      messages.impostorWas(namesOf(this.ctx, this.ctx.impostorIds)),
    ];
    this.end(
      {
        winner: correct ? 'impostor' : 'crew',
        impostorIds: [...this.ctx.impostorIds],
        caughtIds: [this.accusedId],
        votes: this.votes,
        impostorSpecialWin: correct,
        headline: correct ? impostorWinHeadline(this.ctx) : messages.crewWins,
        details,
      },
      { impostorGuess: guess, guessCorrect: correct, reason: correct ? 'guessCorrect' : 'guessWrong' },
    );
  }

  private end(
    outcome: RoundOutcome,
    info: Pick<FakeArtistResultInfo, 'impostorGuess' | 'guessCorrect' | 'reason'>,
  ): void {
    if (this.phases.is('result')) return;
    this.result = {
      ...info,
      word: this.word.word,
      category: this.word.category,
      impostorIds: [...this.ctx.impostorIds],
      accusedId: this.accusedId,
    };
    this.phases.transition('result');
    this.ctx.finish(outcome);
  }

  onPlayerRemoved(playerId: string): void {
    if (this.phases.is('result')) return;
    if (this.isImpostor(playerId)) {
      this.end(abortedOutcome(this.ctx, [messages.fakeArtist.word(this.word.category, this.word.word)]), {
        impostorGuess: null,
        guessCorrect: false,
        reason: 'aborted',
      });
      return;
    }
    const wasDrawing = this.currentDrawerId === playerId;
    const pos = this.turnOrder.indexOf(playerId);
    this.playerIds.splice(this.playerIds.indexOf(playerId), 1);
    if (pos >= 0 && this.phases.is('drawing')) {
      // A kör indexét úgy igazítjuk, hogy a sorrend többi része ne csússzon el.
      const round = Math.floor(this.turnIndex / this.turnOrder.length);
      const inRound = this.turnIndex % this.turnOrder.length;
      this.turnOrder.splice(pos, 1);
      this.turnIndex = round * this.turnOrder.length + (pos < inRound ? inRound - 1 : inRound);
      if (wasDrawing) {
        this.currentStroke = null;
        this.turnIndex--;
        this.endTurn();
      }
    } else if (pos >= 0) {
      this.turnOrder.splice(pos, 1);
    }
    this.vote?.removePlayer(playerId);
    this.ctx.update();
  }

  getPublicView(): FakeArtistPublic {
    return {
      category: this.word.category,
      turnOrder: this.turnOrder,
      turnIndex: this.turnIndex,
      totalTurns: this.totalTurns,
      currentDrawerId: this.currentDrawerId,
      strokes: this.strokes,
      readyIds: this.ready.ids,
      voting: this.vote && this.phases.is('voting', 'revote') ? this.vote.view() : null,
      accusedId: this.phases.is('impostorGuess', 'result') ? this.accusedId : null,
      result: this.result,
    };
  }

  getPrivateView(playerId: string): FakeArtistPrivate {
    if (this.isImpostor(playerId)) return { role: 'impostor', category: this.word.category };
    return { role: 'crew', category: this.word.category, word: this.word.word };
  }

  dispose(): void {}
}
