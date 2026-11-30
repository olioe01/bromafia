import { motion } from 'motion/react';
import { useState } from 'react';
import { IMPOSTOR_GUESS_MAX_LENGTH } from '@shared/constants/index';
import type { FakeArtistPrivate, FakeArtistPublic } from '@shared/types/index';
import { PhaseTimer } from '../../components/PhaseTimer';
import { PlayerTag } from '../../components/PlayerTag';
import { ReadyButton } from '../../components/ReadyButton';
import { RoleCard } from '../../components/RoleCard';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { VotePanel } from '../../components/VotePanel';
import { useMyTurnAlert, usePhaseEffects } from '../../hooks/usePhaseEffects';
import { useT } from '../../i18n';
import { act } from '../../services/connection';
import { sfx } from '../../services/sound';
import type { GamePlayerProps } from '../types';
import { DrawingCanvas } from './DrawingCanvas';
import { TurnOrder } from './TurnOrder';

function RoleContent({ priv }: { priv: FakeArtistPrivate }) {
  const t = useT();
  return (
    <>
      <p className="label">{t.fakeArtist.category}</p>
      <p className="font-display text-2xl uppercase text-gold-200">{priv.category}</p>
      {priv.role === 'crew' ? (
        <>
          <p className="label mt-3">{t.fakeArtist.word}</p>
          <p className="font-display text-5xl uppercase text-gold-gradient">{priv.word}</p>
        </>
      ) : (
        <>
          <p className="mt-3 font-display text-3xl uppercase text-blood-400">🎨 {t.fakeArtist.impostorTitle}</p>
          <p className="text-sm text-gold-100/80">{t.fakeArtist.impostorText}</p>
        </>
      )}
    </>
  );
}

export function FakeArtistPlayer({ state, players, meId, isHost }: GamePlayerProps<FakeArtistPublic, FakeArtistPrivate>) {
  const t = useT();
  const pub = state.public;
  const priv = state.private;
  const me = players.find((p) => p.id === meId);
  const drawer = players.find((p) => p.id === pub.currentDrawerId);
  const myTurn = state.phase === 'drawing' && pub.currentDrawerId === meId;
  const [guess, setGuess] = useState('');
  useMyTurnAlert(myTurn);
  usePhaseEffects(state.phase, { voting: sfx.reveal, impostorGuess: sfx.reveal });

  if (!priv || !me) return null;

  const canvas = (
    <DrawingCanvas
      strokes={pub.strokes}
      canDraw={myTurn}
      myColor={me.color}
      myId={meId}
      turnKey={`${pub.turnIndex}`}
    />
  );

  if (state.phase === 'reveal') {
    return (
      <div className="space-y-5">
        <PhaseTimer endsAt={state.phaseEndsAt} />
        <RoleCard>
          <RoleContent priv={priv} />
        </RoleCard>
        <p className="text-center text-xs text-gold-200/50">{t.fakeArtist.tip}</p>
        <ReadyButton readyIds={pub.readyIds} meId={meId} total={players.length} />
      </div>
    );
  }

  if (state.phase === 'voting' || state.phase === 'revote') {
    return (
      <div className="space-y-4">
        <PhaseTimer endsAt={state.phaseEndsAt} />
        <div className="mx-auto w-3/4">{canvas}</div>
        {pub.voting && <VotePanel voting={pub.voting} players={players} meId={meId} />}
      </div>
    );
  }

  if (state.phase === 'impostorGuess') {
    const accused = players.find((p) => p.id === pub.accusedId);
    return (
      <div className="space-y-4">
        <PhaseTimer endsAt={state.phaseEndsAt} />
        {pub.accusedId === meId ? (
          <Card className="space-y-3 text-center">
            <p className="font-display text-3xl uppercase text-blood-400">{t.fakeArtist.guessTitle}</p>
            <p className="text-sm text-gold-200/70">{t.fakeArtist.guessHint}</p>
            <p className="label">
              {t.fakeArtist.category}: {priv.category}
            </p>
            <input
              value={guess}
              onChange={(e) => setGuess(e.target.value.slice(0, IMPOSTOR_GUESS_MAX_LENGTH))}
              placeholder={t.fakeArtist.guessPlaceholder}
              className="w-full rounded-2xl border border-gold-400/30 bg-noir-900 px-4 py-3 text-center text-xl text-gold-100"
            />
            <Button block size="lg" disabled={!guess.trim()} onClick={() => act({ type: 'guessWord', word: guess })}>
              {t.fakeArtist.guessSend}
            </Button>
          </Card>
        ) : (
          <Card className="text-center">
            <motion.p animate={{ opacity: [0.5, 1, 0.5] }} transition={{ repeat: Infinity, duration: 1.6 }} className="text-lg">
              {t.fakeArtist.guessing(accused?.name ?? '?')}
            </motion.p>
          </Card>
        )}
        {canvas}
      </div>
    );
  }

  return (
    <div className="space-y-3 pb-6">
      <PhaseTimer endsAt={state.phaseEndsAt} />
      <div className="flex items-center justify-between text-sm">
        <span>
          <span className="label">{t.fakeArtist.category}: </span>
          <span className="font-semibold text-gold-200">{pub.category}</span>
        </span>
        {state.phase === 'drawing' && (
          <span className="label">{t.fakeArtist.turn(Math.min(pub.turnIndex + 1, pub.totalTurns), pub.totalTurns)}</span>
        )}
      </div>

      {state.phase === 'drawing' &&
        (myTurn ? (
          <motion.p
            initial={{ scale: 0.8, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            className="rounded-2xl bg-gold-400/15 py-2 text-center font-display text-lg uppercase text-gold-300"
          >
            ✏️ {t.fakeArtist.yourTurn}
          </motion.p>
        ) : (
          <p className="text-center">
            <PlayerTag player={drawer} /> <span className="text-gold-200/70">{t.fakeArtist.drawing('').trim()}</span>
          </p>
        ))}

      {canvas}
      <TurnOrder order={pub.turnOrder} players={players} currentId={pub.currentDrawerId} />

      {state.phase === 'discussion' && (
        <Card className="space-y-3 text-center">
          <p className="font-display text-2xl uppercase text-gold-gradient">{t.fakeArtist.discussion}</p>
          <ReadyButton readyIds={pub.readyIds} meId={meId} total={players.length} label={t.fakeArtist.readyToVote} />
        </Card>
      )}

      <RoleCard compact>
        <RoleContent priv={priv} />
      </RoleCard>

      {isHost && state.phase === 'drawing' && (
        <div className="text-center">
          <Button size="sm" variant="ghost" onClick={() => act({ type: 'hostSkipTurn' })}>
            ⏭ {t.fakeArtist.skipTurn}
          </Button>
        </div>
      )}
    </div>
  );
}
