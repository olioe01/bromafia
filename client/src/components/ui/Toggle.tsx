import clsx from 'clsx';

interface Props {
  checked: boolean;
  onChange(v: boolean): void;
  label: string;
  hint?: string;
  disabled?: boolean;
}

export function Toggle({ checked, onChange, label, hint, disabled }: Props) {
  return (
    <label className={clsx('flex items-start gap-3 py-2', disabled ? 'opacity-50' : 'cursor-pointer')}>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        disabled={disabled}
        onClick={() => onChange(!checked)}
        className={clsx(
          'relative mt-0.5 h-7 w-12 shrink-0 rounded-full border transition-colors',
          checked ? 'bg-blood-600 border-blood-400' : 'bg-noir-700 border-gold-400/20',
        )}
      >
        <span
          className={clsx(
            'absolute top-0.5 h-5.5 w-5.5 rounded-full bg-gold-200 shadow transition-all',
            checked ? 'left-[1.45rem]' : 'left-0.5',
          )}
        />
      </button>
      <span className="text-sm leading-tight">
        <span className="block text-gold-100">{label}</span>
        {hint && <span className="mt-0.5 block text-xs text-gold-200/50">{hint}</span>}
      </span>
    </label>
  );
}
