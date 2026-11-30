import { motion } from 'motion/react';
import { useState } from 'react';
import { TEXT_ANSWER_MAX_LENGTH } from '@shared/constants/index';
import type { FakinItPrivate, FakinItPublic, PublicPlayer } from '@shared/types/index';
import { BigCountdown } from '../../components/BigCountdown';
import { PhaseTimer } from '../../components/PhaseTimer';
import { PlayerTag } from '../../components/PlayerTag';
import { ReadyButton } from '../../components/ReadyButton';
import { RoleCard } from '../../components/RoleCard';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { VotePanel } from '../../components/VotePanel';
import { usePhaseEffects } from '../../hooks/usePhaseEffects';
import { useT } from '../../i18n';
import { act } from '../../services/connection';
import { haptic } from '../../services/haptics';
import { sfx } from '../../services/sound';
import type { GamePlayerProps } from '../types';

/** Feladatkártya – impostornál és normál játékosnál PONTOSAN azonos elrendezés. */
function TaskCard({ priv }: { priv: FakinItPrivate }) {
  const t = useT();
  return (
    <>
      {/* Ugyanaz a stílus és méret mindkét szerepnél: messziről ne lehessen megkülönböztetni. */}
      <p className="label">{priv.isImpostor ? t.fakinIt.impostorTitle : t.fakinIt.crewTitle}</p>
      <p className="font-display text-2xl leading-snug text-gold-100">{priv.cardText}</p>
    </>
  );
}

function TaskTypeBadge({ type }: { type: FakinItPublic['taskType'] }) {
  const t = useT();
  const meta = t.taskTypes[type];
  return (
    <div className="flex items-center justify-center gap-3">
      <span className="text-4xl">{meta.icon}</span>
      <span className="font-display text-2xl uppercase tracking-wide text-gold-gradient">{meta.label}</span>
    </div>
  );
}

export function FakinItPlayer({ state, players, meId }: GamePlayerProps<FakinItPublic, FakinItPrivate>) {
  const t = useT();
  const pub = state.public;
  const priv = state.private;
  const [answer, setAnswer] = useState('');
  usePhaseEffects(state.phase, {
    action: () => {
      sfx.go();
      haptic.turn();
    },
    explain: sfx.reveal,
    voting: sfx.reveal,
  });

  if (!priv) return null;
  const header = (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <span className="label">{t.fakinIt.task(pub.taskIndex + 1, pub.totalTasks)}</span>
      </div>
      <PhaseTimer endsAt={state.phaseEndsAt} />
    </div>
  );

  switch (state.phase) {
    case 'prompt':
      return (
        <div className="space-y-5">
          {header}
          <TaskTypeBadge type={pub.taskType} />
          <RoleCard>
            <TaskCard priv={priv} />
          </RoleCard>
          <ReadyButton readyIds={pub.readyIds} meId={meId} total={players.length} label={t.fakinIt.readyForAction} />
          {pub.skipsLeft > 0 && (
            <div className="text-center">
              <Button size="sm" variant="ghost" onClick={() => act({ type: 'skip' })}>
                ⏭ {t.fakinIt.skip(pub.skipsLeft)}
              </Button>
            </div>
          )}
        </div>
      );

    case 'countdown':
      return (
        <div className="space-y-4">
          <TaskTypeBadge type={pub.taskType} />
          <BigCountdown endsAt={state.phaseEndsAt} label={t.fakinIt.getReady} />
        </div>
      );

    case 'action':
      if (pub.taskType === 'TEXT') {
        return (
          <div className="space-y-4">
            {header}
            <RoleCard compact>
              <TaskCard priv={priv} />
            </RoleCard>
            {priv.myAnswer ? (
              <Card className="text-center">
                <p className="text-gold-100">{t.fakinIt.sent}</p>
                <p className="mt-2 font-display text-xl text-gold-300">„{priv.myAnswer}”</p>
              </Card>
            ) : (
              <Card className="space-y-3">
                <textarea
                  value={answer}
                  onChange={(e) => setAnswer(e.target.value.slice(0, TEXT_ANSWER_MAX_LENGTH))}
                  rows={2}
                  placeholder={t.fakinIt.answerPlaceholder}
                  className="w-full resize-none rounded-2xl border border-gold-400/30 bg-noir-900 px-4 py-3 text-lg text-gold-100"
                />
                <Button block size="lg" disabled={!answer.trim()} onClick={() => act({ type: 'answer', text: answer })}>
                  {t.fakinIt.send}
                </Button>
              </Card>
            )}
            <p className="label text-center">{t.fakinIt.submitted(pub.submittedIds.length, players.length)}</p>
          </div>
        );
      }
      return (
        <div className="space-y-4 text-center">
          {header}
          <motion.div
            initial={{ scale: 3, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={{ type: 'spring', damping: 10 }}
            className="py-6"
          >
            <div className="text-[7rem] leading-none">{t.taskTypes[pub.taskType].icon}</div>
            <p className="mt-2 font-display text-7xl font-bold uppercase text-gold-gradient">{t.fakinIt.now}</p>
            <p className="mt-2 text-xl text-gold-100">{t.taskTypes[pub.taskType].action}</p>
          </motion.div>
          <RoleCard compact>
            <TaskCard priv={priv} />
          </RoleCard>
        </div>
      );

    case 'explain':
      return (
        <div className="space-y-4">
          {header}
          <ExplainCard pub={pub} players={players} />
          <ReadyButton readyIds={pub.readyIds} meId={meId} total={players.length} label={t.fakinIt.continue} />
        </div>
      );

    case 'voting':
    case 'revote':
      return pub.voting ? (
        <div className="space-y-4">
          <PhaseTimer endsAt={state.phaseEndsAt} />
          <VotePanel voting={pub.voting} players={players} meId={meId} />
        </div>
      ) : null;

    default:
      return null;
  }
}

export function ExplainCard({ pub, players, big }: { pub: FakinItPublic; players: PublicPlayer[]; big?: boolean }) {
  const t = useT();
  return (
    <Card className="felt space-y-4 text-center">
      <p className="label">{t.fakinIt.theQuestion}</p>
      <motion.p
        initial={{ y: 10, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        className={`font-display leading-snug text-gold-gradient ${big ? 'text-6xl' : 'text-2xl'}`}
      >
        {pub.revealedPrompt}
      </motion.p>
      {pub.answers && (
        <div className="space-y-2 text-left">
          <p className="label">{t.fakinIt.answers}</p>
          {pub.answers.map((a, i) => (
            <motion.div
              key={a.playerId}
              initial={{ x: -20, opacity: 0 }}
              animate={{ x: 0, opacity: 1 }}
              transition={{ delay: 0.3 + i * 0.25 }}
              className={`flex items-baseline gap-2 rounded-xl bg-noir-900/60 px-3 py-2 ${big ? 'text-3xl' : ''}`}
            >
              <PlayerTag player={players.find((p) => p.id === a.playerId)} />
              <span className="text-gold-100">{a.text || <i className="text-gold-200/40">{t.fakinIt.noAnswer}</i>}</span>
            </motion.div>
          ))}
        </div>
      )}
      <p className="text-sm text-gold-200/70">{t.fakinIt.explain}</p>
    </Card>
  );
}
