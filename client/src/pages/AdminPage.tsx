import clsx from 'clsx';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { CONTENT_LEVELS, GAME_IDS } from '@shared/constants/index';
import type { ContentBundle, ContentKind, DrawWord, FakinItPack, FakinItQuestion, SpyfallLocation } from '@shared/types/index';
import { FAKIN_IT_TASK_TYPES } from '@shared/types/index';
import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import { Chips } from '../components/ui/Chips';
import { Toggle } from '../components/ui/Toggle';
import { errorText, useT } from '../i18n';
import { AppShell } from '../layouts/AppShell';
import { call, refreshServerInfo } from '../services/connection';
import { useGameStore } from '../stores/gameStore';
import { ListEditor, makeId } from './admin/ListEditor';

type Tab = 'spyfall' | 'words' | 'fakinit' | 'drinking' | 'games';
const TAB_KIND: Record<Tab, ContentKind> = {
  spyfall: 'spyfall',
  words: 'fake-artist',
  fakinit: 'fakin-it',
  drinking: 'drinking',
  games: 'games',
};

function bundlePart(b: ContentBundle, tab: Tab): unknown {
  switch (tab) {
    case 'spyfall':
      return b.spyfall;
    case 'words':
      return b.fakeArtist;
    case 'fakinit':
      return b.fakinIt;
    case 'drinking':
      return b.drinking;
    case 'games':
      return b.games;
  }
}

