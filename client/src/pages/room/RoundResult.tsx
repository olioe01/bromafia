import clsx from 'clsx';
import { motion } from 'motion/react';
import { useEffect } from 'react';
import type { GameStateMessage, MatchView, RoomView } from '@shared/types/index';
import { Avatar } from '../../components/Avatar';
import { Confetti } from '../../components/Confetti';
import { Button } from '../../components/ui/Button';
import { Card, SectionTitle } from '../../components/ui/Card';
import { clientGames } from '../../games/registry';
import { useT } from '../../i18n';
import { call } from '../../services/connection';
import { haptic } from '../../services/haptics';
import { sfx } from '../../services/sound';
import { PenaltyPanel } from './PenaltyPanel';
import { VoteBreakdown } from './VoteBreakdown';

interface Props {
  room: RoomView;
  match: MatchView;
  game: GameStateMessage | null;
  meId: string;
  isHost: boolean;
}

/** Forduló vége: drámai szerepfelfedés, szavazatok, pontok, (ivós mód). */
export function RoundResult({ room, match, game, meId, isHost }: Props) {
  const t = useT();
  const r = match.lastResult!;
  const players = room.players;
  const iWasImpostor = r.impostorIds.includes(meId);
  const won = (r.winner === 'impostor') === iWasImpostor;
  const impostors = r.impostorIds.map((id) => players.find((p) => p.id === id)).filter(Boolean);
  const mod = clientGames[r.gameId];
  const isLast = match.roundIndex >= match.totalRounds - 1;

  useEffect(() => {
    sfx.drumroll();
    const id = setTimeout(() => {
      if (won) {
        sfx.win();
        haptic.success();
      } else {
        sfx.lose();
        haptic.fail();
      }
    }, 1100);
    return () => clearTimeout(id);
  }, [won, r.roundIndex]);

  return (
    <div className="space-y-4 pb-8">
      <Confetti variant={won ? 'win' : 'lose'} />
      <p className="label text-center">
        {t.result.round(match.roundIndex + 1, match.totalRounds)} · {t.games[r.gameId].icon} {t.games[r.gameId].name}
      </p>

      <motion.div
        initial={{ scale: 3, opacity: 0, rotate: -6 }}
        animate={{ scale: 1, opacity: 1, rotate: 0 }}
        transition={{ delay: 1.0, type: 'spring', damping: 12 }}
        className="text-center"
      >
        <h1
          className={clsx(
            'font-display text-7xl font-bold uppercase tracking-wide',
            won ? 'text-gold-gradient' : 'text-blood-500 drop-shadow-[0_0_30px_rgb(220_31_60/0.6)]',
          )}
        >
          {won ? t.result.victory : t.result.defeat}
        </h1>
        <p className="mt-1 font-display text-xl uppercase tracking-wide text-gold-200">{r.headline}</p>
      </motion.div>

      <Card className="felt text-center">
        <p className="label">{impostors.length > 1 ? t.result.impostorsWere : t.result.impostorWas}</p>
        <div className="mt-3 flex justify-center gap-6">
          {impostors.map((p, i) => (
            <motion.div
              key={p!.id}
              initial={{ rotateY: 180, opacity: 0 }}
              animate={{ rotateY: 0, opacity: 1 }}
              transition={{ delay: 0.4 + i * 0.3, duration: 0.6 }}
              className="flex flex-col items-center gap-2"
            >
              <Avatar player={p!} size="xl" />
              <span className="font-display text-2xl text-gold-200">{p!.name}</span>
              {r.caughtIds.includes(p!.id) && (
                <span className="rounded-full bg-blood-600 px-2 py-0.5 text-xs uppercase text-white">{t.result.caught}</span>
              )}
            </motion.div>
          ))}
        </div>
        <ul className="mt-4 space-y-1 text-sm text-gold-100/80">
          {r.details.map((d, i) => (
            <motion.li key={i} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 1.4 + i * 0.15 }}>
              {d}
            </motion.li>
          ))}
        </ul>
      </Card>

      {mod.ResultExtra && game && <mod.ResultExtra state={{ ...game, private: null }} players={players} />}

      <Card>
        <SectionTitle>{t.result.votes}</SectionTitle>
        <VoteBreakdown votes={r.votes} players={players} impostorIds={r.impostorIds} />
      </Card>

      <Card>
        <SectionTitle>{t.result.points}</SectionTitle>
        <ul className="space-y-1.5">
          {[...players]
            .sort((a, b) => (match.scores[b.id] ?? 0) - (match.scores[a.id] ?? 0))
            .map((p) => {
              const delta = r.scoreDeltas[p.id] ?? 0;
              return (
                <li key={p.id} className="flex items-center gap-3">
                  <Avatar player={p} size="xs" ring={false} />
                  <span className="flex-1 truncate">{p.name}</span>
                  {delta !== 0 && (
                    <motion.span
                      initial={{ y: 8, opacity: 0 }}
                      animate={{ y: 0, opacity: 1 }}
                      transition={{ delay: 1.8 }}
                      className={clsx('font-display', delta > 0 ? 'text-gold-300' : 'text-blood-400')}
                    >
                      {delta > 0 ? `+${delta}` : delta}
                    </motion.span>
                  )}
                  <span className="w-10 text-right font-display text-lg text-gold-200 tabular-nums">
                    {match.scores[p.id] ?? 0}
                  </span>
                </li>
              );
            })}
        </ul>
      </Card>

      {r.penaltyPlayerIds.length > 0 && <PenaltyPanel match={match} players={players} meId={meId} />}

      {isHost ? (
        <Button block size="lg" variant="gold" onClick={() => call('match:next', {})}>
          {isLast ? `🏆 ${t.result.finalResults}` : `▶ ${t.result.nextRound}`}
        </Button>
      ) : (
        <p className="text-center text-sm text-gold-200/50">{t.result.waitingHost}</p>
      )}
    </div>
  );
}
