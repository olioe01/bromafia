import { motion } from 'motion/react';
import { useEffect } from 'react';
import type { MatchView, RoomView } from '@shared/types/index';
import { Avatar } from '../../components/Avatar';
import { Confetti } from '../../components/Confetti';
import { Button } from '../../components/ui/Button';
import { Card, SectionTitle } from '../../components/ui/Card';
import { useT } from '../../i18n';
import { call } from '../../services/connection';
import { sfx } from '../../services/sound';

export function FinalResults({ room, match, isHost }: { room: RoomView; match: MatchView; isHost: boolean }) {
  const t = useT();
  useEffect(() => sfx.win(), []);
  return (
    <div className="pb-8">
      <FinalBoard room={room} match={match} />
      <div className="mt-6">
        {isHost ? (
          <Button block size="lg" variant="gold" onClick={() => call('match:end', {})}>
            {t.final.backToLobby}
          </Button>
        ) : (
          <p className="text-center text-sm text-gold-200/50">{t.final.newGameHint}</p>
        )}
      </div>
    </div>
  );
}

/** Dobogó + ranglista + díjak (a TV nézet is ezt használja). */
export function FinalBoard({ room, match, big }: { room: RoomView; match: MatchView; big?: boolean }) {
  const t = useT();
  const ranked = [...room.players].sort((a, b) => (match.scores[b.id] ?? 0) - (match.scores[a.id] ?? 0));
  const podium = [ranked[1], ranked[0], ranked[2]];
  const heights = ['h-24', 'h-36', 'h-16'];
  return (
    <div className="space-y-4">
      <Confetti variant="win" count={70} />
      <h1 className={`text-center font-display font-bold uppercase text-gold-gradient ${big ? 'text-8xl' : 'text-5xl'}`}>
        {t.final.title}
      </h1>
      <div className="flex items-end justify-center gap-3 pt-4">
        {podium.map((p, i) =>
          p ? (
            <motion.div
              key={p.id}
              initial={{ y: 80, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              transition={{ delay: [0.6, 1.2, 0.3][i], type: 'spring' }}
              className="flex w-24 flex-col items-center"
            >
              {i === 1 && <span className="text-3xl">👑</span>}
              <Avatar player={p} size={i === 1 ? 'lg' : 'md'} />
              <span className="mt-1 w-full truncate text-center text-sm font-semibold">{p.name}</span>
              <div
                className={`mt-2 flex w-full items-start justify-center rounded-t-xl border border-gold-400/30 bg-gradient-to-b from-gold-500/40 to-noir-800 pt-2 font-display text-2xl text-gold-200 ${heights[i]}`}
              >
                {match.scores[p.id] ?? 0}
              </div>
            </motion.div>
          ) : (
            <div key={i} className="w-24" />
          ),
        )}
      </div>

      <Card>
        <SectionTitle>{t.final.awards}</SectionTitle>
        <div className="grid grid-cols-2 gap-2">
          {match.awards.map((a, i) => {
            const p = room.players.find((x) => x.id === a.playerId);
            if (!p) return null;
            const meta = t.awards[a.id];
            return (
              <motion.div
                key={a.id}
                initial={{ scale: 0.6, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                transition={{ delay: 1.5 + i * 0.2 }}
                className="rounded-2xl border border-gold-400/20 bg-noir-800/60 p-3 text-center"
              >
                <div className="text-3xl">{meta.icon}</div>
                <div className="label mt-1 !text-[0.65rem]">{meta.title}</div>
                <div className="mt-1 font-semibold" style={{ color: p.color }}>
                  {p.avatar} {p.name}
                </div>
                <div className="text-xs text-gold-200/50">{meta.desc(a.value)}</div>
              </motion.div>
            );
          })}
        </div>
      </Card>

      <Card>
        <SectionTitle>{t.final.ranking}</SectionTitle>
        <ol className="space-y-2">
          {ranked.map((p, i) => (
            <li key={p.id} className="flex items-center gap-3">
              <span className="w-6 font-display text-gold-400">{i + 1}.</span>
              <Avatar player={p} size="xs" ring={false} />
              <span className="flex-1 truncate">{p.name}</span>
              <span className="font-display text-lg text-gold-200">{t.final.pts(match.scores[p.id] ?? 0)}</span>
            </li>
          ))}
        </ol>
      </Card>
    </div>
  );
}
