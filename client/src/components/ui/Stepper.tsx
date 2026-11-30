interface Props {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  onChange(v: number): void;
  disabled?: boolean;
  format?: (v: number) => string;
}

export function Stepper({ label, value, min, max, step = 1, onChange, disabled, format }: Props) {
  const set = (v: number) => onChange(Math.min(max, Math.max(min, v)));
  const btn =
    'h-9 w-9 rounded-xl bg-noir-700 border border-gold-400/20 text-gold-300 text-xl leading-none disabled:opacity-30';
  return (
    <div className="flex items-center justify-between gap-3 py-1.5">
      <span className="text-sm text-gold-100">{label}</span>
      <div className="flex items-center gap-2">
        <button type="button" className={btn} disabled={disabled || value <= min} onClick={() => set(value - step)}>
          −
        </button>
        <span className="w-12 text-center font-display text-lg text-gold-300 tabular-nums">
          {format ? format(value) : value}
        </span>
        <button type="button" className={btn} disabled={disabled || value >= max} onClick={() => set(value + step)}>
          +
        </button>
      </div>
    </div>
  );
}
