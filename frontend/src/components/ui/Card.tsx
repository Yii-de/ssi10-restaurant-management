import React from 'react';
import { cx } from './cx';

export interface CardProps extends React.HTMLAttributes<HTMLElement> {
  /** Adds the hover lift used by cards that are clickable as a whole. */
  interactive?: boolean;
  /** Larger rounded container for panels and kanban columns. */
  variant?: 'card' | 'panel' | 'sand';
  as?: 'div' | 'section' | 'article' | 'li';
  padded?: boolean;
}

const VARIANTS = {
  card: 'rounded-card bg-card shadow-soft-sm',
  panel: 'rounded-panel bg-card shadow-soft-md',
  sand: 'rounded-panel bg-sand',
};

export const Card: React.FC<CardProps> = ({
  interactive = false,
  variant = 'card',
  as: Tag = 'div',
  padded = true,
  className,
  ...rest
}) => (
  <Tag
    className={cx(
      VARIANTS[variant],
      padded && (variant === 'card' ? 'p-4' : 'p-5'),
      interactive &&
        'transition duration-200 ease-out hover:-translate-y-1 hover:shadow-soft-md motion-reduce:hover:translate-y-0',
      className,
    )}
    {...rest}
  />
);
