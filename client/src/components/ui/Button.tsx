import clsx from 'clsx';
import { motion } from 'motion/react';
import type { ComponentProps, ReactNode } from 'react';
import { haptic } from '../../services/haptics';
import { sfx } from '../../services/sound';

type Variant = 'primary' | 'gold' | 'ghost' | 'danger' | 'dark';

const variants: Record<Variant, string> = {
  primary:
    'bg-gradient-to-b from-blood-500 to-blood-700 text-white border border-blood-400/60 shadow-[0_8px_30px_-8px_rgb(220_31_60/0.7)]',
  gold: 'bg-gradient-to-b from-gold-300 to-gold-500 text-noir-950 border border-gold-200/70 shadow-[0_8px_30px_-8px_rgb(212_175_55/0.6)]',
  ghost: 'bg-transparent text-gold-300 border border-gold-400/30 hover:bg-gold-400/10',
  danger: 'bg-noir-700 text-blood-400 border border-blood-500/40',
  dark: 'bg-noir-700/80 text-gold-200 border border-gold-400/15',
};

type Props = Omit<ComponentProps<typeof motion.button>, 'children'> & {
  variant?: Variant;
  size?: 'sm' | 'md' | 'lg' | 'xl';
  block?: boolean;
  children?: ReactNode;
};

export function Button({ variant = 'primary', size = 'md', block, className, onClick, disabled, ...rest }: Props) {
  return (
    <motion.button
      whileTap={disabled ? undefined : { scale: 0.96 }}
      disabled={disabled}
      onClick={(e) => {
        sfx.tap();
        haptic.tap();
        onClick?.(e);
      }}
      className={clsx(
        'relative inline-flex items-center justify-center gap-2 rounded-2xl font-display uppercase tracking-wider transition-[opacity,background] select-none',
        'disabled:opacity-40 disabled:cursor-not-allowed',
        size === 'sm' && 'px-3 py-1.5 text-sm rounded-xl',
        size === 'md' && 'px-5 py-3 text-base',
        size === 'lg' && 'px-6 py-4 text-lg',
        size === 'xl' && 'px-8 py-5 text-2xl',
        block && 'w-full',
        variants[variant],
        className,
      )}
      {...rest}
    />
  );
}
