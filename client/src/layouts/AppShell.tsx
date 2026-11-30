import clsx from 'clsx';
import { type ReactNode, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Avatar } from '../components/Avatar';
import { useT } from '../i18n';
import { leaveRoom } from '../services/connection';
import { isMuted, onMuteChange, setMuted } from '../services/sound';
import { useGameStore, useMe } from '../stores/gameStore';

/** Telefonos keret: felső sáv (szobakód, hang, kilépés) + középre igazított tartalom. */
export function AppShell({ children, wide }: { children: ReactNode; wide?: boolean }) {
  const t = useT();
  const navigate = useNavigate();
  const room = useGameStore((s) => s.room);
  const match = useGameStore((s) => s.match);
  const me = useMe();
  const [muted, setMutedState] = useState(isMuted());
  useEffect(() => onMuteChange(setMutedState), []);

  const myScore = me && match ? (match.scores[me.id] ?? 0) : null;

  return (
    <div className="flex min-h-dvh flex-col">
      <header className="sticky top-0 z-30 border-b border-gold-400/10 bg-noir-950/80 backdrop-blur-md">
        <div className={clsx('mx-auto flex items-center gap-3 px-4 py-2.5', wide ? 'max-w-5xl' : 'max-w-xl')}>
          <span className="font-display text-lg font-bold tracking-wider text-gold-gradient">BRO♠MAFIA</span>
          {room && (
            <span className="rounded-lg border border-gold-400/20 px-2 py-0.5 font-display tracking-[0.25em] text-gold-300">
              {room.code}
            </span>
          )}
          <div className="ml-auto flex items-center gap-2">
            {myScore !== null && (
              <span className="rounded-lg bg-gold-400/10 px-2 py-0.5 font-display text-gold-300">{myScore} p</span>
            )}
            <button
              type="button"
              aria-label={muted ? t.common.soundOn : t.common.soundOff}
              onClick={() => setMuted(!muted)}
              className="grid h-9 w-9 place-items-center rounded-xl bg-noir-800 text-lg"
            >
              {muted ? '🔇' : '🔊'}
            </button>
            {me && (
              <button
                type="button"
                title={t.common.leave}
                onClick={async () => {
                  if (!window.confirm(t.common.leaveConfirm)) return;
                  await leaveRoom();
                  navigate('/');
                }}
              >
                <Avatar player={me} size="xs" />
              </button>
            )}
          </div>
        </div>
      </header>
      <main className={clsx('safe-bottom mx-auto w-full flex-1 px-4 pt-4', wide ? 'max-w-5xl' : 'max-w-xl')}>
        {children}
      </main>
    </div>
  );
}
