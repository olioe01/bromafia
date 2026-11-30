import { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Logo } from '../components/Logo';
import { ProfileForm, useProfile } from '../components/ProfileForm';
import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import { useT } from '../i18n';
import { joinRoom } from '../services/connection';
import { useGameStore } from '../stores/gameStore';

/** QR-kódos csatlakozás: a szobakód már ki van töltve. */
export function JoinPage() {
  const t = useT();
  const { code = '' } = useParams();
  const navigate = useNavigate();
  const profile = useProfile();
  const session = useGameStore((s) => s.session);
  const [busy, setBusy] = useState(false);
  const upper = code.toUpperCase();

  return (
    <div className="safe-bottom mx-auto flex min-h-dvh max-w-md flex-col px-5 pt-10">
      <Logo size="lg" />
      <div className="mt-6 text-center">
        <p className="label">{t.lobby.code}</p>
        <p className="font-display text-5xl tracking-[0.3em] text-gold-300">{upper}</p>
      </div>
      {session?.roomCode === upper && (
        <Button className="mt-4" variant="gold" block onClick={() => navigate(`/room/${upper}`)}>
          {t.home.rejoin(upper)}
        </Button>
      )}
      <Card className="mt-6 space-y-5">
        <ProfileForm state={profile} />
        <Button
          block
          size="lg"
          disabled={!profile.valid || busy}
          onClick={async () => {
            profile.persist();
            setBusy(true);
            const roomCode = await joinRoom(upper, profile.profile);
            setBusy(false);
            if (roomCode) navigate(`/room/${roomCode}`);
          }}
        >
          {t.home.join}
        </Button>
      </Card>
    </div>
  );
}
