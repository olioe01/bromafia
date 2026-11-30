import clsx from 'clsx';
import { motion } from 'motion/react';
import type { PublicPlayer } from '@shared/types/index';
import { haptic } from '../services/haptics';
import { sfx } from '../services/sound';
import { Avatar } from './Avatar';

interface Props {
  players: PublicPlayer[];
  selectedId?: string | null;
  disabledIds?: string[];
  markedIds?: string[];
  onPick(id: string): void;
}

/** Nagy, érintésbarát játékosválasztó rács (kérdezés, szavazás). */
export function PlayerPicker({ players, selectedId, disabledIds = [], markedIds = [], onPick }: Props) {
  return (
    <div className="grid grid-cols-3 gap-3 sm:grid-cols-4">
      {players.map((p) => {
        const disabled = disabledIds.includes(p.id);
        const selected = selectedId === p.id;
        return (
          <motion.button
            key={p.id}
            type="button"
            whileTap={disabled ? undefined : { scale: 0.92 }}
            disabled={disabled}
            onClick={() => {
              sfx.tap();
              haptic.tap();
              onPick(p.id);
            }}
            className={clsx(
              'relative flex flex-col items-center gap-2 rounded-2xl border p-3 transition-colors',
              selected ? 'border-gold-400 bg-gold-400/15' : 'border-gold-400/10 bg-noir-800/60',
              disabled && 'opacity-30',
            )}
          >
            <Avatar player={p} size="md" />
            <span className="w-full truncate text-center text-sm font-semibold text-gold-100">{p.name}</span>
            {markedIds.includes(p.id) && (
              <span className="absolute right-1.5 top-1.5 text-xs text-gold-400">✓</span>
            )}
          </motion.button>
        );
      })}
    </div>
  );
}
