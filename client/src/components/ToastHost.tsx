import clsx from 'clsx';
import { AnimatePresence, motion } from 'motion/react';
import { useGameStore } from '../stores/gameStore';

export function ToastHost() {
  const toasts = useGameStore((s) => s.toasts);
  const dismiss = useGameStore((s) => s.dismissToast);
  return (
    <div className="pointer-events-none fixed inset-x-0 top-3 z-[60] flex flex-col items-center gap-2 px-3">
      <AnimatePresence>
        {toasts.map((t) => (
          <motion.button
            key={t.id}
            initial={{ y: -30, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: -30, opacity: 0 }}
            onClick={() => dismiss(t.id)}
            className={clsx(
              'pointer-events-auto max-w-md rounded-2xl border px-4 py-2.5 text-sm shadow-xl backdrop-blur',
              t.kind === 'error' && 'border-blood-500/60 bg-blood-700/80 text-white',
              t.kind === 'warn' && 'border-gold-400/60 bg-gold-600/80 text-noir-950',
              t.kind === 'info' && 'border-gold-400/20 bg-noir-700/90 text-gold-100',
            )}
          >
            {t.message}
          </motion.button>
        ))}
      </AnimatePresence>
    </div>
  );
}
