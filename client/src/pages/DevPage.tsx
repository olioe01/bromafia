import { useEffect, useState } from 'react';
import { Stepper } from '../components/ui/Stepper';
import { Toggle } from '../components/ui/Toggle';
import { useT } from '../i18n';
import { refreshServerInfo } from '../services/connection';
import { useGameStore } from '../stores/gameStore';

/**
 * Fejlesztői tesztmód: több szimulált játékos egyetlen böngészőben.
 * Minden iframe külön "slot" → külön session és socket kapcsolat.
 */
export function DevPage() {
  const t = useT();
  const info = useGameStore((s) => s.serverInfo);
  const [count, setCount] = useState(4);
  const [tv, setTv] = useState(false);
  const [tvCode, setTvCode] = useState('');
  useEffect(() => void refreshServerInfo(), []);

  if (!info) return null;
  if (!info.devMode) return <p className="p-10 text-center">{t.dev.disabled}</p>;

  return (
    <div className="p-4">
      <div className="mb-4 flex flex-wrap items-center gap-6">
        <h1 className="font-display text-2xl uppercase text-gold-gradient">{t.dev.title}</h1>
        <div className="w-64"><Stepper label={t.dev.players} value={count} min={1} max={12} onChange={setCount} /></div>
        <Toggle label={t.dev.tv} checked={tv} onChange={setTv} />
        {tv && (
          <input value={tvCode} onChange={(e) => setTvCode(e.target.value.toUpperCase())} placeholder="KÓD"
            className="w-28 rounded-xl border border-gold-400/30 bg-noir-900 px-3 py-1.5 font-display tracking-widest" />
        )}
        <p className="text-xs text-gold-200/50">{t.dev.hint}</p>
      </div>
      <div className="grid gap-3" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(340px, 1fr))' }}>
        {tv && tvCode.length === 5 && (
          <iframe title="tv" src={`/tv/${tvCode}?slot=99`} className="col-span-full h-[540px] w-full rounded-xl border border-gold-400/30" />
        )}
        {Array.from({ length: count }, (_, i) => (
          <iframe key={i} title={`player-${i + 1}`} src={`/?slot=${i + 1}`} className="h-[720px] w-full rounded-xl border border-gold-400/20" />
        ))}
      </div>
    </div>
  );
}
