import React from 'react';
import { cx } from './cx';

export type BadgeTone = 'neutral' | 'brand' | 'gold' | 'success' | 'info' | 'plum';

const TONES: Record<BadgeTone, string> = {
  neutral: 'bg-sand text-ink-soft',
  brand: 'bg-danger-tint text-brand-dark',
  gold: 'bg-gold-tint text-gold-ink',
  success: 'bg-success-tint text-success-ink',
  info: 'bg-info-tint text-info',
  plum: 'bg-plum-tint text-plum',
};

export interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  tone?: BadgeTone;
  /** Upper-case label, used for statuses. */
  upper?: boolean;
}

/** Small tinted pill. Use StatusPill for a status that maps to a tone. */
export const Badge: React.FC<BadgeProps> = ({ tone = 'neutral', upper = false, className, ...rest }) => (
  <span
    className={cx(
      'inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-bold tracking-wide',
      upper && 'uppercase',
      TONES[tone],
      className,
    )}
    {...rest}
  />
);

/** Status label with the tone passed in by the page, so each page keeps its own status meaning. */
export const StatusPill: React.FC<BadgeProps> = (props) => <Badge upper {...props} />;
