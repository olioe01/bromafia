import type { FakeArtistPublic } from '@shared/types/index';
import { Avatar } from '../../components/Avatar';
import { PhaseTimer } from '../../components/PhaseTimer';
import { VoteProgress } from '../../components/VotePanel';
import { useT } from '../../i18n';
import type { GameDisplayProps } from '../types';
import { DrawingCanvas } from './DrawingCanvas';
import { TurnOrder } from './TurnOrder';

export function FakeArtistDisplay({ state, players }: GameDisplayProps<FakeArtistPublic>) {
  const t = useT();
  const pub = state.public;
  const drawer = players.find((p) => p.id === pub.currentDrawerId);
  return (
    <div className="grid gap-8 lg:grid-cols-[1fr_22rem]">
      <div className="space-y-4">
        <PhaseTimer endsAt={state.phaseEndsAt} />
        <DrawingCanvas strokes={pub.strokes} canDraw={false} myColor="#000" myId="__display__" turnKey={String(pub.turnIndex)} />
      </div>
      <div className="space-y-6 text-center">
        <div>
          <p className="label">{t.fakeArtist.category}</p>
          <p className="font-display text-5xl uppercase text-gold-gradient">{pub.category}</p>
        </div>
        {drawer && (
          <div className="flex flex-col items-center gap-2">
            <Avatar player={drawer} size="xl" />
            <p className="font-display text-3xl">{t.fakeArtist.drawing(drawer.name)}</p>
            <p className="label">{t.fakeArtist.turn(pub.turnIndex + 1, pub.totalTurns)}</p>
          </div>
        )}
        {state.phase === 'discussion' && <p className="font-display text-4xl uppercase">{t.fakeArtist.discussion}</p>}
        {pub.voting && (
          <>
            <p className="font-display text-5xl uppercase text-gold-gradient">{pub.voting.isRevote ? t.vote.revoteTitle : t.vote.title}</p>
            <VoteProgress voting={pub.voting} players={players} />
          </>
        )}
        {state.phase === 'impostorGuess' && (
          <p className="font-display text-3xl">{t.fakeArtist.guessing(players.find((p) => p.id === pub.accusedId)?.name ?? '?')}</p>
        )}
        <TurnOrder order={pub.turnOrder} players={players} currentId={pub.currentDrawerId} />
      </div>
    </div>
  );
}

/** Eredményképernyő-kiegészítő: a végső közös rajz. */
export function FakeArtistResultExtra({ state }: GameDisplayProps<FakeArtistPublic>) {
  return (
    <div className="mx-auto w-full">
      <DrawingCanvas strokes={state.public.strokes} canDraw={false} myColor="#000" myId="__result__" turnKey="result" />
    </div>
  );
}
