import { motion } from 'motion/react';
import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ROOM_CODE_LENGTH } from '@shared/constants/index';
import { Avatar } from '../components/Avatar';
import { Logo } from '../components/Logo';
import { QRJoin } from '../components/QRJoin';
import { Button } from '../components/ui/Button';
import { Card, SectionTitle } from '../components/ui/Card';
import { clientGames } from '../games/registry';
import { useT } from '../i18n';
import { watchRoom } from '../services/connection';
import { useGameStore } from '../stores/gameStore';
import { FinalBoard } from './room/FinalResults';
import { VoteBreakdown } from './room/VoteBreakdown';

/** Központi TV / monitor nézet – kizárólag publikus információ, szerepek soha. */
export function DisplayPage() {
  const t = useT();
  const { code } = useParams();
  const navigate = useNavigate();
  const [input, setInput] = useState('');
  const room = useGameStore((s) => s.room);
  const match = useGameStore((s) => s.match);
  const game = useGameStore((s) => s.game);
  const status = useGameStore((s) => s.status);

  useEffect(() => {
    if (code && status === 'connected') void watchRoom(code);
  }, [code, status]);

  if (!code) {
    return (
      <div className="mx-auto flex min-h-dvh max-w-md flex-col justify-center gap-6 px-6">
        <Logo />
        <Card className="space-y-4">
          <p className="text-center">{t.home.tvPrompt}</p>
          <input
            value={input}
            onChange={(e) => setInput(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, ROOM_CODE_LENGTH))}
            className="w-full rounded-2xl border border-gold-400/25 bg-noir-900 px-4 py-3 text-center font-display text-3xl tracking-[0.4em]"
          />
          <Button block disabled={input.length !== ROOM_CODE_LENGTH} onClick={() => navigate(`/tv/${input}`)}>
            📺 {t.display.connectTitle}
          </Button>
        </Card>
      </div>
    );
  }

  if (!room) {
    return <div className="grid min-h-dvh place-items-center font-display text-3xl text-gold-200/50">{t.common.loading}</div>;
  }

  const players = room.players;
  let content: React.ReactNode;
  if (!match) {
    content = (
      <div className="grid items-center gap-12 lg:grid-cols-2">
        <div className="flex flex-col items-center gap-6">
          <p className="font-display text-4xl uppercase text-gold-200">{t.display.joinAt}</p>
          <QRJoin code={room.code} size={320} showOptions={false} />
          <p className="font-display text-8xl tracking-[0.25em] text-gold-gradient">{room.code}</p>
        </div>
        <div>
          <p className="label mb-4 text-lg">{t.lobby.players} · {players.length}/12</p>
          <div className="grid grid-cols-3 gap-6">
            {players.map((p) => (
              <motion.div key={p.id} layout initial={{ scale: 0 }} animate={{ scale: 1 }} className="flex flex-col items-center gap-2">
                <Avatar player={p} size="lg" />
                <span className="text-xl">{p.name}{p.ready && ' ✓'}</span>
              </motion.div>
            ))}
          </div>
          {players.length === 0 && <p className="text-2xl text-gold-200/50">{t.display.waiting}</p>}
        </div>
      </div>
    );
  } else if (match.status === 'finished') {
    content = <FinalBoard room={room} match={match} big />;
  } else if (match.status === 'roundResult' && match.lastResult) {
    const r = match.lastResult;
    const mod = clientGames[r.gameId];
    content = (
      <div className="grid gap-10 lg:grid-cols-2">
        <div className="space-y-6 text-center">
          <motion.h1 initial={{ scale: 3, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ delay: 0.8 }}
            className="font-display text-7xl uppercase text-gold-gradient">{r.headline}</motion.h1>
          <div className="flex justify-center gap-10">
            {r.impostorIds.map((id) => {
              const p = players.find((x) => x.id === id);
              return p ? (
                <motion.div key={id} initial={{ rotateY: 180, opacity: 0 }} animate={{ rotateY: 0, opacity: 1 }} transition={{ delay: 0.4, duration: 0.7 }}
                  className="flex flex-col items-center gap-3">
                  <Avatar player={p} size="xl" />
                  <span className="font-display text-4xl">🎭 {p.name}</span>
                </motion.div>
              ) : null;
            })}
          </div>
          <ul className="space-y-2 text-2xl text-gold-100/80">{r.details.map((d, i) => <li key={i}>{d}</li>)}</ul>
          {mod.ResultExtra && game && <mod.ResultExtra state={{ ...game, private: null }} players={players} />}
        </div>
        <Card>
          <SectionTitle>{t.result.votes}</SectionTitle>
          <VoteBreakdown votes={r.votes} players={players} impostorIds={r.impostorIds} />
        </Card>
      </div>
    );
  } else {
    const mod = game ? clientGames[game.gameId] : null;
    content = mod && game ? <mod.Display state={{ ...game, private: null }} players={players} /> : null;
  }

  return (
    <div className="min-h-dvh px-10 py-8">
      <div className="mb-8 flex items-center justify-between">
        <Logo size="sm" />
        {match && (
          <span className="font-display text-2xl text-gold-300">
            {t.games[match.gameId].icon} {t.games[match.gameId].name} · {t.result.round(match.roundIndex + 1, match.totalRounds)}
          </span>
        )}
        <span className="rounded-xl border border-gold-400/30 px-4 py-1 font-display text-3xl tracking-[0.3em] text-gold-300">{room.code}</span>
      </div>
      {content}
    </div>
  );
}
