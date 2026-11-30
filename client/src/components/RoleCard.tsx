import clsx from 'clsx';
import { AnimatePresence, motion } from 'motion/react';
import { type ReactNode, useRef, useState } from 'react';
import { useT } from '../i18n';
import { haptic } from '../services/haptics';
import { sfx } from '../services/sound';

interface Props {
  /** A titkos tartalom – csak nyomva tartás közben látszik. */
  children: ReactNode;
  className?: string;
  compact?: boolean;
}

/**
 * "Nyomva tartva felfedhető" szerepkártya. Minden szerepnél azonos méretű és megjelenésű,
 * így messziről sem látszik, ki az impostor.
 */
export function RoleCard({ children, className, compact }: Props) {
  const t = useT();
  const [revealed, setRevealed] = useState(false);
  const firstReveal = useRef(true);

  const show = () => {
    setRevealed(true);
    if (firstReveal.current) {
      firstReveal.current = false;
      sfx.reveal();
      haptic.reveal();
    } else haptic.tap();
  };
  const hide = () => setRevealed(false);

  return (
    <div
      role="button"
      tabIndex={0}
      aria-label={t.common.holdToReveal}
      onPointerDown={(e) => {
        e.preventDefault();
        (e.target as Element).setPointerCapture?.(e.pointerId);
        show();
      }}
      onPointerUp={hide}
      onPointerCancel={hide}
      onLostPointerCapture={hide}
      onContextMenu={(e) => e.preventDefault()}
      onKeyDown={(e) => (e.key === ' ' || e.key === 'Enter') && show()}
      onKeyUp={hide}
      className={clsx(
        'relative w-full touch-none select-none overflow-hidden rounded-3xl border-2 [perspective:1000px]',
        compact ? 'h-44' : 'h-72',
        revealed ? 'border-gold-400' : 'border-gold-400/30',
        className,
      )}
      style={{ WebkitTouchCallout: 'none' }}
    >
      <AnimatePresence initial={false} mode="wait">
        {revealed ? (
          <motion.div
            key="front"
            initial={{ rotateY: -90, opacity: 0 }}
            animate={{ rotateY: 0, opacity: 1 }}
            exit={{ rotateY: 90, opacity: 0 }}
            transition={{ duration: 0.18 }}
            className="felt absolute inset-0 flex flex-col items-center justify-center gap-2 p-5 text-center"
          >
            {children}
          </motion.div>
        ) : (
          <motion.div
            key="back"
            initial={{ rotateY: 90, opacity: 0 }}
            animate={{ rotateY: 0, opacity: 1 }}
            exit={{ rotateY: -90, opacity: 0 }}
            transition={{ duration: 0.18 }}
            className="absolute inset-0 flex flex-col items-center justify-center gap-3 p-5 text-center"
            style={{
              background:
                'repeating-linear-gradient(45deg, #1a0d10 0 12px, #22111a 12px 24px), radial-gradient(circle, #4a0a18, #0e0809)',
              backgroundBlendMode: 'overlay',
            }}
          >
            <div className="grid h-16 w-16 place-items-center rounded-full border-2 border-gold-400/60 text-3xl">♠</div>
            <p className="font-display text-lg uppercase tracking-widest text-gold-300">{t.common.holdToReveal}</p>
            <p className="text-xs text-gold-200/50">{t.common.holdHint}</p>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

/** Kis "lesd meg a szereped" gomb játék közben – ugyanaz a viselkedés, kisebb méretben. */
export function RolePeek({ children }: { children: ReactNode }) {
  return <RoleCard compact>{children}</RoleCard>;
}
