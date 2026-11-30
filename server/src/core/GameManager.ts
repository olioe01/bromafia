import type { GameId } from '@shared/constants/index';
import type {
  ActionResult,
  GameEvent,
  GameStateMessage,
  MatchView,
  PenaltyChoice,
  PenaltyView,
  RoomSettings,
  RoundResultView,
} from '@shared/types/index';
import type { ContentService } from '../services/ContentService';
import { GameError } from '../utils/errors';
import { pick, type Rng, shuffle } from '../utils/random';
import type { GameRound, RoundContext, RoundOutcome, RoundPlayer } from './GameModule';
import type { GameRegistry } from './GameRegistry';
import { ScoreManager } from './ScoreManager';
import { TimerManager } from './TimerManager';

export interface MatchHost {
  players(): RoundPlayer[];
  isConnected(playerId: string): boolean;
  isHost(playerId: string): boolean;
  /** Bármilyen meccs-/játékállapot-változás → szinkronizálás. */
  changed(): void;
  gameEvent(event: GameEvent, exceptPlayerId?: string): void;
}

export interface GameManagerDeps {
  host: MatchHost;
  settings: RoomSettings;
  registry: GameRegistry;
  content: ContentService;
  rng: Rng;
}

/**
 * Egy meccs (Quick Play vagy Party Championship) vezérlése:
 * fordulók sorrendje, impostorsorsolás, pontozás, ivós mód, díjak.
 */
export class GameManager {
  private status: MatchView['status'] = 'round';
  private roundIndex = 0;
  private readonly plan: GameId[];
  private round: GameRound | null = null;
  private roundTimers: TimerManager | null = null;
  private roundPlayers: RoundPlayer[] = [];
  private readonly score: ScoreManager;
  private lastResult: RoundResultView | null = null;
  private penalties = new Map<string, PenaltyView>();
  private readonly impostorHistory = new Map<string, number>();
  private lastImpostors: string[] = [];
  private readonly recentContent = new Set<string>();

  constructor(private readonly deps: GameManagerDeps) {
    this.score = new ScoreManager(deps.settings.scoring);
    this.plan = this.buildPlan();
  }

  get currentGameId(): GameId {
    return this.plan[this.roundIndex] as GameId;
  }

  get matchStatus(): MatchView['status'] {
    return this.status;
  }

  private eligibleGames(ids: readonly GameId[]): GameId[] {
    const n = this.deps.host.players().length;
    const enabled = this.deps.content.enabledGames();
    return ids.filter((id) => {
      if (!this.deps.registry.has(id) || !enabled.includes(id)) return false;
      const mod = this.deps.registry.get(id);
      return n >= mod.minPlayers && n <= mod.maxPlayers;
    });
  }

  private buildPlan(): GameId[] {
    const s = this.deps.settings;
    const selected = s.mode === 'quick' ? [s.quickGame] : s.championshipGames;
    for (const id of this.eligibleGames(selected)) {
      const err = this.deps.registry.get(id).validate?.(s, this.deps.content);
      if (err) throw new GameError(err);
    }
    if (s.mode === 'quick') {
      if (this.eligibleGames([s.quickGame]).length === 0) throw new GameError('GAME_DISABLED');
      return Array.from({ length: s.rounds }, () => s.quickGame);
    }
    const pool = this.eligibleGames(s.championshipGames);
    if (pool.length === 0) throw new GameError('GAME_DISABLED');
    // Véletlenszerű váltakozás: minden "pakliban" minden mód egyszer, egymás után nem ismétlődik.
    const plan: GameId[] = [];
    while (plan.length < s.rounds) {
      let deck = shuffle(this.deps.rng, pool);
      if (deck.length > 1 && deck[0] === plan[plan.length - 1]) deck = [...deck.slice(1), deck[0]!];
      plan.push(...deck);
    }
    return plan.slice(0, s.rounds);
  }

  start(): void {
    this.score.ensurePlayers(this.deps.host.players().map((p) => p.id));
    this.startRound(0);
  }

  /** Impostorok sorsolása: alapból azok közül, akik eddig a legritkábban voltak azok. */
  private pickImpostors(players: RoundPlayer[], count: number): string[] {
    const ids = players.map((p) => p.id);
    if (!this.deps.settings.rotateImpostors) return shuffle(this.deps.rng, ids).slice(0, count);
    const chosen: string[] = [];
    let pool = ids.filter((id) => !this.lastImpostors.includes(id));
    if (pool.length < count) pool = ids;
    while (chosen.length < count) {
      const remaining = pool.filter((id) => !chosen.includes(id));
      const min = Math.min(...remaining.map((id) => this.impostorHistory.get(id) ?? 0));
      chosen.push(pick(this.deps.rng, remaining.filter((id) => (this.impostorHistory.get(id) ?? 0) === min)));
    }
    return chosen;
  }

