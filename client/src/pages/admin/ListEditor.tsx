import clsx from 'clsx';
import { useMemo, useState } from 'react';
import { Button } from '../../components/ui/Button';
import { Modal } from '../../components/ui/Modal';
import { useT } from '../../i18n';

export type FieldDef<T> =
  | { key: keyof T & string; label: string; type: 'text' | 'textarea' }
  | { key: keyof T & string; label: string; type: 'csv' }
  | { key: keyof T & string; label: string; type: 'select'; options: { value: string | number; label: string }[]; numeric?: boolean }
  | { key: keyof T & string; label: string; type: 'bool' };

interface Props<T extends { id: string; enabled?: boolean }> {
  items: T[];
  onChange(items: T[]): void;
  fields: FieldDef<T>[];
  title(item: T): string;
  subtitle?(item: T): string;
  create(): T;
}

const inputCls =
  'mt-1 w-full rounded-xl border border-gold-400/20 bg-noir-900 px-3 py-2 text-gold-100 focus:border-gold-400 focus:outline-none';

/** Általános lista-szerkesztő: keresés, ki/bekapcsolás, szerkesztés, törlés, új elem. */
export function ListEditor<T extends { id: string; enabled?: boolean }>({ items, onChange, fields, title, subtitle, create }: Props<T>) {
  const t = useT();
  const [query, setQuery] = useState('');
  const [editing, setEditing] = useState<T | null>(null);
  const [isNew, setIsNew] = useState(false);

  const filtered = useMemo(() => {
    const q = query.toLocaleLowerCase('hu');
    return q ? items.filter((i) => JSON.stringify(i).toLocaleLowerCase('hu').includes(q)) : items;
  }, [items, query]);

  const save = () => {
    if (!editing) return;
    onChange(isNew ? [editing, ...items] : items.map((i) => (i.id === editing.id ? editing : i)));
    setEditing(null);
  };

  const setField = (key: string, value: unknown) => setEditing((e) => (e ? ({ ...e, [key]: value } as T) : e));

  return (
    <div className="space-y-3">
      <div className="flex gap-2">
        <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder={t.admin.search} className={clsx(inputCls, 'mt-0')} />
        <Button
          size="sm"
          variant="gold"
          onClick={() => {
            setEditing(create());
            setIsNew(true);
          }}
        >
          + {t.admin.add}
        </Button>
      </div>
      <p className="label">{t.admin.count(filtered.length)}</p>
      <ul className="divide-y divide-gold-400/5 rounded-2xl border border-gold-400/10">
        {filtered.map((item) => (
          <li key={item.id} className={clsx('flex items-center gap-3 px-3 py-2', item.enabled === false && 'opacity-40')}>
            {item.enabled !== undefined && (
              <input
                type="checkbox"
                checked={item.enabled}
                title={t.admin.enabled}
                onChange={(e) => onChange(items.map((i) => (i.id === item.id ? { ...i, enabled: e.target.checked } : i)))}
                className="h-5 w-5 accent-[#d4af37]"
              />
            )}
            <button
              type="button"
              className="min-w-0 flex-1 text-left"
              onClick={() => {
                setEditing(structuredClone(item));
                setIsNew(false);
              }}
            >
              <span className="block truncate text-gold-100">{title(item)}</span>
              {subtitle && <span className="block truncate text-xs text-gold-200/40">{subtitle(item)}</span>}
            </button>
            <button
              type="button"
              className="text-blood-400"
              title={t.admin.delete}
              onClick={() => window.confirm(t.admin.deleteConfirm) && onChange(items.filter((i) => i.id !== item.id))}
            >
              ✕
            </button>
          </li>
        ))}
      </ul>

      <Modal open={!!editing} onClose={() => setEditing(null)} title={isNew ? t.admin.add : t.admin.edit}>
        {editing && (
          <div className="space-y-3">
            {fields.map((f) => {
              const value = (editing as Record<string, unknown>)[f.key];
              return (
                <label key={f.key} className="block text-sm">
                  <span className="label">{f.label}</span>
                  {f.type === 'text' && <input className={inputCls} value={String(value ?? '')} onChange={(e) => setField(f.key, e.target.value)} />}
                  {f.type === 'textarea' && (
                    <textarea rows={3} className={inputCls} value={String(value ?? '')} onChange={(e) => setField(f.key, e.target.value)} />
                  )}
                  {f.type === 'csv' && (
                    <input
                      className={inputCls}
                      value={((value as string[]) ?? []).join(', ')}
                      onChange={(e) => setField(f.key, e.target.value.split(',').map((s) => s.trimStart()))}
                      onBlur={(e) => setField(f.key, e.target.value.split(',').map((s) => s.trim()).filter(Boolean))}
                    />
                  )}
                  {f.type === 'select' && (
                    <select
                      className={inputCls}
                      value={String(value)}
                      onChange={(e) => setField(f.key, f.numeric ? Number(e.target.value) : e.target.value)}
                    >
                      {f.options.map((o) => (
                        <option key={o.value} value={o.value}>
                          {o.label}
                        </option>
                      ))}
                    </select>
                  )}
                  {f.type === 'bool' && (
                    <input type="checkbox" className="ml-2 h-5 w-5 accent-[#d4af37]" checked={!!value} onChange={(e) => setField(f.key, e.target.checked)} />
                  )}
                </label>
              );
            })}
            <div className="flex gap-2 pt-2">
              <Button variant="ghost" className="flex-1" onClick={() => setEditing(null)}>
                {t.common.cancel}
              </Button>
              <Button variant="gold" className="flex-1" onClick={save}>
                {t.common.save}
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}

export function makeId(prefix: string): string {
  return `${prefix}-${Math.random().toString(36).slice(2, 9)}`;
}
