import type { SpyfallPublic } from '@shared/types/index';
import { Avatar } from '../../components/Avatar';
import { PhaseTimer } from '../../components/PhaseTimer';
import { VoteProgress } from '../../components/VotePanel';
import { useT } from '../../i18n';
import type { GameDisplayProps } from '../types';

/** TV nézet: csak publikus információ (ki kit kérdez, idő, szavazás állása). */
export function SpyfallDisplay({ state, players }: GameDisplayProps<SpyfallPublic>) {
  const t = useT();
  const pub = state.public;
  const asker = players.find((p) => p.id === pub.askerId);
  const target = players.find((p) => p.id === pub.targetId);
  return (
    <div className="space-y-10 text-center">
      <PhaseTimer endsAt={state.phaseEndsAt} className="mx-auto max-w-3xl" />
      {state.phase === 'reveal' && (
        <p className="font-display text-6xl uppercase text-gold-gradient">🕵️ {t.display.revealOnPhones}</p>
      )}
      {state.phase === 'questioning' && (
        <div className="flex items-center justify-center gap-12">
          {asker && (
            <div className="flex flex-col items-center gap-3">
              <Avatar player={asker} size="xl" />
              <span className="font-display text-4xl">{asker.name}</span>
            </div>
          )}
          {target && (
            <>
              <span className="font-display text-7xl text-gold-400">→</span>
              <div className="flex flex-col items-center gap-3">
                <Avatar player={target} size="xl" />
                <span className="font-display text-4xl">{target.name}</span>
              </div>
            </>
          )}
        </div>
      )}
      {state.phase === 'questioning' && (
        <p className="text-2xl text-gold-200/60">
          {t.spyfall.questions(pub.questionCount)} · {t.spyfall.voteRequests(pub.voteRequestIds.length, pub.voteRequestThreshold)}
        </p>
      )}
      {pub.voting && (
        <div className="space-y-6">
          <p className="font-display text-7xl uppercase text-gold-gradient">
            {pub.voting.isRevote ? t.vote.revoteTitle : t.vote.title}
          </p>
          <VoteProgress voting={pub.voting} players={players} />
        </div>
      )}
      {state.phase !== 'voting' && state.phase !== 'revote' && (
        <div className="mx-auto grid max-w-5xl grid-cols-4 gap-2 text-left text-lg text-gold-200/50 lg:grid-cols-6">
          {pub.locations.map((l) => (
            <span key={l.id} className="truncate">• {l.name}</span>
          ))}
        </div>
      )}
    </div>
  );
}
