import { motion } from 'motion/react';
import type { PublicPlayer } from '@shared/types/index';
import { Avatar } from '../../components/Avatar';
import { useT } from '../../i18n';

/** Animált szavazateredmény: célpontonként sáv + a szavazók avatarjai. */
export function VoteBreakdown({
  votes,
  players,
  impostorIds,
}: {
  votes: Record<string, string>;
  players: PublicPlayer[];
  impostorIds: string[];
}) {
  const t = useT();
  const byTarget = new Map<string, string[]>();
  for (const [voter, target] of Object.entries(votes)) byTarget.set(target, [...(byTarget.get(target) ?? []), voter]);
  const rows = [...byTarget.entries()].sort((a, b) => b[1].length - a[1].length);
  const max = Math.max(1, ...rows.map(([, v]) => v.length));
  const find = (id: string) => players.find((p) => p.id === id);
  if (rows.length === 0) return <p className="text-sm text-gold-200/50">{t.result.noVotes}</p>;

  return (
    <ul className="space-y-3">
      {rows.map(([target, voters], i) => {
        const p = find(target);
        if (!p) return null;
        const isImp = impostorIds.includes(target);
        return (
          <li key={target}>
            <div className="mb-1 flex items-center gap-2">
              <Avatar player={p} size="xs" ring={false} />
              <span className="flex-1 truncate text-sm">
                {p.name} {isImp && '🎭'}
              </span>
              <span className="font-display text-gold-300">{voters.length}</span>
            </div>
            <div className="h-3 overflow-hidden rounded-full bg-noir-700">
              <motion.div
                className="h-full rounded-full"
                style={{ background: isImp ? 'linear-gradient(90deg,#b8902a,#ecd27a)' : 'linear-gradient(90deg,#8a0c22,#dc1f3c)' }}
                initial={{ width: 0 }}
                animate={{ width: `${(voters.length / max) * 100}%` }}
                transition={{ delay: 0.6 + i * 0.2, duration: 0.8, ease: 'easeOut' }}
              />
            </div>
            <div className="mt-1 flex flex-wrap gap-1">
              {voters.map((v) => {
                const vp = find(v);
                return vp ? <Avatar key={v} player={vp} size="xs" ring={false} className="!h-5 !w-5 !text-xs" /> : null;
              })}
            </div>
          </li>
        );
      })}
    </ul>
  );
}
