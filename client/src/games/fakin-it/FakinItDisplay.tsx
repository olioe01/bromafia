import { motion } from 'motion/react';
import type { FakinItPublic } from '@shared/types/index';
import { BigCountdown } from '../../components/BigCountdown';
import { PhaseTimer } from '../../components/PhaseTimer';
import { VoteProgress } from '../../components/VotePanel';
import { useT } from '../../i18n';
import type { GameDisplayProps } from '../types';
import { ExplainCard } from './FakinItPlayer';

export function FakinItDisplay({ state, players }: GameDisplayProps<FakinItPublic>) {
  const t = useT();
  const pub = state.public;
  const meta = t.taskTypes[pub.taskType];
  return (
    <div className="space-y-8 text-center">
      <p className="label text-xl">{t.fakinIt.task(pub.taskIndex + 1, pub.totalTasks)}</p>
      {state.phase !== 'countdown' && <PhaseTimer endsAt={state.phaseEndsAt} className="mx-auto max-w-3xl" />}
      {(state.phase === 'prompt' || state.phase === 'countdown' || state.phase === 'action') && (
        <div className="flex items-center justify-center gap-6">
          <span className="text-8xl">{meta.icon}</span>
          <span className="font-display text-7xl uppercase text-gold-gradient">{meta.label}</span>
        </div>
      )}
      {state.phase === 'countdown' && <BigCountdown endsAt={state.phaseEndsAt} />}
      {state.phase === 'action' && (
        <motion.p
          initial={{ scale: 3 }}
          animate={{ scale: 1 }}
          className="font-display text-[10rem] font-bold uppercase leading-none text-gold-gradient"
        >
          {pub.taskType === 'TEXT' ? `${pub.submittedIds.length}/${players.length}` : t.fakinIt.now}
        </motion.p>
      )}
      {state.phase === 'explain' && <ExplainCard pub={pub} players={players} big />}
      {pub.voting && (
        <>
          <p className="font-display text-7xl uppercase text-gold-gradient">{pub.voting.isRevote ? t.vote.revoteTitle : t.vote.title}</p>
          <VoteProgress voting={pub.voting} players={players} />
        </>
      )}
    </div>
  );
}
