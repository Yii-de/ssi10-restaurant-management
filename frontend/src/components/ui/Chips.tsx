import React from 'react';
import { cx } from './cx';

/** Filter chip: active = brand border and tint. Use `aria-pressed` semantics (toggle button). */
export const CategoryChip: React.FC<
  Omit<React.ButtonHTMLAttributes<HTMLButtonElement>, 'aria-pressed'> & { active: boolean }
> = ({ active, className, type = 'button', ...rest }) => (
  <button
    type={type}
    aria-pressed={active}
    className={cx(
      'inline-flex shrink-0 items-center gap-2 rounded-full border-2 px-4 py-2 text-sm font-semibold transition duration-200 ease-out cursor-pointer',
      active
        ? 'border-brand bg-brand/8 text-brand shadow-soft-sm'
        : 'border-transparent bg-card text-ink-soft shadow-soft-sm hover:border-divider-strong hover:text-ink',
      className,
    )}
    {...rest}
  />
);

/** Horizontally scrollable row of chips. */
export const ChipRow: React.FC<React.HTMLAttributes<HTMLDivElement>> = ({ className, ...rest }) => (
  <div className={cx('flex gap-2 overflow-x-auto pb-1', className)} {...rest} />
);

/** Segmented control (a few mutually exclusive options in one pill). */
export function SegmentedControl<T extends string>({
  value,
  options,
  onChange,
  label,
  className,
}: {
  value: T;
  options: { value: T; label: string }[];
  onChange: (value: T) => void;
  label: string;
  className?: string;
}) {
  return (
    <div role="group" aria-label={label} className={cx('inline-flex rounded-full bg-sand p-1', className)}>
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          aria-pressed={value === o.value}
          onClick={() => onChange(o.value)}
          className={cx(
            'rounded-full px-4 py-1.5 text-sm font-semibold transition-colors duration-200 cursor-pointer',
            value === o.value ? 'bg-card text-brand shadow-soft-sm' : 'text-ink-soft hover:text-ink',
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

/** Tab list. Render the matching panel yourself. */
export function Tabs<T extends string>({
  value,
  tabs,
  onChange,
  label,
  className,
}: {
  value: T;
  tabs: { id: T; label: string }[];
  onChange: (value: T) => void;
  label: string;
  className?: string;
}) {
  return (
    <div role="tablist" aria-label={label} className={cx('flex gap-1 border-b border-divider', className)}>
      {tabs.map((t) => (
        <button
          key={t.id}
          type="button"
          role="tab"
          aria-selected={value === t.id}
          onClick={() => onChange(t.id)}
          className={cx(
            '-mb-px border-b-2 px-4 py-2.5 text-sm font-bold transition-colors duration-200 cursor-pointer',
            value === t.id ? 'border-brand text-brand' : 'border-transparent text-ink-soft hover:text-ink',
          )}
        >
          {t.label}
        </button>
      ))}
    </div>
  );
}
