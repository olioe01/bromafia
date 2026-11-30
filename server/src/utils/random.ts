import { randomBytes, randomInt } from 'node:crypto';

/** Véletlenforrás – productionben kriptográfiai, tesztekben determinisztikus is lehet. */
export interface Rng {
  /** Egész szám [0, max) között. */
  int(max: number): number;
}

export const cryptoRng: Rng = {
  int: (max) => (max <= 1 ? 0 : randomInt(max)),
};

/** Determinisztikus RNG tesztekhez (mulberry32). */
export function seededRng(seed: number): Rng {
  let a = seed >>> 0;
  return {
    int(max) {
      a = (a + 0x6d2b79f5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      const r = ((t ^ (t >>> 14)) >>> 0) / 4294967296;
      return Math.floor(r * max);
    },
  };
}

export function pick<T>(rng: Rng, items: readonly T[]): T {
  if (items.length === 0) throw new Error('pick() üres tömbből');
  return items[rng.int(items.length)] as T;
}

export function shuffle<T>(rng: Rng, items: readonly T[]): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = rng.int(i + 1);
    [arr[i], arr[j]] = [arr[j] as T, arr[i] as T];
  }
  return arr;
}

export function newId(bytes = 9): string {
  return randomBytes(bytes).toString('base64url');
}

export function newToken(): string {
  return randomBytes(32).toString('base64url');
}
