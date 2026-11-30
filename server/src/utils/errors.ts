import type { ErrorCode } from '@shared/events/index';

/** Várt, a kliensnek visszaküldhető hiba (pl. jogosultság, rossz fázis). */
export class GameError extends Error {
  constructor(public readonly code: ErrorCode) {
    super(code);
    this.name = 'GameError';
  }
}

export function assert(condition: unknown, code: ErrorCode): asserts condition {
  if (!condition) throw new GameError(code);
}
