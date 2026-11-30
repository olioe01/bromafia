import { useEffect } from 'react';
import { Navigate, useParams } from 'react-router-dom';
import { clientGames } from '../games/registry';
import { useT } from '../i18n';
import { AppShell } from '../layouts/AppShell';
import { useGameStore } from '../stores/gameStore';
import { FinalResults } from './room/FinalResults';
import { Lobby } from './room/Lobby';
import { RoundResult } from './room/RoundResult';

/** A szoba fő képernyője: lobby → játék → forduló eredmény → végeredmény. */
export function RoomPage() {
  const t = useT();
  const { code = '' } = useParams();
  const session = useGameStore((s) => s.session);
  const room = useGameStore((s) => s.room);
  const match = useGameStore((s) => s.match);
  const game = useGameStore((s) => s.game);
  const kicked = useGameStore((s) => s.kicked);

  useEffect(() => {
    // Képernyő ébren tartása játék közben, ahol támogatott.
    let lock: { release(): Promise<void> } | null = null;
    const nav = navigator as Navigator & { wakeLock?: { request(type: 'screen'): Promise<{ release(): Promise<void> }> } };
    nav.wakeLock?.request('screen').then((l) => (lock = l)).catch(() => {});
    return () => void lock?.release();
  }, []);

  if (kicked) return <Navigate to="/" replace />;
  if (!session || session.roomCode !== code.toUpperCase()) return <Navigate to={`/join/${code}`} replace />;
  if (!room || room.code !== session.roomCode) {
    return (
      <AppShell>
        <div className="grid min-h-[60dvh] place-items-center text-gold-200/60">
          <span className="animate-pulse font-display text-xl uppercase tracking-widest">{t.common.loading}</span>
        </div>
      </AppShell>
    );
  }

  const isHost = room.hostId === session.playerId;

  if (!match) return <AppShell><Lobby room={room} meId={session.playerId} /></AppShell>;
  if (match.status === 'finished') {
    return <AppShell><FinalResults room={room} match={match} isHost={isHost} /></AppShell>;
  }
  if (match.status === 'roundResult' && match.lastResult) {
    return (
      <AppShell>
        <RoundResult room={room} match={match} game={game} meId={session.playerId} isHost={isHost} />
      </AppShell>
    );
  }
  const mod = game ? clientGames[game.gameId] : null;
  return (
    <AppShell>
      {mod && game ? (
        <mod.Player state={game} players={room.players} meId={session.playerId} isHost={isHost} />
      ) : (
        <p className="py-20 text-center text-gold-200/50">{t.common.loading}</p>
      )}
    </AppShell>
  );
}
