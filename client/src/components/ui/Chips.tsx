import clsx from 'clsx';

interface Option<T extends string> {
  value: T;
  label: string;
}

interface Props<T extends string> {
  options: Option<T>[];
  selected: T[];
  onChange(v: T[]): void;
  multi?: boolean;
  disabled?: boolean;
  minSelected?: number;
}

/** Egy- vagy többválasztós "chip" sor. */
export function Chips<T extends string>({ options, selected, onChange, multi = true, disabled, minSelected = 1 }: Props<T>) {
  const toggle = (v: T) => {
    if (!multi) return onChange([v]);
    const has = selected.includes(v);
    if (has && selected.length <= minSelected) return;
    onChange(has ? selected.filter((s) => s !== v) : [...selected, v]);
  };
  return (
    <div className="flex flex-wrap gap-2">
      {options.map((o) => {
        const on = selected.includes(o.value);
        return (
          <button
            key={o.value}
            type="button"
            disabled={disabled}
            onClick={() => toggle(o.value)}
            className={clsx(
              'rounded-full border px-3 py-1.5 text-sm transition-colors disabled:opacity-50',
              on ? 'border-gold-400 bg-gold-400/15 text-gold-200' : 'border-gold-400/15 bg-noir-700/60 text-gold-200/50',
            )}
          >
            {o.label}
          </button>
        );
      })}
    </div>
  );
}
