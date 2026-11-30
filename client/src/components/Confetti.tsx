import { motion } from 'motion/react';
import { useMemo } from 'react';

/** Könnyű, DOM-alapú konfetti / parázs effekt győzelemhez vagy vereséghez. */
export function Confetti({ variant = 'win', count = 40 }: { variant?: 'win' | 'lose'; count?: number }) {
  const pieces = useMemo(
    () =>
      Array.from({ length: count }, (_, i) => ({
        id: i,
        x: Math.random() * 100,
        delay: Math.random() * 0.8,
        dur: 2.2 + Math.random() * 1.8,
        size: 6 + Math.random() * 8,
        rot: Math.random() * 720 - 360,
        color:
          variant === 'win'
            ? ['#d4af37', '#ecd27a', '#f6e7b0', '#dc1f3c'][i % 4]
            : ['#4a0a18', '#8a0c22', '#301c1f'][i % 3],
      })),
    [count, variant],
  );
  return (
    <div className="pointer-events-none fixed inset-0 z-40 overflow-hidden">
      {pieces.map((p) => (
        <motion.span
          key={p.id}
          className="absolute top-0 block"
          style={{
            left: `${p.x}%`,
            width: p.size,
            height: variant === 'win' ? p.size * 0.5 : p.size,
            background: p.color,
            borderRadius: variant === 'win' ? 2 : '50%',
          }}
          initial={{ y: variant === 'win' ? -20 : '105vh', rotate: 0, opacity: 1 }}
          animate={{ y: variant === 'win' ? '105vh' : -40, rotate: p.rot, opacity: variant === 'win' ? 1 : 0 }}
          transition={{ duration: p.dur, delay: p.delay, ease: variant === 'win' ? 'easeIn' : 'easeOut' }}
        />
      ))}
    </div>
  );
}
