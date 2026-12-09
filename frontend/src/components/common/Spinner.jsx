import React from 'react';

/**
 * Indicador visual de carga mostrado mientras se esperan respuestas asíncronas de la API.
 */
function Spinner({ message = 'Cargando datos...' }) {
  return (
    <div className="spinner-wrapper" role="status" aria-live="polite">
      <div className="spinner" />
      <span>{message}</span>
    </div>
  );
}

export default Spinner;
