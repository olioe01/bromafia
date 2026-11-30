import { z } from 'zod';
import { TEXT_ANSWER_MAX_LENGTH } from '@shared/constants/index';
import { safeText } from '@shared/schemas/common';
import type {
  ActionResult,
  FakinItPhase,
  FakinItPrivate,
  FakinItPublic,
  FakinItQuestion,
  FakinItResultInfo,
  FakinItTaskType,
} from '@shared/types/index';
import type { GameRound, RoundContext, RoundOutcome } from '../../core/GameModule';
import { PhaseManager, type TransitionTable } from '../../core/PhaseManager';
import { ReadyTracker } from '../../core/ReadyTracker';
import { SuspectVote, type SuspectVoteResult } from '../../core/SuspectVote';
import { messages } from '../../i18n/hu';
import { assert, GameError } from '../../utils/errors';
import { shuffle } from '../../utils/random';
import { abortedOutcome, evaluateVote, parseAction, pickFresh, REVOTE_MS, runAction, VOTE_MS } from '../common';

export const FAKIN_IT_TRANSITIONS: TransitionTable<FakinItPhase> = {
  prompt: ['countdown', 'result'],
  countdown: ['action', 'result'],
  action: ['explain', 'result'],
  explain: ['prompt', 'voting', 'result'],
  voting: ['revote', 'result'],
  revote: ['result'],
  result: [],
};

export const PROMPT_MS = 12_000;
export const COUNTDOWN_MS = 3_500;
export const PHYSICAL_ACTION_MS = 6_000;
export const SKIPS_PER_ROUND = 3;

export const fakinItActionSchema = z.discriminatedUnion('type', [
  z.object({ type: z.literal('skip') }),
  z.object({ type: z.literal('answer'), text: safeText(TEXT_ANSWER_MAX_LENGTH) }),
  z.object({ type: z.literal('ready') }),
  z.object({ type: z.literal('vote'), targetId: z.string().min(1).max(64) }),
]);

export class FakinItRound implements GameRound {
  private readonly phases: PhaseManager<FakinItPhase>;
  private readonly playerIds: string[];
  private pool: FakinItQuestion[] = [];
  private typeCycle: FakinItTaskType[] = [];
  private taskIndex = 0;
  private question!: FakinItQuestion;
  private readonly playedPrompts: string[] = [];
  private skipsLeft = SKIPS_PER_ROUND;
  private answers = new Map<string, string>();
  private readonly ready: ReadyTracker;
  private vote: SuspectVote | null = null;
  private result: FakinItResultInfo | null = null;

  constructor(private readonly ctx: RoundContext) {
    this.playerIds = ctx.players.map((p) => p.id);
    this.phases = new PhaseManager(FAKIN_IT_TRANSITIONS, 'prompt', ctx.timers, () => ctx.update());
    this.ready = new ReadyTracker(() => this.playerIds.filter((p) => ctx.isConnected(p)));
  }

  private get opts() {
    return this.ctx.settings.games['fakin-it'];
  }

  private isImpostor(id: string): boolean {
    return this.ctx.impostorIds.includes(id);
  }

  get totalTasks(): number {
    return this.opts.tasksPerRound;
  }

  start(): void {
    const s = this.ctx.settings;
    this.pool = this.ctx.content.fakinItQuestions({
      packIds: this.opts.packs,
      adultContent: s.adultContent,
      maxLevel: s.maxContentLevel,
      types: this.opts.taskTypes,
    });
    if (this.pool.length === 0) throw new GameError('CONTENT_INVALID');
    const available = [...new Set(this.pool.map((q) => q.type))];
    this.typeCycle = shuffle(this.ctx.rng, available);
    this.question = this.pickQuestion(this.typeCycle[0]!);
    this.beginPrompt(false);
  }

  private pickQuestion(type: FakinItTaskType, exclude?: string): FakinItQuestion {
    const ofType = this.pool.filter((q) => q.type === type && q.id !== exclude);
    return pickFresh(this.ctx, ofType.length ? ofType : this.pool.filter((q) => q.id !== exclude), 'fakinit');
  }

  private beginPrompt(transition: boolean): void {
    this.answers = new Map();
    this.ready.reset();
    const opts = { durationMs: PROMPT_MS, onTimeout: () => this.startCountdown() };
    if (transition) this.phases.transition('prompt', opts);
    else this.phases.startTimer(opts);
  }

  getPhase() {
    return { phase: this.phases.phase, endsAt: this.phases.endsAt };
  }

