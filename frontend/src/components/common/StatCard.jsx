import React from 'react';

/**
 * Tarjeta KPI para resumir métricas del sistema en el Dashboard principal.
 */
function StatCard({ label, value, hint }) {
  return (
    <article className="stat-card">
      <div className="stat-label">{label}</div>
      <div className="stat-value">{value}</div>
      {hint && <div className="stat-hint">{hint}</div>}
    </article>
  );
}

export default StatCard;
