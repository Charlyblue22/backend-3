import React from 'react';

/**
 * Alerta reutilizable para informar éxitos, advertencias o errores de red/validación.
 */
function AlertBanner({ type = 'info', message, onClose }) {
  if (!message) return null;

  return (
    <div className={`alert alert-${type}`} role="alert">
      <span>{message}</span>
      {onClose && (
        <button
          type="button"
          className="alert-close"
          onClick={onClose}
          aria-label="Cerrar alerta"
        >
          ×
        </button>
      )}
    </div>
  );
}

export default AlertBanner;
