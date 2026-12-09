import React, { useCallback, useEffect, useState } from 'react';
import { extraerMensajeError } from '../services/api';
import { listarAutores } from '../services/autoresService';
import {
  actualizarLibro,
  crearLibro,
  eliminarLibro,
  listarLibros,
} from '../services/librosService';
import AlertBanner from '../components/common/AlertBanner';
import ConfirmDialog from '../components/common/ConfirmDialog';
import Modal from '../components/common/Modal';
import Spinner from '../components/common/Spinner';
import LibroForm from '../components/forms/LibroForm';
import LibroCard from '../components/libros/LibroCard';

/**
 * Vista CRUD del catálogo de Libros (/api/libros/).
 * Muestra tarjetas con autores (N:M), stock en tiempo real y filtros.
 */
function LibrosView() {
  const [libros, setLibros] = useState([]);
  const [autores, setAutores] = useState([]);
  const [search, setSearch] = useState('');
  const [disponible, setDisponible] = useState('');
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [alert, setAlert] = useState({ type: '', message: '' });

  const [modalOpen, setModalOpen] = useState(false);
  const [editingLibro, setEditingLibro] = useState(null);
  const [deletingLibro, setDeletingLibro] = useState(null);

  const cargarDatos = useCallback(async (termino = '', filtroDisp = '') => {
    setLoading(true);
    try {
      const params = {};
      if (termino.trim()) params.search = termino.trim();
      if (filtroDisp) params.disponible = filtroDisp;

      const [librosData, autoresData] = await Promise.all([
        listarLibros(params),
        listarAutores(),
      ]);
      setLibros(librosData);
      setAutores(autoresData);
    } catch (err) {
      setAlert({ type: 'error', message: extraerMensajeError(err) });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    cargarDatos('', '');
  }, [cargarDatos]);

  const handleFiltrar = (e) => {
    e.preventDefault();
    cargarDatos(search, disponible);
  };

  const handleGuardar = async (payload) => {
    setSubmitting(true);
    try {
      if (editingLibro) {
        await actualizarLibro(editingLibro.id, payload);
        setAlert({ type: 'success', message: 'Libro actualizado correctamente.' });
      } else {
        await crearLibro(payload);
        setAlert({ type: 'success', message: 'Libro registrado en el catálogo.' });
      }
      setModalOpen(false);
      setEditingLibro(null);
      await cargarDatos(search, disponible);
    } catch (err) {
      setAlert({ type: 'error', message: extraerMensajeError(err) });
    } finally {
      setSubmitting(false);
    }
  };

  const handleConfirmarEliminar = async () => {
    if (!deletingLibro) return;
    setSubmitting(true);
    try {
      await eliminarLibro(deletingLibro.id);
      setAlert({ type: 'success', message: 'Libro eliminado del catálogo.' });
      setDeletingLibro(null);
      await cargarDatos(search, disponible);
    } catch (err) {
      setAlert({ type: 'error', message: extraerMensajeError(err) });
      setDeletingLibro(null);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section>
      <div className="view-header">
        <div>
          <h2>Catálogo de Libros</h2>
          <p>Administra obras, coautorías (N:M), ISBN e inventario disponible.</p>
        </div>
        <button
          type="button"
          className="btn btn-primary"
          onClick={() => {
            setEditingLibro(null);
            setModalOpen(true);
          }}
        >
          + Nuevo Libro
        </button>
      </div>

      <AlertBanner
        type={alert.type}
        message={alert.message}
        onClose={() => setAlert({ type: '', message: '' })}
      />

      <form className="toolbar" onSubmit={handleFiltrar}>
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Buscar por título, ISBN, editorial o autor..."
        />
        <select
          value={disponible}
          onChange={(e) => {
            const val = e.target.value;
            setDisponible(val);
            cargarDatos(search, val);
          }}
        >
          <option value="">Todos los libros</option>
          <option value="true">Solo con stock disponible</option>
          <option value="false">Agotados (stock 0)</option>
        </select>
        <button type="submit" className="btn btn-secondary">
          Buscar
        </button>
      </form>

      {loading ? (
        <Spinner message="Cargando catálogo de libros..." />
      ) : libros.length === 0 ? (
        <div className="empty-state">No hay libros que coincidan con el filtro actual.</div>
      ) : (
        <div className="cards-grid">
          {libros.map((libro) => (
            <LibroCard
              key={libro.id}
              libro={libro}
              onEdit={(item) => {
                setEditingLibro(item);
                setModalOpen(true);
              }}
              onDelete={(item) => setDeletingLibro(item)}
            />
          ))}
        </div>
      )}

      <Modal
        isOpen={modalOpen}
        title={editingLibro ? 'Editar Libro' : 'Registrar Nuevo Libro'}
        onClose={() => !submitting && setModalOpen(false)}
      >
        <LibroForm
          initialData={editingLibro}
          autoresDisponibles={autores}
          onSubmit={handleGuardar}
          onCancel={() => setModalOpen(false)}
          submitting={submitting}
        />
      </Modal>

      <ConfirmDialog
        isOpen={Boolean(deletingLibro)}
        title="Eliminar Libro"
        message={
          deletingLibro
            ? `¿Seguro que deseas eliminar "${deletingLibro.titulo}"? Si posee préstamos registrados, Django PROTECT bloqueará la operación (HTTP 400).`
            : ''
        }
        confirmText="Eliminar"
        loading={submitting}
        onConfirm={handleConfirmarEliminar}
        onCancel={() => setDeletingLibro(null)}
      />
    </section>
  );
}

export default LibrosView;