  private startRound(index: number): void {
    this.disposeRound();
    this.roundIndex = index;
    this.status = 'round';
    this.lastResult = null;
    this.penalties = new Map();

    const gameId = this.currentGameId;
    const mod = this.deps.registry.get(gameId);
    const players = this.deps.host.players();
    this.roundPlayers = players;
    const count = Math.max(1, Math.min(this.deps.settings.impostorCount, mod.maxImpostors(players.length)));
    const impostorIds = this.pickImpostors(players, count);
    for (const id of impostorIds) this.impostorHistory.set(id, (this.impostorHistory.get(id) ?? 0) + 1);
    this.lastImpostors = impostorIds;

    const timers = new TimerManager();
    this.roundTimers = timers;
    let finished = false;
    const ctx: RoundContext = {
      players,
      impostorIds,
      settings: this.deps.settings,
      content: this.deps.content,
      timers,
      rng: this.deps.rng,
      recentContent: this.recentContent,
      isConnected: (id) => this.deps.host.isConnected(id),
      isHost: (id) => this.deps.host.isHost(id),
      update: () => {
        if (!finished) this.deps.host.changed();
      },
      broadcast: (event, except) => this.deps.host.gameEvent(event, except),
      finish: (outcome) => {
        if (finished) return;
        finished = true;
        this.finishRound(outcome);
      },
    };
    this.round = mod.createRound(ctx);
    this.round.start();
    this.deps.host.changed();
  }

  private finishRound(outcome: RoundOutcome): void {
    this.roundTimers?.dispose();
    const participants = this.roundPlayers.map((p) => p.id);
    const deltas = this.score.applyRound(outcome, participants);
    const losers =
      this.deps.settings.drinkingMode && !outcome.noScore
        ? participants.filter((id) => (outcome.winner === 'crew') === outcome.impostorIds.includes(id))
        : [];
    this.penalties = new Map(losers.map((id) => [id, { playerId: id, choice: null, challenge: null }]));
    this.lastResult = {
      roundIndex: this.roundIndex,
      gameId: this.currentGameId,
      winner: outcome.winner,
      impostorIds: outcome.impostorIds,
      caughtIds: outcome.caughtIds,
      votes: outcome.votes,
      headline: outcome.headline,
      details: outcome.details,
      scoreDeltas: deltas,
      penaltyPlayerIds: losers,
    };
    this.status = 'roundResult';
    this.deps.host.changed();
  }

  get isLastRound(): boolean {
    return this.roundIndex >= this.plan.length - 1;
  }

  next(): void {
    if (this.status !== 'roundResult') throw new GameError('WRONG_PHASE');
    if (this.isLastRound) {
      this.status = 'finished';
      this.disposeRound();
      this.round = null;
      this.deps.host.changed();
      return;
    }
    this.startRound(this.roundIndex + 1);
  }

  handleAction(playerId: string, action: unknown): ActionResult {
    if (this.status !== 'round' || !this.round) return { ok: false, error: 'WRONG_PHASE' };
    if (!this.roundPlayers.some((p) => p.id === playerId)) return { ok: false, error: 'NOT_ALLOWED' };
    return this.round.handleAction(playerId, action);
  }

  choosePenalty(playerId: string, choice: PenaltyChoice): void {
    const pen = this.penalties.get(playerId);
    if (this.status !== 'roundResult' || !pen) throw new GameError('NOT_ALLOWED');
    if (pen.choice) throw new GameError('ALREADY_USED');
    pen.choice = choice;
    if (choice === 'points') this.score.adjust(playerId, -1);
    if (choice === 'challenge') pen.challenge = pick(this.deps.rng, this.deps.content.challenges());
    this.deps.host.changed();
  }

  /** Játékos végleg kikerült a meccsből (kirúgás / kilépés). */
  removePlayer(playerId: string): void {
    if (this.status === 'round' && this.round && this.roundPlayers.some((p) => p.id === playerId)) {
      this.round.onPlayerRemoved?.(playerId);
    }
    this.roundPlayers = this.roundPlayers.filter((p) => p.id !== playerId);
    this.penalties.delete(playerId);
  }

  matchView(): MatchView {
    return {
      status: this.status,
      mode: this.deps.settings.mode,
      roundIndex: this.roundIndex,
      totalRounds: this.plan.length,
      gameId: this.currentGameId,
      scores: this.score.scores(),
      lastResult: this.lastResult,
      penalties: [...this.penalties.values()],
      awards: this.status === 'finished' ? this.score.awards() : [],
      stats: this.score.allStats(),
    };
  }

  /** Játékosnak szóló állapot; `playerId === null` → TV / néző (csak publikus). */
  gameMessage(playerId: string | null): GameStateMessage | null {
    if (!this.round || this.status === 'finished') return null;
    const { phase, endsAt } = this.round.getPhase();
    const inRound = playerId !== null && this.roundPlayers.some((p) => p.id === playerId);
    return {
      gameId: this.currentGameId,
      phase,
      phaseEndsAt: this.status === 'round' ? endsAt : null,
      public: this.round.getPublicView(),
      private: inRound ? this.round.getPrivateView(playerId) : null,
    };
  }

  private disposeRound(): void {
    this.roundTimers?.dispose();
    this.round?.dispose();
    this.roundTimers = null;
  }

  dispose(): void {
    this.disposeRound();
    this.round = null;
  }
}
