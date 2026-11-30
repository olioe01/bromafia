import clsx from 'clsx';
import { useEffect, useRef } from 'react';
import { useCountdown } from '../hooks/useCountdown';
import { sfx } from '../services/sound';

interface Props {
  endsAt: number | null;
  /** A fázis teljes hossza – a sávhoz. */
  totalMs?: number;
  className?: string;
  tickLastSeconds?: number;
}

function fmt(ms: number): string {
  const s = Math.ceil(ms / 1000);
  const m = Math.floor(s / 60);
  return m > 0 ? `${m}:${String(s % 60).padStart(2, '0')}` : String(s);
}

/** Szinkronizált visszaszámláló sáv; az utolsó másodpercekben drámai pirosra vált és ketyeg. */
export function PhaseTimer({ endsAt, totalMs, className, tickLastSeconds = 5 }: Props) {
  const remaining = useCountdown(endsAt);
  const lastTick = useRef<number | null>(null);
  // A teljes hosszt az első mért értékből becsüljük (fázisonként).
  const totalRef = useRef<{ endsAt: number | null; total: number }>({ endsAt: null, total: 1 });
  if (remaining !== null && totalRef.current.endsAt !== endsAt) {
    totalRef.current = { endsAt, total: Math.max(remaining, 1) };
  }
  const secs = remaining === null ? null : Math.ceil(remaining / 1000);
  useEffect(() => {
    if (secs === null || secs > tickLastSeconds || secs <= 0 || lastTick.current === secs) return;
    lastTick.current = secs;
    if (secs === 1) sfx.tickFinal();
    else sfx.tick();
  }, [secs, tickLastSeconds]);

  if (remaining === null) return null;
  const urgent = remaining <= tickLastSeconds * 1000;
  const total = totalMs ?? totalRef.current.total;
  const pct = Math.max(0, Math.min(100, (remaining / total) * 100));
  return (
    <div className={clsx('flex items-center gap-3', className)}>
      <div className="h-2 flex-1 overflow-hidden rounded-full bg-noir-700">
        <div
          className={clsx('h-full rounded-full transition-[width] duration-200 ease-linear', urgent ? 'bg-blood-500' : 'bg-gold-400')}
          style={{ width: `${pct}%` }}
        />
      </div>
      <span
        className={clsx(
          'min-w-[3ch] text-right font-display text-xl tabular-nums',
          urgent ? 'animate-pulse text-blood-400' : 'text-gold-300',
        )}
      >
        {fmt(remaining)}
      </span>
    </div>
  );
}
