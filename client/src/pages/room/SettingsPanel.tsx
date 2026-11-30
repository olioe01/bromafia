import { AnimatePresence, motion } from 'motion/react';
import { useState } from 'react';
import { CONTENT_LEVELS, GAME_IDS, type GameId } from '@shared/constants/index';
import { FAKIN_IT_TASK_TYPES, type RoomSettings } from '@shared/types/index';
import { Chips } from '../../components/ui/Chips';
import { Card } from '../../components/ui/Card';
import { Stepper } from '../../components/ui/Stepper';
import { Toggle } from '../../components/ui/Toggle';
import { useT } from '../../i18n';
import { useGameStore } from '../../stores/gameStore';

interface Props {
  settings: RoomSettings;
  onChange(s: RoomSettings): void;
  disabled: boolean;
  enabledGames: GameId[];
}

/** Host-beállítások. Nem-hostok csak olvasható formában látják. */
export function SettingsPanel({ settings: s, onChange, disabled, enabledGames }: Props) {
  const t = useT();
  const [open, setOpen] = useState(false);
  const packs = useGameStore((st) => st.serverInfo?.packs ?? []);
  const games: GameId[] = s.mode === 'quick' ? [s.quickGame] : s.championshipGames;
  const set = <K extends keyof RoomSettings>(key: K, value: RoomSettings[K]) => onChange({ ...s, [key]: value });
  const setGame = <G extends keyof RoomSettings['games']>(g: G, patch: Partial<RoomSettings['games'][G]>) =>
    onChange({ ...s, games: { ...s.games, [g]: { ...s.games[g], ...patch } } });
  const setScore = (k: keyof RoomSettings['scoring'], v: number) => onChange({ ...s, scoring: { ...s.scoring, [k]: v } });

  return (
    <Card className="p-0">
      <button
        type="button"
        onClick={() => setOpen(!open)}
        className="flex w-full items-center justify-between px-5 py-4"
      >
        <span className="label mb-0">⚙️ {t.lobby.settings}</span>
        <span className="text-gold-400">{open ? '▴' : '▾'}</span>
      </button>
      <AnimatePresence initial={false}>
        {open && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            className="overflow-hidden"
          >
            <fieldset disabled={disabled} className="space-y-5 px-5 pb-5">
              <div className="divide-y divide-gold-400/5">
                <Stepper label={t.settings.rounds} value={s.rounds} min={1} max={20} onChange={(v) => set('rounds', v)} disabled={disabled} />
                <Stepper label={t.settings.impostors} value={s.impostorCount} min={1} max={4} onChange={(v) => set('impostorCount', v)} disabled={disabled} />
                <p className="pb-2 text-xs text-gold-200/40">{t.settings.impostorsHint}</p>
                <Toggle label={t.settings.rotate} checked={s.rotateImpostors} onChange={(v) => set('rotateImpostors', v)} disabled={disabled} />
              </div>

              {s.mode === 'championship' && (
                <div>
                  <p className="label mb-2">{t.settings.games}</p>
                  <Chips
                    disabled={disabled}
                    options={GAME_IDS.filter((g) => enabledGames.includes(g)).map((g) => ({ value: g, label: `${t.games[g].icon} ${t.games[g].name}` }))}
                    selected={s.championshipGames}
                    onChange={(v) => set('championshipGames', v)}
                  />
                </div>
              )}

              <div>
                <Toggle label={`🔞 ${t.settings.adult}`} hint={t.settings.adultHint} checked={s.adultContent} onChange={(v) => set('adultContent', v)} disabled={disabled} />
                {s.adultContent && (
                  <div className="mt-2">
                    <p className="label mb-2">{t.settings.maxLevel}</p>
                    <Chips
                      multi={false}
                      disabled={disabled}
                      options={CONTENT_LEVELS.filter((l) => l !== 'normal').map((l) => ({ value: l, label: t.levels[l] }))}
                      selected={[s.maxContentLevel]}
                      onChange={([v]) => v && set('maxContentLevel', v)}
                    />
                  </div>
                )}
                <Toggle label={`🍻 ${t.settings.drinking}`} hint={t.settings.drinkingHint} checked={s.drinkingMode} onChange={(v) => set('drinkingMode', v)} disabled={disabled} />
              </div>

              {games.includes('spyfall') && (
                <div>
                  <p className="label mb-1">{t.games.spyfall.icon} {t.games.spyfall.name}</p>
                  <Toggle label={t.settings.spyfallRoles} checked={s.games.spyfall.showRoles} onChange={(v) => setGame('spyfall', { showRoles: v })} disabled={disabled} />
                  <Stepper
                    label={t.settings.spyfallTime}
                    value={Math.round(s.games.spyfall.questioningSec / 60)}
                    min={1}
                    max={20}
                    onChange={(v) => setGame('spyfall', { questioningSec: v * 60 })}
                    disabled={disabled}
                  />
                </div>
              )}

              {games.includes('fake-artist') && (
                <div>
                  <p className="label mb-1">{t.games['fake-artist'].icon} {t.games['fake-artist'].name}</p>
                  <Stepper label={t.settings.faTurns} value={s.games['fake-artist'].turnsPerPlayer} min={1} max={3} onChange={(v) => setGame('fake-artist', { turnsPerPlayer: v })} disabled={disabled} />
                  <Stepper label={t.settings.faTurnTime} value={s.games['fake-artist'].turnTimeSec} min={10} max={90} step={5} onChange={(v) => setGame('fake-artist', { turnTimeSec: v })} disabled={disabled} />
                  <Stepper label={t.settings.faDiscussion} value={s.games['fake-artist'].discussionSec} min={15} max={300} step={15} onChange={(v) => setGame('fake-artist', { discussionSec: v })} disabled={disabled} />
                </div>
              )}

              {games.includes('fakin-it') && (
                <div className="space-y-2">
                  <p className="label mb-1">{t.games['fakin-it'].icon} {t.games['fakin-it'].name}</p>
                  <Stepper label={t.settings.fiTasks} value={s.games['fakin-it'].tasksPerRound} min={1} max={8} onChange={(v) => setGame('fakin-it', { tasksPerRound: v })} disabled={disabled} />
                  <Stepper label={t.settings.fiExplain} value={s.games['fakin-it'].explainSec} min={10} max={300} step={5} onChange={(v) => setGame('fakin-it', { explainSec: v })} disabled={disabled} />
                  <Stepper label={t.settings.fiTextTime} value={s.games['fakin-it'].textAnswerSec} min={15} max={180} step={5} onChange={(v) => setGame('fakin-it', { textAnswerSec: v })} disabled={disabled} />
                  <p className="label pt-2">{t.settings.fiTypes}</p>
                  <Chips
                    disabled={disabled}
                    options={FAKIN_IT_TASK_TYPES.map((ty) => ({ value: ty, label: `${t.taskTypes[ty].icon} ${t.taskTypes[ty].label}` }))}
                    selected={s.games['fakin-it'].taskTypes}
                    onChange={(v) => setGame('fakin-it', { taskTypes: v })}
                  />
                  <p className="label pt-2">{t.settings.fiPacks}</p>
                  <Chips
                    disabled={disabled}
                    options={packs.map((p) => ({ value: p.id, label: `${p.name} (${p.questionCount})` }))}
                    selected={s.games['fakin-it'].packs}
                    onChange={(v) => setGame('fakin-it', { packs: v })}
                  />
                </div>
              )}

              <div>
                <p className="label mb-1">{t.settings.scoring}</p>
                <Stepper label={t.settings.scoreImpostorSurvive} value={s.scoring.impostorSurvive} min={0} max={10} onChange={(v) => setScore('impostorSurvive', v)} disabled={disabled} />
                <Stepper label={t.settings.scoreImpostorSpecial} value={s.scoring.impostorSpecialWin} min={0} max={10} onChange={(v) => setScore('impostorSpecialWin', v)} disabled={disabled} />
                <Stepper label={t.settings.scoreCorrectVote} value={s.scoring.correctVote} min={0} max={10} onChange={(v) => setScore('correctVote', v)} disabled={disabled} />
                <Stepper label={t.settings.scoreCrewWin} value={s.scoring.crewWin} min={0} max={10} onChange={(v) => setScore('crewWin', v)} disabled={disabled} />
              </div>
            </fieldset>
          </motion.div>
        )}
      </AnimatePresence>
    </Card>
  );
}
