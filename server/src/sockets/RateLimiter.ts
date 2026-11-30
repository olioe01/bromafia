/** Egyszerű token bucket – socketenként és eseménycsoportonként. */
export class TokenBucket {
  private tokens: number;
  private last: number;

  constructor(
    private readonly capacity: number,
    private readonly refillPerSec: number,
    private readonly now: () => number = Date.now,
  ) {
    this.tokens = capacity;
    this.last = now();
  }

  private refill(): void {
    const t = this.now();
    this.tokens = Math.min(this.capacity, this.tokens + ((t - this.last) / 1000) * this.refillPerSec);
    this.last = t;
  }

  /** Van-e még keret (fogyasztás nélkül). */
  peek(cost = 1): boolean {
    this.refill();
    return this.tokens >= cost;
  }

  take(cost = 1): boolean {
    this.refill();
    if (this.tokens < cost) return false;
    this.tokens -= cost;
    return true;
  }
}

export interface RateLimits {
  default: { capacity: number; perSec: number };
  stroke: { capacity: number; perSec: number };
  /** Sikertelen csatlakozási kísérletek IP-nként (szobakód-találgatás ellen). */
  joinFailures?: { capacity: number; perSec: number };
}

export const DEFAULT_RATE_LIMITS: RateLimits = {
  default: { capacity: 25, perSec: 8 },
  // Rajzolás: kb. 25 üzenet/mp folyamatos, rövid löketekkel.
  stroke: { capacity: 80, perSec: 40 },
};
