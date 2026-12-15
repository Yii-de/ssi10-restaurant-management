import React, { useRef } from 'react';
import { Button, Modal } from './ui';

interface ConfirmModalProps {
  open: boolean;
  title: string;
  message?: React.ReactNode;
  confirmLabel?: string;
  cancelLabel?: string;
  /** Style the confirm button as destructive (red). */
  danger?: boolean;
  /** Disables both buttons while the confirmed action is running. */
  loading?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

export const ConfirmModal: React.FC<ConfirmModalProps> = ({
  open,
  title,
  message,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  danger = false,
  loading = false,
  onConfirm,
  onCancel,
}) => {
  const cancelRef = useRef<HTMLButtonElement>(null);
  if (!open) return null;

  return (
    <Modal
      title={title}
      titleId="confirm-modal-title"
      busy={loading}
      onClose={onCancel}
      describedBy={message ? 'confirm-modal-message' : undefined}
      initialFocus={cancelRef}
    >
      {message && (
        <div id="confirm-modal-message" className="mt-2 text-sm text-ink-soft">
          {message}
        </div>
      )}
      <div className="mt-6 flex justify-end gap-2">
        <Button ref={cancelRef} variant="secondary" onClick={onCancel} disabled={loading}>
          {cancelLabel}
        </Button>
        <Button variant={danger ? 'danger' : 'primary'} onClick={onConfirm} disabled={loading}>
          {loading ? 'Working...' : confirmLabel}
        </Button>
      </div>
    </Modal>
  );
};
