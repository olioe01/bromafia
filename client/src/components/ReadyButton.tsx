import { useT } from '../i18n';
import { act } from '../services/connection';
import { Button } from './ui/Button';

interface Props {
  readyIds: string[];
  meId: string;
  total: number;
  label?: string;
}

/** "Kész / Tovább" gomb a szerver ReadyTracker-éhez. */
export function ReadyButton({ readyIds, meId, total, label }: Props) {
  const t = useT();
  const done = readyIds.includes(meId);
  return (
    <div className="space-y-2 text-center">
      <Button block size="lg" variant={done ? 'dark' : 'gold'} disabled={done} onClick={() => act({ type: 'ready' })}>
        {done ? t.common.imReady : (label ?? t.common.ready)}
      </Button>
      <p className="label">{t.common.waitingFor(readyIds.length, total)}</p>
    </div>
  );
}
