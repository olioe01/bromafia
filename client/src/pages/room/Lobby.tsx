import clsx from 'clsx';
import { AnimatePresence, motion } from 'motion/react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { GAME_IDS, MIN_PLAYERS } from '@shared/constants/index';
import type { RoomSettings, RoomView } from '@shared/types/index';
import { Avatar } from '../../components/Avatar';
import { QRJoin } from '../../components/QRJoin';
import { Button } from '../../components/ui/Button';
import { Card, SectionTitle } from '../../components/ui/Card';
import { Modal } from '../../components/ui/Modal';
import { useT } from '../../i18n';
import { call } from '../../services/connection';
import { useGameStore } from '../../stores/gameStore';
import { SettingsPanel } from './SettingsPanel';

export function Lobby({ room, meId }: { room: RoomView; meId: string }) {
  const t = useT();
  const isHost = room.hostId === meId;
  const me = room.players.find((p) => p.id === meId);
  const enabledGames = useGameStore((s) => s.serverInfo?.enabledGames ?? [...GAME_IDS]);
  const [menuFor, setMenuFor] = useState<string | null>(null);
  const [showQr, setShowQr] = useState(false);
  const s = room.settings;
  const update = (next: RoomSettings) => void call('lobby:settings', { settings: next });
  const menuPlayer = room.players.find((p) => p.id === menuFor);
  const enough = room.players.length >= MIN_PLAYERS;

  return (
    <div className="space-y-4 pb-28">
      {room.devMode && (
        <p className="rounded-xl bg-gold-500/20 px-3 py-1 text-center text-xs text-gold-300">{t.lobby.devBanner}</p>
      )}

      {/* Csatlakozás */}
      <Card className="flex items-center gap-4">
        <button type="button" onClick={() => setShowQr(true)} className="shrink-0">
          <QRMini code={room.code} />
        </button>
        <div className="min-w-0">
          <p className="label">{t.lobby.code}</p>
          <p className="font-display text-[clamp(2rem,10vw,3rem)] leading-none tracking-[0.18em] text-gold-gradient">{room.code}</p>
          <p className="mt-1 text-xs text-gold-200/50">{t.lobby.scanToJoin}</p>
        </div>
      </Card>

      {/* Játékosok */}
      <Card>
        <SectionTitle>
          {t.lobby.players} · {room.players.length}/12
        </SectionTitle>
        <ul className="grid grid-cols-2 gap-2">
          <AnimatePresence>
            {room.players.map((p) => (
              <motion.li
                key={p.id}
                layout
                initial={{ opacity: 0, scale: 0.8 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.8 }}
              >
                <button
                  type="button"
                  disabled={!isHost || p.id === meId}
                  onClick={() => setMenuFor(p.id)}
                  className={clsx(
                    'flex w-full items-center gap-2.5 rounded-2xl border p-2 text-left',
                    p.ready ? 'border-gold-400/50 bg-gold-400/10' : 'border-gold-400/10 bg-noir-800/50',
                  )}
                >
                  <Avatar player={p} size="sm" />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-semibold text-gold-100">
                      {p.name}
                      {p.id === meId && <span className="text-gold-200/40"> ({t.common.you})</span>}
                    </span>
                    <span className="block text-xs text-gold-200/50">
                      {p.isHost && '👑 '}
                      {!p.connected ? t.lobby.offline : p.ready ? `✓ ${t.lobby.ready}` : t.lobby.notReady}
                    </span>
                  </span>
                </button>
              </motion.li>
            ))}
          </AnimatePresence>
        </ul>
      </Card>

      {/* Játékmód */}
      <Card>
        <SectionTitle>{t.lobby.mode}</SectionTitle>
        <div className="grid grid-cols-2 gap-2">
          {(['quick', 'championship'] as const).map((m) => (
            <button
              key={m}
              type="button"
              disabled={!isHost}
              onClick={() => update({ ...s, mode: m })}
              className={clsx(
                'rounded-2xl border p-3 text-left transition-colors',
                s.mode === m ? 'border-blood-400 bg-blood-700/30' : 'border-gold-400/10 bg-noir-800/50',
                !isHost && s.mode !== m && 'opacity-40',
              )}
            >
              <span className="block font-display uppercase tracking-wide text-gold-200">
                {m === 'quick' ? t.lobby.quickPlay : t.lobby.championship}
              </span>
              <span className="text-xs text-gold-200/50">
                {m === 'quick' ? t.lobby.quickPlayDesc : t.lobby.championshipDesc}
              </span>
            </button>
          ))}
        </div>
        {s.mode === 'quick' && (
          <div className="mt-3 grid gap-2">
            {GAME_IDS.filter((g) => enabledGames.includes(g)).map((g) => (
              <button
                key={g}
                type="button"
                disabled={!isHost}
                onClick={() => update({ ...s, quickGame: g })}
                className={clsx(
                  'flex items-center gap-3 rounded-2xl border p-3 text-left',
                  s.quickGame === g ? 'border-gold-400 bg-gold-400/10' : 'border-gold-400/10 bg-noir-800/50',
                  !isHost && s.quickGame !== g && 'opacity-40',
                )}
              >
                <span className="text-3xl">{t.games[g].icon}</span>
                <span>
                  <span className="block font-display text-lg uppercase tracking-wide text-gold-200">{t.games[g].name}</span>
                  <span className="text-xs text-gold-200/50">{t.games[g].short}</span>
                </span>
              </button>
            ))}
          </div>
        )}
      </Card>

      <SettingsPanel settings={s} onChange={update} disabled={!isHost} enabledGames={enabledGames} />

      {isHost && (
        <div className="flex flex-wrap justify-center gap-2 text-sm">
          <Button size="sm" variant="ghost" onClick={() => call('lobby:lock', { locked: !room.locked })}>
            {room.locked ? '🔒' : '🔓'} {t.lobby.lock}
          </Button>
          <Link to={`/tv/${room.code}`} target="_blank">
            <Button size="sm" variant="ghost">📺 {t.lobby.tv}</Button>
          </Link>
          <Link to="/admin">
            <Button size="sm" variant="ghost">✏️ {t.lobby.editor}</Button>
          </Link>
        </div>
      )}
      {room.locked && <p className="text-center text-xs text-blood-400">{t.lobby.locked}</p>}

      {/* Alsó akciósáv */}
      <div className="fixed inset-x-0 bottom-0 z-20 border-t border-gold-400/10 bg-noir-950/90 backdrop-blur-md">
        <div className="safe-bottom mx-auto flex max-w-xl gap-2 px-4 pt-3">
          <Button
            variant={me?.ready ? 'dark' : 'gold'}
            className="flex-1"
            onClick={() => call('lobby:ready', { ready: !me?.ready })}
          >
            {me?.ready ? t.lobby.unready : t.lobby.readyUp}
          </Button>
          {isHost ? (
            <Button className="flex-1" disabled={!enough} onClick={() => call('match:start', {})}>
              ▶ {t.lobby.start}
            </Button>
          ) : (
            <p className="flex flex-1 items-center justify-center text-center text-xs text-gold-200/50">
              {t.lobby.waitingForHost}
            </p>
          )}
        </div>
        {isHost && !enough && (
          <p className="pb-2 text-center text-xs text-gold-200/40">{t.lobby.startHint(MIN_PLAYERS)}</p>
        )}
      </div>

      <Modal open={!!menuPlayer} onClose={() => setMenuFor(null)} title={menuPlayer?.name}>
        {menuPlayer && (
          <div className="grid gap-2">
            <Button
              variant="gold"
              onClick={() => {
                void call('lobby:transferHost', { playerId: menuPlayer.id });
                setMenuFor(null);
              }}
            >
              👑 {t.lobby.makeHost}
            </Button>
            <Button
              variant="danger"
              onClick={() => {
                if (window.confirm(t.lobby.kickConfirm(menuPlayer.name))) {
                  void call('lobby:kick', { playerId: menuPlayer.id });
                  setMenuFor(null);
                }
              }}
            >
              🚪 {t.lobby.kick}
            </Button>
          </div>
        )}
      </Modal>

      <Modal open={showQr} onClose={() => setShowQr(false)} title={t.lobby.scanToJoin}>
        <QRJoin code={room.code} size={240} />
      </Modal>
    </div>
  );
}

function QRMini({ code }: { code: string }) {
  return (
    <div className="pointer-events-none">
      <QRJoin code={code} size={88} showOptions={false} showUrl={false} />
    </div>
  );
}
