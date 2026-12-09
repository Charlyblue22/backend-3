import React, { useEffect, useState } from 'react';

function obtenerFechaHoy() {
  return new Date().toISOString().split('T')[0];
}

function sumarDias(fechaISO, dias) {
  const fecha = new Date(`${fechaISO}T00:00:00`);
  fecha.setDate(fecha.getDate() + dias);
  return fecha.toISOString().split('T')[0];
}

/**
 * Formulario controlado para registrar o editar un Préstamo.
 * Impide seleccionar libros sin stock al crear y valida rango de fechas y correo.
 */
function PrestamoForm({ initialData, librosDisponibles, onSubmit, onCancel, submitting }) {
  const hoy = obtenerFechaHoy();

  const [form, setForm] = useState({
    libro: '',
    nombre_lector: '',
    email_lector: '',
    fecha_prestamo: hoy,
    fecha_devolucion_estimada: sumarDias(hoy, 14),
    estado: 'PRESTADO',
    observaciones: '',
  });
  const [errors, setErrors] = useState({});

  useEffect(() => {
    if (initialData) {
      setForm({
        libro: String(initialData.libro),
        nombre_lector: initialData.nombre_lector || '',
        email_lector: initialData.email_lector || '',
        fecha_prestamo: initialData.fecha_prestamo || hoy,
        fecha_devolucion_estimada:
          initialData.fecha_devolucion_estimada || sumarDias(hoy, 14),
        estado: initialData.estado || 'PRESTADO',
        observaciones: initialData.observaciones || '',
      });
    } else {
      const primerDisponible = librosDisponibles.find((l) => l.stock_disponible > 0);
      setForm({
        libro: primerDisponible ? String(primerDisponible.id) : '',
        nombre_lector: '',
        email_lector: '',
        fecha_prestamo: hoy,
        fecha_devolucion_estimada: sumarDias(hoy, 14),
        estado: 'PRESTADO',
        observaciones: '',
      });
    }
    setErrors({});
  }, [initialData, librosDisponibles, hoy]);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
    setErrors((prev) => ({ ...prev, [name]: '' }));
  };

  const validate = () => {
    const nuevos = {};
    if (!form.libro) nuevos.libro = 'Seleccione un libro.';
    if (!form.nombre_lector.trim()) {
      nuevos.nombre_lector = 'El nombre del lector es obligatorio.';
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email_lector.trim())) {
      nuevos.email_lector = 'Ingrese un correo electrónico válido.';
    }
    if (!form.fecha_prestamo) {
      nuevos.fecha_prestamo = 'La fecha de préstamo es obligatoria.';
    }
    if (!form.fecha_devolucion_estimada) {
      nuevos.fecha_devolucion_estimada = 'La fecha estimada es obligatoria.';
    } else if (form.fecha_devolucion_estimada < form.fecha_prestamo) {
      nuevos.fecha_devolucion_estimada =
        'No puede ser anterior a la fecha de préstamo.';
    }

    setErrors(nuevos);
    return Object.keys(nuevos).length === 0;
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!validate()) return;

    onSubmit({
      libro: Number(form.libro),
      nombre_lector: form.nombre_lector.trim(),
      email_lector: form.email_lector.trim(),
      fecha_prestamo: form.fecha_prestamo,
      fecha_devolucion_estimada: form.fecha_devolucion_estimada,
      estado: form.estado,
      observaciones: form.observaciones.trim(),
    });
  };

  return (
    <form onSubmit={handleSubmit} noValidate>
      <div className="form-grid">
        <div className="form-group full-width">
          <label htmlFor="prestamo-libro">Libro *</label>
          <select
            id="prestamo-libro"
            name="libro"
            value={form.libro}
            onChange={handleChange}
            disabled={Boolean(initialData)}
          >
            <option value="">-- Seleccione un libro --</option>
            {librosDisponibles.map((libro) => (
              <option
                key={libro.id}
                value={libro.id}
                disabled={!initialData && libro.stock_disponible === 0}
              >
                {libro.titulo} — ({libro.stock_disponible}/{libro.stock_total} disp.)
                {libro.stock_disponible === 0 ? ' [AGOTADO]' : ''}
              </option>
            ))}
          </select>
          {errors.libro && <span className="field-error">{errors.libro}</span>}
        </div>

        <div className="form-group">
          <label htmlFor="prestamo-lector">Nombre del lector *</label>
          <input
            id="prestamo-lector"
            name="nombre_lector"
            value={form.nombre_lector}
            onChange={handleChange}
            placeholder="Ej. Camila Rojas"
          />
          {errors.nombre_lector && (
            <span className="field-error">{errors.nombre_lector}</span>
          )}
        </div>

        <div className="form-group">
          <label htmlFor="prestamo-email">Correo del lector *</label>
          <input
            id="prestamo-email"
            type="email"
            name="email_lector"
            value={form.email_lector}
            onChange={handleChange}
            placeholder="camila@inacapmail.cl"
          />
          {errors.email_lector && (
            <span className="field-error">{errors.email_lector}</span>
          )}
        </div>

        <div className="form-group">
          <label htmlFor="prestamo-fecha">Fecha préstamo *</label>
          <input
            id="prestamo-fecha"
            type="date"
            name="fecha_prestamo"
            value={form.fecha_prestamo}
            onChange={handleChange}
          />
          {errors.fecha_prestamo && (
            <span className="field-error">{errors.fecha_prestamo}</span>
          )}
        </div>

        <div className="form-group">
          <label htmlFor="prestamo-fecha-est">Devolución estimada *</label>
          <input
            id="prestamo-fecha-est"
            type="date"
            name="fecha_devolucion_estimada"
            value={form.fecha_devolucion_estimada}
            onChange={handleChange}
          />
          {errors.fecha_devolucion_estimada && (
            <span className="field-error">{errors.fecha_devolucion_estimada}</span>
          )}
        </div>

        {initialData && (
          <div className="form-group">
            <label htmlFor="prestamo-estado">Estado</label>
            <select
              id="prestamo-estado"
              name="estado"
              value={form.estado}
              onChange={handleChange}
            >
              <option value="PRESTADO">Prestado</option>
              <option value="ATRASADO">Atrasado</option>
              <option value="DEVUELTO">Devuelto</option>
            </select>
          </div>
        )}

        <div className="form-group full-width">
          <label htmlFor="prestamo-obs">Observaciones</label>
          <textarea
            id="prestamo-obs"
            name="observaciones"
            rows={2}
            value={form.observaciones}
            onChange={handleChange}
            placeholder="Notas de entrega o estado del ejemplar (opcional)"
          />
        </div>
      </div>

      <div className="modal-footer">
        <button
          type="button"
          className="btn btn-secondary"
          onClick={onCancel}
          disabled={submitting}
        >
          Cancelar
        </button>
        <button type="submit" className="btn btn-primary" disabled={submitting}>
          {submitting
            ? 'Procesando...'
            : initialData
            ? 'Actualizar Préstamo'
            : 'Registrar Préstamo'}
        </button>
      </div>
    </form>
  );
}

export default PrestamoForm;
