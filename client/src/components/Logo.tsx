import clsx from 'clsx';
import { motion } from 'motion/react';

export function Logo({ size = 'lg', className }: { size?: 'sm' | 'lg' | 'xl'; className?: string }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: -10 }}
      animate={{ opacity: 1, y: 0 }}
      className={clsx('select-none text-center font-display font-bold uppercase leading-none', className)}
    >
      <div
        className={clsx(
          'text-gold-gradient animate-shimmer tracking-[0.08em]',
          size === 'sm' && 'text-2xl',
          size === 'lg' && 'text-6xl',
          size === 'xl' && 'text-8xl',
        )}
      >
        BRO <span className="text-blood-500 [-webkit-text-fill-color:var(--color-blood-500)]">♠</span> MAFIA
      </div>
    </motion.div>
  );
}
