import clsx from 'clsx';
import type { PublicPlayer } from '@shared/types/index';
import { Avatar } from '../../components/Avatar';

/** Rajzolási sorrend: a soron lévő kiemelve. */
export function TurnOrder({ order, players, currentId }: { order: string[]; players: PublicPlayer[]; currentId: string | null }) {
  return (
    <div className="flex flex-wrap justify-center gap-2">
      {order.map((id) => {
        const p = players.find((x) => x.id === id);
        if (!p) return null;
        return (
          <div
            key={id}
            className={clsx('transition-transform', currentId === id ? 'scale-125' : 'opacity-50')}
            title={p.name}
          >
            <Avatar player={p} size="xs" />
          </div>
        );
      })}
    </div>
  );
}
