import React from 'react';
import { Search } from 'lucide-react';
import { cx } from './cx';

/** Shared look of every text control, for native elements that cannot use the components below. */
export const fieldClass =
  'w-full rounded-input border border-divider-strong bg-paper px-4 text-sm text-ink placeholder:text-faint ' +
  'transition-colors duration-200 focus:border-brand focus:outline-none disabled:cursor-not-allowed disabled:bg-sand disabled:text-muted';

export const labelClass = 'block text-sm font-semibold text-ink-soft';

export const Input: React.FC<React.InputHTMLAttributes<HTMLInputElement> & { ref?: React.Ref<HTMLInputElement> }> = ({
  className,
  ...rest
}) => <input className={cx(fieldClass, 'h-12', className)} {...rest} />;

export const Select: React.FC<React.SelectHTMLAttributes<HTMLSelectElement> & { ref?: React.Ref<HTMLSelectElement> }> = ({
  className,
  ...rest
}) => <select className={cx(fieldClass, 'h-12 cursor-pointer', className)} {...rest} />;

export const Textarea: React.FC<React.TextareaHTMLAttributes<HTMLTextAreaElement> & { ref?: React.Ref<HTMLTextAreaElement> }> = ({
  className,
  ...rest
}) => <textarea className={cx(fieldClass, 'py-3', className)} {...rest} />;

/** Search box with a leading icon. `label` is the accessible name. */
export const SearchInput: React.FC<
  Omit<React.InputHTMLAttributes<HTMLInputElement>, 'type'> & { label: string; wrapperClassName?: string }
> = ({ label, className, wrapperClassName, ...rest }) => (
  <div className={cx('relative', wrapperClassName)}>
    <Search className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-faint" aria-hidden="true" />
    <input type="search" aria-label={label} className={cx(fieldClass, 'h-[52px] rounded-[16px] pl-12', className)} {...rest} />
  </div>
);

/** A label wrapping its control, with optional helper text. */
export const Field: React.FC<{ label: string; hint?: string; className?: string; children: React.ReactNode }> = ({
  label,
  hint,
  className,
  children,
}) => (
  <label className={cx(labelClass, className)}>
    {label}
    <span className="mt-1.5 block">{children}</span>
    {hint && <span className="mt-1 block text-xs font-normal text-muted">{hint}</span>}
  </label>
);
