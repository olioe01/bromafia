import clsx from 'clsx';
import type { PublicPlayer } from '@shared/types/index';
import { Avatar } from './Avatar';

export function PlayerTag({ player, className, size = 'xs' }: { player: PublicPlayer | undefined; className?: string; size?: 'xs' | 'sm' }) {
  if (!player) return null;
  return (
    <span className={clsx('inline-flex items-center gap-1.5 align-middle', className)}>
      <Avatar player={player} size={size} ring={false} />
      <span className="font-semibold" style={{ color: player.color }}>
        {player.name}
      </span>
    </span>
  );
}
