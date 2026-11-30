import type { MatchView, PenaltyChoice, PublicPlayer } from '@shared/types/index';
import { Button } from '../../components/ui/Button';
import { Card, SectionTitle } from '../../components/ui/Card';
import { useT } from '../../i18n';
import { call } from '../../services/connection';

/** Ivós mód: a vesztesek választanak – soha nem kötelező alkohol. */
export function PenaltyPanel({ match, players, meId }: { match: MatchView; players: PublicPlayer[]; meId: string }) {
  const t = useT();
  const mine = match.penalties.find((p) => p.playerId === meId);
  const choices = Object.keys(t.penalty.choices) as PenaltyChoice[];
  return (
    <Card className="border-gold-400/30">
      <SectionTitle>🍻 {t.penalty.title}</SectionTitle>
      {mine && !mine.choice && (
        <>
          <p className="mb-3 text-xs text-gold-200/60">{t.penalty.hint}</p>
          <div className="grid grid-cols-2 gap-2">
            {choices.map((c) => (
              <Button key={c} variant="dark" size="sm" onClick={() => call('match:penalty', { choice: c })}>
                {t.penalty.choices[c]}
              </Button>
            ))}
          </div>
        </>
      )}
      {mine?.challenge && (
        <p className="mb-3 rounded-2xl border border-gold-400/40 bg-gold-400/10 p-3 text-center text-gold-100">
          🎲 {mine.challenge}
        </p>
      )}
      <ul className="mt-2 space-y-1 text-sm">
        {match.penalties.map((pen) => {
          const p = players.find((x) => x.id === pen.playerId);
          if (!p) return null;
          return (
            <li key={pen.playerId} className="text-gold-200/70">
              {p.avatar} {pen.choice ? t.penalty.chose(p.name, t.penalty.choices[pen.choice]) : `${p.name}: ${t.penalty.pending}`}
              {pen.challenge && pen.playerId !== meId && <span className="block pl-6 text-xs italic">„{pen.challenge}”</span>}
            </li>
          );
        })}
      </ul>
    </Card>
  );
}
