import React, { useEffect, useState } from 'react';

const INITIAL_STATE = {
  titulo: '',
  isbn: '',
  anio_publicacion: new Date().getFullYear(),
  editorial: '',
  genero: '',
  stock_total: 1,
  stock_disponible: 1,
  autores: [],
};

/**
 * Formulario validado para crear o editar un Libro y seleccionar sus coautores (N:M).
 */
function LibroForm({ initialData, autoresDisponibles, onSubmit, onCancel, submitting }) {
  const [form, setForm] = useState(INITIAL_STATE);
  const [errors, setErrors] = useState({});

  useEffect(() => {
    if (initialData) {
      setForm({
        titulo: initialData.titulo || '',
        isbn: initialData.isbn || '',
        anio_publicacion: initialData.anio_publicacion || new Date().getFullYear(),
        editorial: initialData.editorial || '',
        genero: initialData.genero || '',
        stock_total: initialData.stock_total ?? 1,
        stock_disponible: initialData.stock_disponible ?? 1,
        autores: initialData.autores || [],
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

  const toggleAutor = (autorId) => {
    setForm((prev) => {
      const existe = prev.autores.includes(autorId);
      const autores = existe
        ? prev.autores.filter((id) => id !== autorId)
        : [...prev.autores, autorId];
      return { ...prev, autores };
    });
    setErrors((prev) => ({ ...prev, autores: '' }));
  };

  const validate = () => {
    const nuevos = {};
    const anioActual = new Date().getFullYear();
    const isbnLimpio = form.isbn.replace(/[-\s]/g, '').toUpperCase();
    const esIsbnValido =
      (/^\d{13}$/.test(isbnLimpio)) || (/^\d{9}[\dX]$/.test(isbnLimpio));

    if (!form.titulo.trim()) nuevos.titulo = 'El título es obligatorio.';
    if (!esIsbnValido) {
      nuevos.isbn = 'Debe ingresar un ISBN válido de 10 o 13 caracteres.';
    }
    const anio = Number(form.anio_publicacion);
    if (!Number.isInteger(anio) || anio < 1450 || anio > anioActual) {
      nuevos.anio_publicacion = `Año válido entre 1450 y ${anioActual}.`;
    }
    if (!form.editorial.trim()) nuevos.editorial = 'La editorial es obligatoria.';
    if (!form.genero.trim()) nuevos.genero = 'El género es obligatorio.';

    const total = Number(form.stock_total);
    if (!Number.isInteger(total) || total < 1) {
      nuevos.stock_total = 'El stock total debe ser mínimo 1.';
    }

    if (initialData) {
      const disp = Number(form.stock_disponible);
      if (!Number.isInteger(disp) || disp < 0 || disp > total) {
        nuevos.stock_disponible = 'Debe estar entre 0 y el stock total.';
      }
    }

    if (!form.autores || form.autores.length === 0) {
      nuevos.autores = 'Seleccione al menos un autor.';
    }

    setErrors(nuevos);
    return Object.keys(nuevos).length === 0;
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!validate()) return;

    const payload = {
      titulo: form.titulo.trim(),
      isbn: form.isbn.trim(),
      anio_publicacion: Number(form.anio_publicacion),
      editorial: form.editorial.trim(),
      genero: form.genero.trim(),
      stock_total: Number(form.stock_total),
      autores: form.autores,
    };

    if (initialData) {
      payload.stock_disponible = Number(form.stock_disponible);
    }

    onSubmit(payload);
  };

  return (
    <form onSubmit={handleSubmit} noValidate>
      <div className="form-grid">
        <div className="form-group full-width">
          <label htmlFor="libro-titulo">Título *</label>
          <input
            id="libro-titulo"
            name="titulo"
            value={form.titulo}
            onChange={handleChange}
            placeholder="Ej. La casa de los espíritus"
          />
          {errors.titulo && <span className="field-error">{errors.titulo}</span>}
        </div>

        <div className="form-group">
          <label htmlFor="libro-isbn">ISBN (10 o 13 dígitos) *</label>
          <input
            id="libro-isbn"
            name="isbn"
            value={form.isbn}
            onChange={handleChange}
            placeholder="978-956-11-1002-1"
          />
          {errors.isbn && <span className="field-error">{errors.isbn}</span>}
        </div>

        <div className="form-group">
          <label htmlFor="libro-anio">Año publicación *</label>
          <input
            id="libro-anio"
            type="number"
            name="anio_publicacion"
            value={form.anio_publicacion}
            onChange={handleChange}
          />
          {errors.anio_publicacion && (
            <span className="field-error">{errors.anio_publicacion}</span>
          )}
        </div>

        <div className="form-group">
          <label htmlFor="libro-editorial">Editorial *</label>
          <input
            id="libro-editorial"
            name="editorial"
            value={form.editorial}
            onChange={handleChange}
            placeholder="Ej. Anagrama"
          />
          {errors.editorial && <span className="field-error">{errors.editorial}</span>}
        </div>

        <div className="form-group">
          <label htmlFor="libro-genero">Género *</label>
          <input
            id="libro-genero"
            name="genero"
            value={form.genero}
            onChange={handleChange}
            placeholder="Ej. Programación / Ficción"
          />
          {errors.genero && <span className="field-error">{errors.genero}</span>}
        </div>

        <div className="form-group">
          <label htmlFor="libro-stock-total">Stock total *</label>
          <input
            id="libro-stock-total"
            type="number"
            min="1"
            name="stock_total"
            value={form.stock_total}
            onChange={handleChange}
          />
          {errors.stock_total && (
            <span className="field-error">{errors.stock_total}</span>
          )}
        </div>

        {initialData && (
          <div className="form-group">
            <label htmlFor="libro-stock-disp">Stock disponible *</label>
            <input
              id="libro-stock-disp"
              type="number"
              min="0"
              name="stock_disponible"
              value={form.stock_disponible}
              onChange={handleChange}
            />
            {errors.stock_disponible && (
              <span className="field-error">{errors.stock_disponible}</span>
            )}
          </div>
        )}

        <div className="form-group full-width">
          <label>Autores asociados (relación N:M) *</label>
          {autoresDisponibles.length === 0 ? (
            <span className="field-error">
              No hay autores registrados. Crea un autor primero.
            </span>
          ) : (
            <div className="checkbox-list">
              {autoresDisponibles.map((autor) => (
                <label key={autor.id} className="checkbox-item">
                  <input
                    type="checkbox"
                    checked={form.autores.includes(autor.id)}
                    onChange={() => toggleAutor(autor.id)}
                  />
                  <span>{autor.nombre_completo}</span>
                </label>
              ))}
            </div>
          )}
          {errors.autores && <span className="field-error">{errors.autores}</span>}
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
          {submitting ? 'Guardando...' : initialData ? 'Actualizar Libro' : 'Crear Libro'}
        </button>
      </div>
    </form>
  );
}

export default LibroForm;
