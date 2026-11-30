import type { TimerManager } from './TimerManager';

export type TransitionTable<P extends string> = Record<P, readonly P[]>;

export interface TransitionOptions {
  /** Fázis időkorlátja ms-ben; lejártakor `onTimeout` fut. */
  durationMs?: number;
  onTimeout?: () => void;
}

/**
 * Explicit állapotgép: csak a táblában engedélyezett átmenetek hajthatók végre.
 * Minden fázisnak lehet időkorlátja, amelynek végét (`endsAt`) a kliensek is megkapják.
 */
export class PhaseManager<P extends string> {
  private current: P;
  private endsAtMs: number | null = null;

  constructor(
    private readonly table: TransitionTable<P>,
    initial: P,
    private readonly timers: TimerManager,
    private readonly onChange: (phase: P) => void = () => {},
  ) {
    this.current = initial;
  }

  get phase(): P {
    return this.current;
  }

  get endsAt(): number | null {
    return this.endsAtMs;
  }

  is(...phases: P[]): boolean {
    return phases.includes(this.current);
  }

  canTransition(to: P): boolean {
    return this.table[this.current].includes(to);
  }

  /** Kezdő fázis időzítőjének beállítása (átmenet nélkül). */
  startTimer(opts: TransitionOptions): void {
    this.armTimer(opts);
  }

  transition(to: P, opts: TransitionOptions = {}): void {
    if (!this.canTransition(to)) {
      throw new Error(`Érvénytelen fázisváltás: ${this.current} → ${to}`);
    }
    this.current = to;
    this.armTimer(opts);
    this.onChange(to);
  }

  /** Az aktuális fázis időzítőjének újraindítása (pl. új rajzoló kör). */
  restartTimer(opts: TransitionOptions): void {
    this.armTimer(opts);
    this.onChange(this.current);
  }

  private armTimer(opts: TransitionOptions): void {
    this.timers.clear('phase');
    if (opts.durationMs !== undefined && opts.durationMs > 0) {
      this.endsAtMs = Date.now() + opts.durationMs;
      const phaseAtStart = this.current;
      this.timers.set('phase', opts.durationMs, () => {
        if (this.current === phaseAtStart) opts.onTimeout?.();
      });
    } else {
      this.endsAtMs = null;
    }
  }
}
