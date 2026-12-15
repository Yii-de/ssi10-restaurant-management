import React from 'react';
import { cx } from './cx';

export interface IconButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  /** Required: an icon alone has no text for screen readers. */
  label: string;
  /** Optional count badge, only for numbers the page really has. */
  badge?: number;
  tone?: 'neutral' | 'brand';
  ref?: React.Ref<HTMLButtonElement>;
}

/** 42 x 42 square-ish icon button with a soft shadow. */
export const IconButton: React.FC<IconButtonProps> = ({
  label,
  badge,
  tone = 'neutral',
  className,
  children,
  type = 'button',
  ...rest
}) => (
  <button
    type={type}
    aria-label={label}
    title={label}
    className={cx(
      'relative inline-flex h-[42px] w-[42px] shrink-0 items-center justify-center rounded-input shadow-soft-sm transition-colors duration-200 ease-out cursor-pointer',
      'disabled:cursor-not-allowed disabled:opacity-50',
      tone === 'brand' ? 'bg-brand text-white hover:bg-brand-dark' : 'bg-card text-ink hover:bg-sand',
      className,
    )}
    {...rest}
  >
    {children}
    {badge !== undefined && badge > 0 && (
      <span className="absolute -right-1.5 -top-1.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-brand px-1 text-[11px] font-bold tabular-nums text-white">
        {badge}
      </span>
    )}
  </button>
);
