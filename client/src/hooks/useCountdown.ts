import { useEffect, useState } from 'react';
import { serverNow } from '../services/timeSync';

/** Hátralévő idő (ms) a szerveróra szerinti `endsAt`-ig; ~5 Hz frissítés. */
export function useCountdown(endsAt: number | null, intervalMs = 200): number | null {
  const calc = () => (endsAt === null ? null : Math.max(0, endsAt - serverNow()));
  const [remaining, setRemaining] = useState<number | null>(calc);
  useEffect(() => {
    setRemaining(calc());
    if (endsAt === null) return;
    const id = setInterval(() => setRemaining(calc()), intervalMs);
    return () => clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [endsAt, intervalMs]);
  return remaining;
}
