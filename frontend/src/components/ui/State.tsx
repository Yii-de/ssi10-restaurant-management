import React from 'react';
import { cx } from './cx';

/** Friendly "nothing here" block. */
export const EmptyState: React.FC<{
  title: string;
  description?: string;
  icon?: React.ReactNode;
  action?: React.ReactNode;
  className?: string;
}> = ({ title, description, icon, action, className }) => (
  <div className={cx('flex flex-col items-center gap-2 px-4 py-10 text-center', className)}>
    {icon && <div className="flex h-14 w-14 items-center justify-center rounded-full bg-sand text-brand">{icon}</div>}
    <p className="text-base font-bold text-ink">{title}</p>
    {description && <p className="max-w-sm text-sm text-muted">{description}</p>}
    {action && <div className="mt-2">{action}</div>}
  </div>
);

/** Loading placeholder block. */
export const Skeleton: React.FC<{ className?: string }> = ({ className }) => (
  <div aria-hidden="true" className={cx('animate-pulse rounded-card bg-sand', className)} />
);

/** Inline error / success / info message with the right role. */
export const Notice: React.FC<{
  tone: 'danger' | 'success' | 'info' | 'warning';
  children: React.ReactNode;
  className?: string;
  role?: 'alert' | 'status';
}> = ({ tone, children, className, role }) => {
  const tones = {
    danger: 'border-danger-line bg-danger-tint text-brand-dark',
    success: 'border-success-line bg-success-tint text-success-ink',
    info: 'border-info-line bg-info-tint text-info',
    warning: 'border-gold-line bg-gold-tint text-gold-ink',
  };
  return (
    <div role={role ?? (tone === 'danger' ? 'alert' : 'status')} className={cx('rounded-input border p-3 text-sm', tones[tone], className)}>
      {children}
    </div>
  );
};