/** Host-jogosultsággal védett tartalomszerkesztő (a szerver ellenőriz és validál). */
export function AdminPage() {
  const t = useT();
  const status = useGameStore((s) => s.status);
  const room = useGameStore((s) => s.room);
  const [bundle, setBundle] = useState<ContentBundle | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [tab, setTab] = useState<Tab>('spyfall');
  const [dirty, setDirty] = useState<Set<Tab>>(new Set());
  const [packId, setPackId] = useState<string>('normal');
  const fileRef = useRef<HTMLInputElement>(null);

  const load = useCallback(async () => {
    const res = await call('content:get', {}, { silent: true });
    if (res.ok) {
      setBundle(res.data);
      setError(null);
      setDirty(new Set());
    } else setError(res.error);
  }, []);

  useEffect(() => {
    if (status === 'connected') void load();
  }, [status, room?.code, load]);

  const update = (next: ContentBundle, which: Tab = tab) => {
    setBundle(next);
    setDirty((d) => new Set(d).add(which));
  };

  const save = async () => {
    if (!bundle) return;
    const res = await call('content:save', { kind: TAB_KIND[tab], data: bundlePart(bundle, tab) });
    if (res.ok) {
      useGameStore.getState().pushToast('info', t.admin.saved);
      setDirty((d) => {
        const n = new Set(d);
        n.delete(tab);
        return n;
      });
      void refreshServerInfo();
    }
  };

  const exportJson = () => {
    if (!bundle) return;
    const blob = new Blob([JSON.stringify(bundlePart(bundle, tab), null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `bromafia-${TAB_KIND[tab]}.json`;
    a.click();
    URL.revokeObjectURL(a.href);
  };

  const importJson = async (file: File) => {
    if (!bundle) return;
    try {
      const data = JSON.parse(await file.text());
      const next = structuredClone(bundle);
      if (tab === 'spyfall') next.spyfall = { locations: data.locations ?? next.spyfall.locations, questions: data.questions ?? next.spyfall.questions };
      if (tab === 'words') next.fakeArtist = { words: data.words ?? data };
      if (tab === 'drinking') next.drinking = { challenges: data.challenges ?? data };
      if (tab === 'games') next.games = data;
      if (tab === 'fakinit') {
        const packs: FakinItPack[] = Array.isArray(data) ? data : [data];
        for (const p of packs) {
          const i = next.fakinIt.findIndex((x) => x.id === p.id);
          if (i >= 0) next.fakinIt[i] = p;
          else next.fakinIt.push({ ...p, custom: true });
        }
      }
      update(next);
      useGameStore.getState().pushToast('info', t.admin.importReplace);
    } catch {
      useGameStore.getState().pushToast('error', errorText('CONTENT_INVALID'));
    }
  };

  if (error || (!bundle && status === 'connected')) {
    return (
      <AppShell>
        <Card className="mt-10 space-y-4 text-center">
          <p>{error ? `${errorText(error)} ${t.admin.noAccess}` : t.common.loading}</p>
          <Link to="/" className="text-gold-400 underline">{t.common.back}</Link>
        </Card>
      </AppShell>
    );
  }
  if (!bundle) return null;

  const pack = bundle.fakinIt.find((p) => p.id === packId) ?? bundle.fakinIt[0]!;

  return (
    <AppShell wide>
      <div className="space-y-4 pb-10">
        <div className="flex flex-wrap items-center gap-3">
          {room && <Link to={`/room/${room.code}`} className="text-gold-400">← {t.common.back}</Link>}
          <h1 className="font-display text-3xl uppercase text-gold-gradient">{t.admin.title}</h1>
        </div>

        <div className="flex gap-2 overflow-x-auto pb-1">
          {(Object.keys(t.admin.tabs) as Tab[]).map((k) => (
            <button
              key={k}
              type="button"
              onClick={() => setTab(k)}
              className={clsx(
                'shrink-0 rounded-xl border px-3 py-2 text-sm',
                tab === k ? 'border-gold-400 bg-gold-400/15 text-gold-200' : 'border-gold-400/10 text-gold-200/60',
              )}
            >
              {t.admin.tabs[k]}
              {dirty.has(k) && ' •'}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap gap-2">
          <Button size="sm" variant={dirty.has(tab) ? 'gold' : 'dark'} onClick={save}>💾 {t.common.save}</Button>
          <Button size="sm" variant="ghost" onClick={() => fileRef.current?.click()}>⬆ {t.admin.import}</Button>
          <Button size="sm" variant="ghost" onClick={exportJson}>⬇ {t.admin.export}</Button>
          {dirty.has(tab) && <span className="self-center text-xs text-blood-400">{t.admin.unsaved}</span>}
          <input
            ref={fileRef}
            type="file"
            accept="application/json,.json"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) void importJson(f);
              e.target.value = '';
            }}
          />
        </div>

        <Card>
          {tab === 'spyfall' && (
            <div className="space-y-6">
              <ListEditor<SpyfallLocation>
                items={bundle.spyfall.locations}
                onChange={(locations) => update({ ...bundle, spyfall: { ...bundle.spyfall, locations } })}
                title={(l) => l.name}
                subtitle={(l) => l.roles.join(', ')}
                create={() => ({ id: makeId('loc'), name: '', roles: [], enabled: true })}
                fields={[
                  { key: 'name', label: t.admin.name, type: 'text' },
                  { key: 'roles', label: t.admin.roles, type: 'csv' },
                  { key: 'enabled', label: t.admin.enabled, type: 'bool' },
                ]}
              />
              <LinesEditor
                label={t.admin.questions}
                lines={bundle.spyfall.questions}
                onChange={(questions) => update({ ...bundle, spyfall: { ...bundle.spyfall, questions } })}
              />
            </div>
          )}

          {tab === 'words' && (
            <ListEditor<DrawWord>
              items={bundle.fakeArtist.words}
              onChange={(words) => update({ ...bundle, fakeArtist: { words } })}
              title={(w) => w.word}
              subtitle={(w) => `${w.category}${w.aliases.length ? ` · ${w.aliases.join(', ')}` : ''}`}
              create={() => ({ id: makeId('w'), word: '', category: '', aliases: [], difficulty: 1, enabled: true })}
              fields={[
                { key: 'word', label: t.admin.word, type: 'text' },
                { key: 'category', label: t.admin.category, type: 'text' },
                { key: 'aliases', label: t.admin.aliases, type: 'csv' },
                { key: 'difficulty', label: t.admin.difficulty, type: 'select', numeric: true, options: [1, 2, 3].map((d) => ({ value: d, label: '★'.repeat(d) })) },
                { key: 'enabled', label: t.admin.enabled, type: 'bool' },
              ]}
            />
          )}

          {tab === 'fakinit' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center gap-2">
                <Chips
                  multi={false}
                  options={bundle.fakinIt.map((p) => ({ value: p.id, label: `${p.name} (${p.questions.length})` }))}
                  selected={[pack.id]}
                  onChange={([v]) => v && setPackId(v)}
                />
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => {
                    const name = window.prompt(t.admin.packName);
                    if (!name) return;
                    const id = makeId('pack');
                    update({ ...bundle, fakinIt: [...bundle.fakinIt, { id, name, level: 'normal', custom: true, questions: [] }] });
                    setPackId(id);
                  }}
                >
                  + {t.admin.newPack}
                </Button>
                {pack.custom && (
                  <Button
                    size="sm"
                    variant="danger"
                    onClick={() => {
                      if (!window.confirm(t.admin.deleteConfirm)) return;
                      update({ ...bundle, fakinIt: bundle.fakinIt.filter((p) => p.id !== pack.id) });
                      setPackId(bundle.fakinIt[0]!.id);
                    }}
                  >
                    {t.admin.deletePack}
                  </Button>
                )}
              </div>
              <ListEditor<FakinItQuestion>
                items={pack.questions}
                onChange={(questions) =>
                  update({ ...bundle, fakinIt: bundle.fakinIt.map((p) => (p.id === pack.id ? { ...p, questions } : p)) })
                }
                title={(q) => q.prompt}
                subtitle={(q) => `${t.taskTypes[q.type].icon} ${t.taskTypes[q.type].label} · ${q.category} · ${t.levels[q.level]}`}
                create={() => ({
                  id: makeId(pack.id.slice(0, 6)),
                  type: 'HAND_UP',
                  prompt: '',
                  impostorPrompt: '',
                  category: 'egyéb',
                  difficulty: 1,
                  level: pack.level,
                  enabled: true,
                })}
                fields={[
                  { key: 'type', label: t.admin.type, type: 'select', options: FAKIN_IT_TASK_TYPES.map((ty) => ({ value: ty, label: t.taskTypes[ty].label })) },
                  { key: 'prompt', label: t.admin.prompt, type: 'textarea' },
                  { key: 'impostorPrompt', label: t.admin.impostorPrompt, type: 'textarea' },
                  { key: 'category', label: t.admin.category, type: 'text' },
                  { key: 'level', label: t.admin.level, type: 'select', options: CONTENT_LEVELS.map((l) => ({ value: l, label: t.levels[l] })) },
                  { key: 'difficulty', label: t.admin.difficulty, type: 'select', numeric: true, options: [1, 2, 3].map((d) => ({ value: d, label: '★'.repeat(d) })) },
                  { key: 'enabled', label: t.admin.enabled, type: 'bool' },
                ]}
              />
            </div>
          )}

          {tab === 'drinking' && (
            <LinesEditor
              label={t.admin.challenges}
              lines={bundle.drinking.challenges}
              onChange={(challenges) => update({ ...bundle, drinking: { challenges } })}
            />
          )}

          {tab === 'games' && (
            <div>
              {GAME_IDS.map((g) => (
                <Toggle
                  key={g}
                  label={`${t.games[g].icon} ${t.games[g].name}`}
                  hint={t.admin.gameEnabled}
                  checked={bundle.games.enabled[g]}
                  onChange={(v) => update({ ...bundle, games: { enabled: { ...bundle.games.enabled, [g]: v } } })}
                />
              ))}
            </div>
          )}
        </Card>
      </div>
    </AppShell>
  );
}

function LinesEditor({ label, lines, onChange }: { label: string; lines: string[]; onChange(l: string[]): void }) {
  const [text, setText] = useState(lines.join('\n'));
  useEffect(() => setText(lines.join('\n')), [lines]);
  return (
    <label className="block">
      <span className="label">{label}</span>
      <textarea
        rows={12}
        value={text}
        onChange={(e) => setText(e.target.value)}
        onBlur={() => onChange(text.split('\n').map((s) => s.trim()).filter(Boolean))}
        className="mt-1 w-full rounded-xl border border-gold-400/20 bg-noir-900 px-3 py-2 font-mono text-sm text-gold-100"
      />
    </label>
  );
}
