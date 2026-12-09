import React, { useCallback, useEffect, useState } from 'react';
import { extraerMensajeError } from '../services/api';
import {
  actualizarAutor,
  crearAutor,
  eliminarAutor,
  listarAutores,
} from '../services/autoresService';
import AlertBanner from '../components/common/AlertBanner';
import ConfirmDialog from '../components/common/ConfirmDialog';
import DataTable from '../components/common/DataTable';
import Modal from '../components/common/Modal';
import Spinner from '../components/common/Spinner';
import AutorForm from '../components/forms/AutorForm';

/**
 * Vista CRUD completa para gestionar Autores (/api/autores/).
 */
function AutoresView() {
  const [autores, setAutores] = useState([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [alert, setAlert] = useState({ type: '', message: '' });

  const [modalOpen, setModalOpen] = useState(false);
  const [editingAutor, setEditingAutor] = useState(null);
  const [deletingAutor, setDeletingAutor] = useState(null);

  const cargarAutores = useCallback(async (termino = '') => {
    setLoading(true);
    try {
      const params = termino.trim() ? { search: termino.trim() } : {};
      const data = await listarAutores(params);
      setAutores(data);
    } catch (err) {
      setAlert({ type: 'error', message: extraerMensajeError(err) });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    cargarAutores('');
  }, [cargarAutores]);

  const handleBuscar = (e) => {
    e.preventDefault();
    cargarAutores(search);
  };

  const handleGuardar = async (payload) => {
    setSubmitting(true);
    try {
      if (editingAutor) {
        await actualizarAutor(editingAutor.id, payload);
        setAlert({ type: 'success', message: 'Autor actualizado correctamente.' });
      } else {
        await crearAutor(payload);
        setAlert({ type: 'success', message: 'Autor creado correctamente.' });
      }
      setModalOpen(false);
      setEditingAutor(null);
      await cargarAutores(search);
    } catch (err) {
      setAlert({ type: 'error', message: extraerMensajeError(err) });
    } finally {
      setSubmitting(false);
    }
  };

  const handleConfirmarEliminar = async () => {
    if (!deletingAutor) return;
    setSubmitting(true);
    try {
      await eliminarAutor(deletingAutor.id);
      setAlert({ type: 'success', message: 'Autor eliminado correctamente.' });
      setDeletingAutor(null);
      await cargarAutores(search);
    } catch (err) {
      setAlert({ type: 'error', message: extraerMensajeError(err) });
      setDeletingAutor(null);
    } finally {
      setSubmitting(false);
    }
  };

  const columnas = [
    { key: 'id', header: 'ID' },
    { key: 'nombre_completo', header: 'Nombre completo' },
    { key: 'nacionalidad', header: 'Nacionalidad' },
    {
      key: 'fecha_nacimiento',
      header: 'Nacimiento',
      render: (row) => row.fecha_nacimiento || 'No registrada',
    },
    {
      key: 'total_libros',
      header: 'Libros',
      render: (row) => <span className="badge badge-info">{row.total_libros}</span>,
    },
  ];

  return (
    <section>
      <div className="view-header">
        <div>
          <h2>Gestión de Autores</h2>
          <p>Alta, edición, búsqueda y control de integridad de autores.</p>
        </div>
        <button
          type="button"
          className="btn btn-primary"
          onClick={() => {
            setEditingAutor(null);
            setModalOpen(true);
          }}
        >
          + Nuevo Autor
        </button>
      </div>

      <AlertBanner
        type={alert.type}
        message={alert.message}
        onClose={() => setAlert({ type: '', message: '' })}
      />

      <form className="toolbar" onSubmit={handleBuscar}>
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Buscar por nombre, apellido o nacionalidad..."
        />
        <button type="submit" className="btn btn-secondary">
          Buscar
        </button>
        {search && (
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => {
              setSearch('');
              cargarAutores('');
            }}
          >
            Limpiar
          </button>
        )}
      </form>

      {loading ? (
        <Spinner message="Cargando autores..." />
      ) : (
        <DataTable
          columns={columnas}
          data={autores}
          emptyMessage="No se encontraron autores con ese criterio."
          renderActions={(autor) => (
            <>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => {
                  setEditingAutor(autor);
                  setModalOpen(true);
                }}
              >
                Editar
              </button>
              <button
                type="button"
                className="btn btn-danger btn-sm"
                onClick={() => setDeletingAutor(autor)}
              >
                Eliminar
              </button>
            </>
          )}
        />
      )}

      <Modal
        isOpen={modalOpen}
        title={editingAutor ? 'Editar Autor' : 'Registrar Nuevo Autor'}
        onClose={() => !submitting && setModalOpen(false)}
      >
        <AutorForm
          initialData={editingAutor}
          onSubmit={handleGuardar}
          onCancel={() => setModalOpen(false)}
          submitting={submitting}
        />
      </Modal>

      <ConfirmDialog
        isOpen={Boolean(deletingAutor)}
        title="Eliminar Autor"
        message={
          deletingAutor
            ? `¿Seguro que deseas eliminar a "${deletingAutor.nombre_completo}"? Si es el único autor de algún libro, la API lo bloqueará por integridad.`
            : ''
        }
        confirmText="Eliminar"
        loading={submitting}
        onConfirm={handleConfirmarEliminar}
        onCancel={() => setDeletingAutor(null)}
      />
    </section>
  );
}

export default AutoresView;
