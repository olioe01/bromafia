import type { z } from 'zod';
import type { ActionResult } from '@shared/types/index';
import type { RoundContext, RoundOutcome } from '../core/GameModule';
import type { SuspectVoteResult } from '../core/SuspectVote';
import { messages } from '../i18n/hu';
import { GameError } from '../utils/errors';

export const REVEAL_MS = 15_000;
export const VOTE_MS = 60_000;
export const REVOTE_MS = 40_000;

export const OK: ActionResult = { ok: true };
export const fail = (error: string): ActionResult => ({ ok: false, error });

/** Akciók validálása a játékmód saját sémájával. */
export function parseAction<S extends z.ZodType>(schema: S, action: unknown): z.output<S> {
  const parsed = schema.safeParse(action);
  if (!parsed.success) throw new GameError('INVALID_PAYLOAD');
  return parsed.data;
}

/** GameError-ok átalakítása ActionResult-tá, hogy a modulok kódja egyszerű maradjon. */
export function runAction(fn: () => void): ActionResult {
  try {
    fn();
    return OK;
  } catch (err) {
    if (err instanceof GameError) return fail(err.code);
    throw err;
  }
}

export function nameOf(ctx: RoundContext, id: string | null | undefined): string {
  return ctx.players.find((p) => p.id === id)?.name ?? '?';
}

export function namesOf(ctx: RoundContext, ids: readonly string[]): string {
  return ids.map((id) => nameOf(ctx, id)).join(', ');
}

export function impostorWinHeadline(ctx: RoundContext): string {
  return ctx.impostorIds.length > 1 ? messages.impostorsWin : messages.impostorWins;
}

export type VoteReason = 'caught' | 'wrongAccusation' | 'tie';

/** Általános szavazás-kiértékelés (Spyfall, Fakin' It). */
export function evaluateVote(
  ctx: RoundContext,
  result: SuspectVoteResult,
  extraDetails: string[] = [],
): { outcome: RoundOutcome; reason: VoteReason } {
  const impostors = [...ctx.impostorIds];
  const accused = result.accusedId;
  const base = { impostorIds: impostors, votes: result.votes, impostorSpecialWin: false };
  const impostorLine = messages.impostorWas(namesOf(ctx, impostors));

  if (accused && impostors.includes(accused)) {
    return {
      reason: 'caught',
      outcome: {
        ...base,
        winner: 'crew',
        caughtIds: [accused],
        headline: messages.crewWins,
        details: [messages.caught(nameOf(ctx, accused)), ...extraDetails, impostorLine],
      },
    };
  }
  const line = accused
    ? messages.wrongAccusation(nameOf(ctx, accused))
    : Object.keys(result.votes).length === 0
      ? messages.noVotes
      : messages.tie;
  return {
    reason: accused ? 'wrongAccusation' : 'tie',
    outcome: {
      ...base,
      winner: 'impostor',
      caughtIds: [],
      headline: impostorWinHeadline(ctx),
      details: [line, ...extraDetails, impostorLine],
    },
  };
}

/** Pontozás nélküli lezárás (pl. az impostor kilépett). */
export function abortedOutcome(ctx: RoundContext, details: string[] = []): RoundOutcome {
  return {
    winner: 'crew',
    impostorIds: [...ctx.impostorIds],
    caughtIds: [],
    votes: {},
    impostorSpecialWin: false,
    headline: messages.aborted,
    details: [messages.abortedImpostorLeft, ...details],
    noScore: true,
  };
}

/** Véletlen elem választása a nemrég használtak kerülésével. */
export function pickFresh<T extends { id: string }>(ctx: RoundContext, items: T[], prefix: string): T {
  if (items.length === 0) throw new GameError('CONTENT_INVALID');
  const fresh = items.filter((i) => !ctx.recentContent.has(`${prefix}:${i.id}`));
  const pool = fresh.length > 0 ? fresh : items;
  if (fresh.length === 0) {
    for (const key of [...ctx.recentContent]) if (key.startsWith(`${prefix}:`)) ctx.recentContent.delete(key);
  }
  const item = pool[ctx.rng.int(pool.length)] as T;
  ctx.recentContent.add(`${prefix}:${item.id}`);
  return item;
}
