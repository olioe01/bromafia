import { AnimatePresence, motion } from 'motion/react';
import { useEffect, useRef } from 'react';
import { useCountdown } from '../hooks/useCountdown';
import { haptic } from '../services/haptics';
import { sfx } from '../services/sound';

/** Drámai, szinkronizált 3-2-1 visszaszámlálás a teljes képernyőn. */
export function BigCountdown({ endsAt, label }: { endsAt: number | null; label?: string }) {
  const remaining = useCountdown(endsAt, 50);
  const n = remaining === null ? null : Math.ceil(remaining / 1000);
  const last = useRef<number | null>(null);
  useEffect(() => {
    if (n === null || n === last.current || n <= 0) return;
    last.current = n;
    sfx.tick();
    haptic.tap();
  }, [n]);
  return (
    <div className="flex min-h-[50dvh] flex-col items-center justify-center">
      {label && <p className="label mb-6 text-base">{label}</p>}
      <AnimatePresence mode="popLayout">
        {n !== null && n > 0 && (
          <motion.div
            key={n}
            initial={{ scale: 2.4, opacity: 0, rotate: -8 }}
            animate={{ scale: 1, opacity: 1, rotate: 0 }}
            exit={{ scale: 0.4, opacity: 0 }}
            transition={{ type: 'spring', damping: 14, stiffness: 220 }}
            className="font-display text-[11rem] font-bold leading-none text-gold-gradient drop-shadow-[0_0_40px_rgb(212_175_55/0.5)]"
          >
            {n}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
