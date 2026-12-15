import React from 'react';
import { Loader2 } from 'lucide-react';
import { cx } from './cx';

export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger';
export type ButtonSize = 'sm' | 'md' | 'lg';

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  /** Shows a spinner and blocks clicks; the label stays so the button keeps its width. */
  loading?: boolean;
  ref?: React.Ref<HTMLButtonElement>;
}

const VARIANTS: Record<ButtonVariant, string> = {
  primary: 'bg-brand text-white shadow-soft-sm hover:bg-brand-dark',
  secondary: 'border border-divider-strong bg-card text-ink hover:bg-sand',
  ghost: 'text-ink-soft hover:bg-sand hover:text-ink',
  danger: 'bg-brand-dark text-white shadow-soft-sm hover:bg-burgundy',
};

const SIZES: Record<ButtonSize, string> = {
  sm: 'h-8 gap-1.5 px-3.5 text-[13px]',
  md: 'h-11 gap-2 px-6 text-sm',
  lg: 'h-12 gap-2 px-7 text-[15px]',
};

/** Pill button. `primary` is the brand red call to action. */
export const Button: React.FC<ButtonProps> = ({
  variant = 'primary',
  size = 'md',
  loading = false,
  disabled,
  className,
  children,
  type = 'button',
  ...rest
}) => (
  <button
    type={type}
    disabled={disabled || loading}
    aria-busy={loading || undefined}
    className={cx(
      'inline-flex shrink-0 items-center justify-center rounded-full font-bold transition-colors duration-200 ease-out cursor-pointer',
      'disabled:cursor-not-allowed disabled:opacity-50',
      VARIANTS[variant],
      SIZES[size],
      className,
    )}
    {...rest}
  >
    {loading && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
    {children}
  </button>
);
