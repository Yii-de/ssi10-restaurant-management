import React, { useEffect, useRef } from 'react';
import { cx } from './cx';

export interface ModalProps {
  title: React.ReactNode;
  titleId: string;
  /** While busy the dialog cannot be dismissed. */
  busy?: boolean;
  onClose: () => void;
  size?: 'md' | 'lg' | 'xl';
  describedBy?: string;
  /** Focus this element first; defaults to the first enabled form control. */
  initialFocus?: React.RefObject<HTMLElement | null>;
  children: React.ReactNode;
}

/** Backdrop + dialog frame: Esc and backdrop click close it, focus returns to the opener. */
export const Modal: React.FC<ModalProps> = ({ title, titleId, busy = false, onClose, size = 'md', describedBy, initialFocus, children }) => {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const previouslyFocused = document.activeElement as HTMLElement | null;
    (initialFocus?.current ?? ref.current?.querySelector<HTMLElement>('input:not([disabled]), select, textarea'))?.focus();
    return () => previouslyFocused?.focus();
    // Focus once, when the dialog opens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !busy) onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [busy, onClose]);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-burgundy/45 p-4 backdrop-blur-[2px]" onClick={() => !busy && onClose()}>
      <div
        ref={ref}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={describedBy}
        className={cx(
          'max-h-[90vh] w-full overflow-y-auto rounded-panel bg-card p-7 shadow-soft-lg',
          size === 'xl' ? 'max-w-4xl' : size === 'lg' ? 'max-w-2xl' : 'max-w-md',
        )}
        onClick={(e) => e.stopPropagation()}
      >
        <h2 id={titleId} className="text-xl font-bold text-ink">
          {title}
        </h2>
        {children}
      </div>
    </div>
  );
};
