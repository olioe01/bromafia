/**
 * Kulcsolt időzítők. Ugyanazzal a kulccsal újra beállítva a régi törlődik.
 * A globális setTimeout-ot használja, így a Vitest fake timerei működnek vele.
 */
export class TimerManager {
  private readonly timers = new Map<string, ReturnType<typeof setTimeout>>();
  private disposed = false;

  set(key: string, ms: number, fn: () => void): void {
    if (this.disposed) return;
    this.clear(key);
    const handle = setTimeout(() => {
      this.timers.delete(key);
      fn();
    }, Math.max(0, ms));
    this.timers.set(key, handle);
  }

  clear(key: string): void {
    const handle = this.timers.get(key);
    if (handle) clearTimeout(handle);
    this.timers.delete(key);
  }

  has(key: string): boolean {
    return this.timers.has(key);
  }

  clearAll(): void {
    for (const handle of this.timers.values()) clearTimeout(handle);
    this.timers.clear();
  }

  dispose(): void {
    this.clearAll();
    this.disposed = true;
  }
}
