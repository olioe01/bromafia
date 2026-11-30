import { motion } from 'motion/react';
import { useState } from 'react';
import type { PublicPlayer, VotingView } from '@shared/types/index';
import { useT } from '../i18n';
import { act } from '../services/connection';
import { haptic } from '../services/haptics';
import { sfx } from '../services/sound';
import { PlayerPicker } from './PlayerPicker';
import { Button } from './ui/Button';
import { Card } from './ui/Card';

interface Props {
  voting: VotingView;
  players: PublicPlayer[];
  meId: string;
}

/** Titkos szavazás: kiválasztás + megerősítés, utána csak a haladás látszik. */
export function VotePanel({ voting, players, meId }: Props) {
  const t = useT();
  const [selected, setSelected] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const hasVoted = voting.votedPlayerIds.includes(meId);
  const candidates = players.filter((p) => voting.candidates.includes(p.id));
  const selectedPlayer = players.find((p) => p.id === selected);

  const submit = async () => {
    if (!selected) return;
    setSending(true);
    const ok = await act({ type: 'vote', targetId: selected });
    setSending(false);
    if (ok) {
      sfx.vote();
      haptic.success();
    }
  };

  return (
    <div className="space-y-4">
      <div className="text-center">
        <motion.h2
          key={String(voting.isRevote)}
          initial={{ scale: 1.3, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          className="font-display text-3xl uppercase tracking-wide text-gold-gradient"
        >
          {voting.isRevote ? t.vote.revoteTitle : t.vote.title}
        </motion.h2>
        <p className="mt-1 text-sm text-gold-200/60">{voting.isRevote ? t.vote.revoteHint : t.vote.secret}</p>
      </div>

      {hasVoted ? (
        <Card className="text-center">
          <div className="mb-2 text-4xl">🗳️</div>
          <p className="text-gold-100">{t.vote.voted}</p>
        </Card>
      ) : (
        <>
          <PlayerPicker
            players={candidates}
            selectedId={selected}
            disabledIds={[meId]}
            onPick={(id) => setSelected(id)}
          />
          <Button block size="lg" disabled={!selected || sending} onClick={submit}>
            {selectedPlayer ? t.vote.confirm(selectedPlayer.name) : t.vote.pick}
          </Button>
        </>
      )}

      <VoteProgress voting={voting} players={players} />
    </div>
  );
}

export function VoteProgress({ voting, players }: { voting: VotingView; players: PublicPlayer[] }) {
  const t = useT();
  return (
    <div className="text-center">
      <p className="label mb-2">{t.vote.progress(voting.votedPlayerIds.length, voting.eligibleCount)}</p>
      <div className="flex flex-wrap justify-center gap-1.5">
        {players.map((p) => (
          <span
            key={p.id}
            className="h-2.5 w-2.5 rounded-full transition-colors"
            style={{ background: voting.votedPlayerIds.includes(p.id) ? p.color : '#301c1f' }}
          />
        ))}
      </div>
    </div>
  );
}
