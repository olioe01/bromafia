import clsx from 'clsx';
import type { PublicPlayer } from '@shared/types/index';

interface Props {
  player: Pick<PublicPlayer, 'avatar' | 'color' | 'name'> & Partial<Pick<PublicPlayer, 'connected'>>;
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl';
  className?: string;
  ring?: boolean;
}

const sizes = {
  xs: 'h-7 w-7 text-sm',
  sm: 'h-10 w-10 text-xl',
  md: 'h-14 w-14 text-3xl',
  lg: 'h-20 w-20 text-5xl',
  xl: 'h-28 w-28 text-6xl',
};

/** Emoji avatar a játékos színével – egyszerű, offline, mégis karakteres. */
export function Avatar({ player, size = 'md', className, ring = true }: Props) {
  return (
    <div
      className={clsx(
        'relative grid shrink-0 place-items-center rounded-full',
        sizes[size],
        player.connected === false && 'opacity-40 grayscale',
        className,
      )}
      style={{
        background: `radial-gradient(circle at 35% 30%, ${player.color}55, #170d0f 75%)`,
        boxShadow: ring ? `0 0 0 2px ${player.color}, 0 0 18px -4px ${player.color}` : undefined,
      }}
      title={player.name}
    >
      <span className="leading-none drop-shadow">{player.avatar}</span>
    </div>
  );
}