  handleAction(playerId: string, raw: unknown): ActionResult {
    return runAction(() => {
      const action = parseAction(fakinItActionSchema, raw);
      switch (action.type) {
        case 'skip':
          // Kellemetlen kérdés büntetés nélküli átugrása (névtelenül).
          assert(this.phases.is('prompt'), 'WRONG_PHASE');
          assert(this.skipsLeft > 0, 'ALREADY_USED');
          this.skipsLeft--;
          this.question = this.pickQuestion(this.question.type, this.question.id);
          this.beginPrompt(false);
          this.ctx.update();
          return;
        case 'ready':
          assert(this.phases.is('prompt', 'explain'), 'WRONG_PHASE');
          this.ready.mark(playerId);
          if (this.ready.reached) {
            if (this.phases.is('prompt')) this.startCountdown();
            else this.nextTask();
          } else this.ctx.update();
          return;
        case 'answer':
          assert(this.phases.is('action') && this.question.type === 'TEXT', 'WRONG_PHASE');
          assert(!this.answers.has(playerId), 'ALREADY_USED');
          this.answers.set(playerId, action.text);
          if (this.playerIds.filter((p) => this.ctx.isConnected(p)).every((p) => this.answers.has(p))) {
            this.startExplain();
          } else this.ctx.update();
          return;
        case 'vote': {
          assert(this.phases.is('voting', 'revote') && this.vote, 'WRONG_PHASE');
          const res = this.vote.cast(playerId, action.targetId);
          if (!res.ok) assert(false, res.error);
          this.ctx.update();
          return;
        }
      }
    });
  }

  private startCountdown(): void {
    if (!this.phases.is('prompt')) return;
    this.phases.transition('countdown', { durationMs: COUNTDOWN_MS, onTimeout: () => this.startAction() });
  }

  private startAction(): void {
    const ms = this.question.type === 'TEXT' ? this.opts.textAnswerSec * 1000 : PHYSICAL_ACTION_MS;
    this.phases.transition('action', { durationMs: ms, onTimeout: () => this.startExplain() });
  }

  private startExplain(): void {
    if (!this.phases.is('action')) return;
    this.ready.reset();
    this.playedPrompts.push(this.question.prompt);
    this.phases.transition('explain', { durationMs: this.opts.explainSec * 1000, onTimeout: () => this.nextTask() });
  }

  private nextTask(): void {
    if (!this.phases.is('explain')) return;
    this.taskIndex++;
    if (this.taskIndex >= this.totalTasks) {
      this.startVoting();
      return;
    }
    const type = this.typeCycle[this.taskIndex % this.typeCycle.length]!;
    this.question = this.pickQuestion(type);
    this.beginPrompt(true);
  }

  private startVoting(): void {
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
    const { outcome, reason } = evaluateVote(this.ctx, r, [messages.fakinIt.prompts(this.playedPrompts.length)]);
    this.end(outcome, { accusedId: r.accusedId, reason });
  }

  private end(outcome: RoundOutcome, info: Pick<FakinItResultInfo, 'accusedId' | 'reason'>): void {
    if (this.phases.is('result')) return;
    this.result = { ...info, impostorIds: [...this.ctx.impostorIds], prompts: [...this.playedPrompts] };
    this.phases.transition('result');
    this.ctx.finish(outcome);
  }

  onPlayerRemoved(playerId: string): void {
    if (this.phases.is('result')) return;
    if (this.isImpostor(playerId)) {
      this.end(abortedOutcome(this.ctx), { accusedId: null, reason: 'aborted' });
      return;
    }
    this.playerIds.splice(this.playerIds.indexOf(playerId), 1);
    this.answers.delete(playerId);
    this.vote?.removePlayer(playerId);
    this.ctx.update();
  }

  private get revealed(): boolean {
    return this.phases.is('explain', 'voting', 'revote', 'result');
  }

  getPublicView(): FakinItPublic {
    const showAnswers = this.phases.is('explain') && this.question.type === 'TEXT';
    return {
      taskIndex: this.taskIndex,
      totalTasks: this.totalTasks,
      taskType: this.question.type,
      skipsLeft: this.skipsLeft,
      submittedIds: this.phases.is('action') ? [...this.answers.keys()] : [],
      revealedPrompt: this.phases.is('explain') ? this.question.prompt : null,
      answers: showAnswers
        ? this.playerIds.map((id) => ({ playerId: id, text: this.answers.get(id) ?? '' }))
        : null,
      readyIds: this.ready.ids,
      voting: this.vote && this.phases.is('voting', 'revote') ? this.vote.view() : null,
      result: this.result,
    };
  }

  getPrivateView(playerId: string): FakinItPrivate {
    const impostor = this.isImpostor(playerId);
    return {
      isImpostor: impostor,
      // Azonos szerkezet mindkét szerepnél – csak a szöveg tér el.
      cardTitle: impostor ? 'impostor' : 'crew',
      cardText: impostor && !this.revealed ? this.question.impostorPrompt : this.question.prompt,
      myAnswer: this.answers.get(playerId) ?? null,
    };
  }

  dispose(): void {}
}
