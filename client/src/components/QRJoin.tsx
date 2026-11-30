import { QRCodeSVG } from 'qrcode.react';
import { useEffect, useMemo, useState } from 'react';
import { useT } from '../i18n';
import { refreshServerInfo } from '../services/connection';
import { useGameStore } from '../stores/gameStore';
import { Chips } from './ui/Chips';

type LinkKind = 'public' | 'lan' | 'current';

/** A QR-kódhoz használható alap URL-ek: tunnel, LAN IP, vagy az aktuális cím. */
export function useJoinBases() {
  const info = useGameStore((s) => s.serverInfo);
  return useMemo(() => {
    const isLocalhost = ['localhost', '127.0.0.1', '[::1]'].includes(window.location.hostname);
    // Fejlesztéskor a Vite portját kell a LAN címhez használni.
    const lan = (info?.lanUrls ?? []).map((u) =>
      import.meta.env.DEV ? u.replace(/:\d+$/, `:${window.location.port}`) : u,
    );
    const bases: Partial<Record<LinkKind, string>> = { current: window.location.origin };
    if (info?.publicUrl) bases.public = info.publicUrl;
    if (lan[0]) bases.lan = lan[0];
    const preferred: LinkKind = bases.public ? 'public' : isLocalhost && bases.lan ? 'lan' : 'current';
    return { bases, preferred, tunnelStarting: info?.tunnelStatus === 'starting' };
  }, [info]);
}

export function QRJoin({
  code,
  size = 180,
  showOptions = true,
  showUrl = true,
}: {
  code: string;
  size?: number;
  showOptions?: boolean;
  showUrl?: boolean;
}) {
  const t = useT();
  const { bases, preferred, tunnelStarting } = useJoinBases();
  const [kind, setKind] = useState<LinkKind | null>(null);
  const [copied, setCopied] = useState(false);
  const active = kind && bases[kind] ? kind : preferred;
  const url = `${bases[active]}/join/${code}`;

  // Quick tunnel indulásakor frissítünk, amíg meg nem jön a publikus URL.
  useEffect(() => {
    if (!tunnelStarting) return;
    const id = setInterval(() => void refreshServerInfo(), 3000);
    return () => clearInterval(id);
  }, [tunnelStarting]);

  const options = (Object.keys(bases) as LinkKind[]).map((k) => ({
    value: k,
    label: k === 'public' ? t.lobby.linkPublic : k === 'lan' ? t.lobby.linkLan : t.lobby.linkCurrent,
  }));

  return (
    <div className="flex flex-col items-center gap-3">
      <div className="rounded-2xl bg-gold-200 p-3 shadow-[0_0_40px_-8px_rgb(212_175_55/0.6)]">
        <QRCodeSVG value={url} size={size} bgColor="#f6e7b0" fgColor="#0e0809" level="M" />
      </div>
      {showUrl && (
      <button
        type="button"
        className="max-w-full break-all text-center text-xs text-gold-200/60 underline decoration-dotted"
        onClick={() => {
          void navigator.clipboard?.writeText(url).then(() => {
            setCopied(true);
            setTimeout(() => setCopied(false), 1500);
          });
        }}
      >
        {copied ? t.lobby.copied : url}
      </button>
      )}
      {tunnelStarting && <p className="text-xs text-gold-400 animate-pulse">{t.lobby.tunnelStarting}</p>}
      {showOptions && options.length > 1 && (
        <Chips multi={false} options={options} selected={[active]} onChange={([v]) => v && setKind(v)} />
      )}
    </div>
  );
}
