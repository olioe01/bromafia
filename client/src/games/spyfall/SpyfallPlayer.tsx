import { motion } from 'motion/react';
import { useState } from 'react';
import type { SpyfallPrivate, SpyfallPublic } from '@shared/types/index';
import { PhaseTimer } from '../../components/PhaseTimer';
import { PlayerPicker } from '../../components/PlayerPicker';
import { PlayerTag } from '../../components/PlayerTag';
import { ReadyButton } from '../../components/ReadyButton';
import { RoleCard } from '../../components/RoleCard';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { Modal } from '../../components/ui/Modal';
import { VotePanel } from '../../components/VotePanel';
import { useMyTurnAlert, usePhaseEffects } from '../../hooks/usePhaseEffects';
import { useT } from '../../i18n';
import { act } from '../../services/connection';
import { sfx } from '../../services/sound';
import type { GamePlayerProps } from '../types';

export function SpyfallRoleContent({ priv }: { priv: SpyfallPrivate }) {
  const t = useT();
  if (priv.role === 'impostor') {
    return (
      <>
        <div className="text-6xl">🕵️</div>
        <p className="font-display text-3xl uppercase text-blood-400">{t.spyfall.impostorTitle}</p>
        <p className="text-sm text-gold-100/80">{t.spyfall.impostorText}</p>
      </>
    );
  }
  return (
    <>
      <p className="label">{t.spyfall.revealCrewTitle}</p>
      <p className="font-display text-4xl uppercase leading-tight text-gold-gradient">{priv.locationName}</p>
      {priv.roleName && (
        <>
          <p className="label mt-3">{t.spyfall.yourRole}</p>
          <p className="font-display text-2xl text-gold-100">{priv.roleName}</p>
        </>
      )}
    </>
  );
}

