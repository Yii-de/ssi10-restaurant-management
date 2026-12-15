import React from 'react';
import { ArrowRight } from 'lucide-react';
import { cx } from './cx';

/** Page title block with optional right-side actions. */
export const PageHeader: React.FC<{
  title: string;
  subtitle?: React.ReactNode;
  actions?: React.ReactNode;
  className?: string;
}> = ({ title, subtitle, actions, className }) => (
  <header className={cx('flex flex-wrap items-end justify-between gap-4', className)}>
    <div className="min-w-0">
      <h1 className="text-[32px] font-extrabold leading-[1.2] tracking-tight text-ink">{title}</h1>
      {subtitle && <p className="mt-1 max-w-3xl text-[15px] text-muted">{subtitle}</p>}
    </div>
    {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
  </header>
);

/** Section heading with a supporting line and an optional "View all" style action. */
export const SectionHeader: React.FC<{
  title: string;
  description?: string;
  actionLabel?: string;
  onAction?: () => void;
  className?: string;
}> = ({ title, description, actionLabel, onAction, className }) => (
  <div className={cx('flex items-end justify-between gap-3', className)}>
    <div>
      <h2 className="text-2xl font-bold leading-[1.3] text-ink">{title}</h2>
      {description && <p className="text-[13px] text-muted">{description}</p>}
    </div>
    {actionLabel && onAction && (
      <button
        type="button"
        onClick={onAction}
        className="inline-flex shrink-0 items-center gap-1 text-sm font-bold text-brand hover:text-brand-dark cursor-pointer"
      >
        {actionLabel}
        <ArrowRight className="h-4 w-4" aria-hidden="true" />
      </button>
    )}
  </div>
);

/** Small upper-case label above a group of controls or figures. */
export const Eyebrow: React.FC<{ children: React.ReactNode; className?: string }> = ({ children, className }) => (
  <p className={cx('text-xs font-bold uppercase tracking-wider text-muted', className)}>{children}</p>
);
