import React from 'react';
import Modal from './Modal';

/**
 * Diálogo modal de confirmación antes de ejecutar eliminaciones o devoluciones.
 */
function ConfirmDialog({
  isOpen,
  title,
  message,
  confirmText = 'Confirmar',
  confirmVariant = 'danger',
  loading = false,
  onConfirm,
  onCancel,
}) {
  return (
    <Modal isOpen={isOpen} title={title} onClose={onCancel} size="sm">
      <p style={{ marginTop: 0 }}>{message}</p>
      <div className="modal-footer">
        <button
          type="button"
          className="btn btn-secondary"
          onClick={onCancel}
          disabled={loading}
        >
          Cancelar
        </button>
        <button
          type="button"
          className={`btn btn-${confirmVariant}`}
          onClick={onConfirm}
          disabled={loading}
        >
          {loading ? 'Procesando...' : confirmText}
        </button>
      </div>
    </Modal>
  );
}

export default ConfirmDialog;
