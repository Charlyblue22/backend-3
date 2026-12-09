import React from 'react';

/**
 * Tarjeta visual de un Libro mostrando sus autores asociados (relación N:M),
 * su código ISBN y su estado de inventario en tiempo real.
 */
function LibroCard({ libro, onEdit, onDelete }) {
  const sinStock = libro.stock_disponible === 0;

  return (
    <article className="book-card">
      <div>
        <div className="book-card-header">
          <h3 className="book-card-title">{libro.titulo}</h3>
          <span className={`badge ${sinStock ? 'badge-danger' : 'badge-success'}`}>
            {sinStock
              ? 'Sin stock'
              : `${libro.stock_disponible}/${libro.stock_total} disp.`}
          </span>
        </div>

        <div className="book-card-meta" style={{ marginTop: '0.5rem' }}>
          <span>
            <strong>ISBN:</strong> {libro.isbn}
          </span>
          <span>
            <strong>Editorial:</strong> {libro.editorial} ({libro.anio_publicacion})
          </span>
          <span>
            <strong>Género:</strong> {libro.genero}
          </span>
        </div>

        <div className="book-card-authors" style={{ marginTop: '0.65rem' }}>
          {(libro.autores_detalle || []).map((autor) => (
            <span key={autor.id} className="tag">
              {autor.nombre_completo}
            </span>
          ))}
        </div>
      </div>

      <div className="book-card-actions">
        <button
          type="button"
          className="btn btn-secondary btn-sm"
          onClick={() => onEdit(libro)}
        >
          Editar
        </button>
        <button
          type="button"
          className="btn btn-danger btn-sm"
          onClick={() => onDelete(libro)}
        >
          Eliminar
        </button>
      </div>
    </article>
  );
}

export default LibroCard;