export function SpyfallPlayer({ state, players, meId, isHost }: GamePlayerProps<SpyfallPublic, SpyfallPrivate>) {
  const t = useT();
  const pub = state.public;
  const priv = state.private;
  const [suggestion, setSuggestion] = useState<string | null>(null);
  const [guessOpen, setGuessOpen] = useState(false);
  const [guessId, setGuessId] = useState<string | null>(null);
  const [showLocations, setShowLocations] = useState(false);
  const find = (id: string | null) => players.find((p) => p.id === id);
  const iAmAsker = state.phase === 'questioning' && pub.askerId === meId && !pub.targetId;
  const iAmTarget = state.phase === 'questioning' && pub.targetId === meId;
  useMyTurnAlert(iAmAsker || iAmTarget);
  usePhaseEffects(state.phase, { voting: sfx.reveal, revote: sfx.reveal });

  if (!priv) return null;

  if (state.phase === 'reveal') {
    return (
      <div className="space-y-5">
        <PhaseTimer endsAt={state.phaseEndsAt} />
        <RoleCard>
          <SpyfallRoleContent priv={priv} />
        </RoleCard>
        <ReadyButton readyIds={pub.readyIds} meId={meId} total={players.length} />
      </div>
    );
  }

  if (state.phase === 'voting' || state.phase === 'revote') {
    return pub.voting ? (
      <div className="space-y-4">
        <PhaseTimer endsAt={state.phaseEndsAt} />
        <VotePanel voting={pub.voting} players={players} meId={meId} />
      </div>
    ) : null;
  }

  // Kérdezési szakasz
  const asker = find(pub.askerId);
  const target = find(pub.targetId);
  const iRequested = pub.voteRequestIds.includes(meId);
  const disabledTargets = [meId, ...(players.length > 2 && pub.previousAskerId ? [pub.previousAskerId] : [])];

  return (
    <div className="space-y-4 pb-6">
      <PhaseTimer endsAt={state.phaseEndsAt} />

      <Card className="text-center">
        {iAmAsker ? (
          <div className="space-y-4">
            <motion.p
              initial={{ scale: 0.8 }}
              animate={{ scale: 1 }}
              className="font-display text-2xl uppercase text-gold-gradient"
            >
              {t.spyfall.youAsk}
            </motion.p>
            <PlayerPicker players={players} disabledIds={disabledTargets} onPick={(id) => act({ type: 'ask', targetId: id })} />
            {pub.previousAskerId && <p className="text-xs text-gold-200/40">{t.spyfall.noBackAsk}</p>}
          </div>
        ) : target ? (
          <div className="space-y-4">
            <p className="label">{t.spyfall.asker}</p>
            <div className="flex items-center justify-center gap-3 text-lg">
              <PlayerTag player={asker} size="sm" />
              <span className="text-2xl text-gold-400">→</span>
              <PlayerTag player={target} size="sm" />
            </div>
            {iAmTarget && (
              <>
                <p className="text-gold-100">{t.spyfall.youAreAsked(asker?.name ?? '?')}</p>
                <Button block size="lg" variant="gold" onClick={() => act({ type: 'answered' })}>
                  ✅ {t.spyfall.answered}
                </Button>
              </>
            )}
            {pub.askerId === meId && (
              <Button size="sm" variant="ghost" onClick={() => act({ type: 'answered' })}>
                {t.spyfall.answered}
              </Button>
            )}
          </div>
        ) : (
          <p className="py-4 text-gold-100">{t.spyfall.waitAsk(asker?.name ?? '?')}</p>
        )}
      </Card>

      {(iAmAsker || pub.askerId === meId) && (
        <div className="text-center">
          <Button
            size="sm"
            variant="ghost"
            onClick={() => setSuggestion(pub.suggestions[Math.floor(Math.random() * pub.suggestions.length)] ?? null)}
          >
            {t.spyfall.suggestion}
          </Button>
          {suggestion && <p className="mt-2 italic text-gold-200">„{suggestion}”</p>}
        </div>
      )}

      <RoleCard compact>
        <SpyfallRoleContent priv={priv} />
      </RoleCard>

      <div className="grid grid-cols-2 gap-2">
        <Button variant={iRequested ? 'danger' : 'dark'} onClick={() => act({ type: 'requestVote' })}>
          🗳 {iRequested ? t.spyfall.cancelVote : t.spyfall.callVote}
        </Button>
        <Button variant="dark" onClick={() => setShowLocations(true)}>
          📍 {t.spyfall.locations}
        </Button>
      </div>
      <p className="text-center text-xs text-gold-200/50">
        {t.spyfall.voteRequests(pub.voteRequestIds.length, pub.voteRequestThreshold)} · {t.spyfall.questions(pub.questionCount)}
      </p>

      {priv.role === 'impostor' && priv.canGuess && (
        <Button block variant="primary" onClick={() => setGuessOpen(true)}>
          🎯 {t.spyfall.guess}
        </Button>
      )}
      {isHost && (
        <div className="text-center">
          <Button size="sm" variant="ghost" onClick={() => act({ type: 'hostSkipAsker' })}>
            ⏭ {t.spyfall.skipAsker}
          </Button>
        </div>
      )}

      <Modal open={showLocations} onClose={() => setShowLocations(false)} title={t.spyfall.locations}>
        <ul className="grid grid-cols-2 gap-1.5 text-sm">
          {pub.locations.map((l) => (
            <li key={l.id} className="rounded-lg bg-noir-700/60 px-2 py-1.5">
              {l.name}
            </li>
          ))}
        </ul>
      </Modal>

      <Modal open={guessOpen} onClose={() => setGuessOpen(false)} title={t.spyfall.guessTitle}>
        <p className="mb-3 text-sm text-blood-400">{t.spyfall.guessWarn}</p>
        <div className="grid max-h-[50dvh] grid-cols-2 gap-1.5 overflow-y-auto">
          {pub.locations.map((l) => (
            <button
              key={l.id}
              type="button"
              onClick={() => setGuessId(l.id)}
              className={`rounded-lg px-2 py-2 text-left text-sm ${guessId === l.id ? 'bg-gold-400/25 ring-1 ring-gold-400' : 'bg-noir-700/60'}`}
            >
              {l.name}
            </button>
          ))}
        </div>
        <Button
          className="mt-4"
          block
          disabled={!guessId}
          onClick={async () => {
            if (guessId && (await act({ type: 'guess', locationId: guessId }))) setGuessOpen(false);
          }}
        >
          {t.spyfall.guessConfirm(pub.locations.find((l) => l.id === guessId)?.name ?? '…')}
        </Button>
      </Modal>
    </div>
  );
}
