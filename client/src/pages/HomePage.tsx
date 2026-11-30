import { motion } from 'motion/react';
import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ROOM_CODE_LENGTH } from '@shared/constants/index';
import { Logo } from '../components/Logo';
import { ProfileForm, useProfile } from '../components/ProfileForm';
import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import { useT } from '../i18n';
import { createRoom, joinRoom } from '../services/connection';
import { useGameStore } from '../stores/gameStore';

export function HomePage() {
  const t = useT();
  const navigate = useNavigate();
  const profile = useProfile();
  const session = useGameStore((s) => s.session);
  const kicked = useGameStore((s) => s.kicked);
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);

  const run = async (fn: () => Promise<string | null>) => {
    if (!profile.valid || busy) return;
    profile.persist();
    setBusy(true);
    const roomCode = await fn();
    setBusy(false);
    if (roomCode) navigate(`/room/${roomCode}`);
  };

  return (
    <div className="safe-bottom mx-auto flex min-h-dvh max-w-md flex-col px-5 pt-10">
      <Logo size="lg" />
      <motion.p
        initial={{ opacity: 0 }}
        animate={{ opacity: 1, transition: { delay: 0.3 } }}
        className="mt-3 text-center text-sm italic text-gold-200/60"
      >
        {t.tagline}
      </motion.p>

      {kicked && (
        <p className="mt-6 rounded-2xl border border-blood-500/40 bg-blood-700/30 p-3 text-center text-sm">
          {kicked === 'kicked' ? t.errors.kicked : t.errors.closed}
        </p>
      )}

      {session && (
        <Button className="mt-6" variant="gold" block onClick={() => navigate(`/room/${session.roomCode}`)}>
          {t.home.rejoin(session.roomCode)}
        </Button>
      )}

      <Card className="mt-6 space-y-5">
        <ProfileForm state={profile} />
        <Button block size="lg" disabled={!profile.valid || busy} onClick={() => run(() => createRoom(profile.profile))}>
          🎩 {t.home.create}
        </Button>
        <div className="flex items-center gap-3 text-xs uppercase tracking-widest text-gold-200/30">
          <span className="h-px flex-1 bg-gold-400/15" />
          {t.home.or}
          <span className="h-px flex-1 bg-gold-400/15" />
        </div>
        <div className="flex gap-2">
          <input
            value={code}
            onChange={(e) => setCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, ROOM_CODE_LENGTH))}
            placeholder={t.home.codePlaceholder}
            aria-label={t.home.roomCode}
            autoCapitalize="characters"
            className="w-0 flex-1 rounded-2xl border border-gold-400/25 bg-noir-900/80 px-4 py-3 text-center font-display text-2xl tracking-[0.4em] text-gold-200 placeholder:text-gold-200/20 focus:border-gold-400 focus:outline-none"
          />
          <Button
            variant="gold"
            disabled={!profile.valid || code.length !== ROOM_CODE_LENGTH || busy}
            onClick={() => run(() => joinRoom(code, profile.profile))}
          >
            {t.home.join}
          </Button>
        </div>
      </Card>

      <p className="mt-6 text-center text-xs leading-relaxed text-gold-200/40">{t.home.howTo}</p>
      <Link to="/tv" className="mt-3 mb-6 text-center text-sm text-gold-400/70 underline decoration-dotted">
        📺 {t.home.tvMode}
      </Link>
    </div>
  );
}
