/** "Kész / Tovább" gombok gyűjtése: ha mindenki (vagy a többség) kész, továbblépünk. */
export class ReadyTracker {
  private readonly ready = new Set<string>();

  constructor(
    private readonly eligible: () => string[],
    private readonly ratio = 1,
  ) {}

  mark(playerId: string): boolean {
    if (!this.eligible().includes(playerId)) return false;
    this.ready.add(playerId);
    return true;
  }

  reset(): void {
    this.ready.clear();
  }

  get ids(): string[] {
    return [...this.ready];
  }

  get threshold(): number {
    return Math.max(1, Math.ceil(this.eligible().length * this.ratio));
  }

  get reached(): boolean {
    const eligible = new Set(this.eligible());
    let count = 0;
    for (const id of this.ready) if (eligible.has(id)) count++;
    return count >= this.threshold;
  }
}
