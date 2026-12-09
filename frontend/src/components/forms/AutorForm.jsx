import React, { useEffect, useState } from 'react';

const INITIAL_STATE = {
  nombre: '',
  apellido: '',
  nacionalidad: '',
  fecha_nacimiento: '',
  biografia: '',
};

/**
 * Formulario controlado para crear o editar un Autor con validación previa en cliente.
 */
function AutorForm({ initialData, onSubmit, onCancel, submitting }) {
  const [form, setForm] = useState(INITIAL_STATE);
  const [errors, setErrors] = useState({});

  useEffect(() => {
    if (initialData) {
      setForm({
        nombre: initialData.nombre || '',
        apellido: initialData.apellido || '',
        nacionalidad: initialData.nacionalidad || '',
        fecha_nacimiento: initialData.fecha_nacimiento || '',
        biografia: initialData.biografia || '',
      });
    } else {
      setForm(INITIAL_STATE);
    }
    setErrors({});
  }, [initialData]);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
    setErrors((prev) => ({ ...prev, [name]: '' }));
  };

  const validate = () => {
    const nuevos = {};
    if (!form.nombre.trim()) nuevos.nombre = 'El nombre es obligatorio.';
    if (!form.apellido.trim()) nuevos.apellido = 'El apellido es obligatorio.';
    if (!form.nacionalidad.trim()) nuevos.nacionalidad = 'La nacionalidad es obligatoria.';
    if (form.fecha_nacimiento) {
      const hoy = new Date().toISOString().split('T')[0];
      if (form.fecha_nacimiento > hoy) {
        nuevos.fecha_nacimiento = 'La fecha no puede ser futura.';
      }
    }
    setErrors(nuevos);
    return Object.keys(nuevos).length === 0;
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!validate()) return;

    onSubmit({
      nombre: form.nombre.trim(),
      apellido: form.apellido.trim(),
      nacionalidad: form.nacionalidad.trim(),
      fecha_nacimiento: form.fecha_nacimiento || null,
      biografia: form.biografia.trim(),
    });
  };

  return (
    <form onSubmit={handleSubmit} noValidate>
      <div className="form-grid">
        <div className="form-group">
          <label htmlFor="autor-nombre">Nombre *</label>
          <input
            id="autor-nombre"
            name="nombre"
            value={form.nombre}
            onChange={handleChange}
            placeholder="Ej. Isabel"
          />
          {errors.nombre && <span className="field-error">{errors.nombre}</span>}
        </div>

        <div className="form-group">
          <label htmlFor="autor-apellido">Apellido *</label>
          <input
            id="autor-apellido"
            name="apellido"
            value={form.apellido}
            onChange={handleChange}
            placeholder="Ej. Allende"
          />
          {errors.apellido && <span className="field-error">{errors.apellido}</span>}
        </div>

        <div className="form-group">
          <label htmlFor="autor-nacionalidad">Nacionalidad *</label>
          <input
            id="autor-nacionalidad"
            name="nacionalidad"
            value={form.nacionalidad}
            onChange={handleChange}
            placeholder="Ej. Chilena"
          />
          {errors.nacionalidad && (
            <span className="field-error">{errors.nacionalidad}</span>
          )}
        </div>

        <div className="form-group">
          <label htmlFor="autor-fecha">Fecha de nacimiento</label>
          <input
            id="autor-fecha"
            type="date"
            name="fecha_nacimiento"
            value={form.fecha_nacimiento}
            onChange={handleChange}
          />
          {errors.fecha_nacimiento && (
            <span className="field-error">{errors.fecha_nacimiento}</span>
          )}
        </div>

        <div className="form-group full-width">
          <label htmlFor="autor-bio">Biografía</label>
          <textarea
            id="autor-bio"
            name="biografia"
            rows={3}
            value={form.biografia}
            onChange={handleChange}
            placeholder="Breve reseña del autor (opcional)"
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
          {submitting ? 'Guardando...' : initialData ? 'Actualizar Autor' : 'Crear Autor'}
        </button>
      </div>
    </form>
  );
}

export default AutorForm;
