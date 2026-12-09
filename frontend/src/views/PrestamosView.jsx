import React, { useCallback, useEffect, useState } from 'react';
import { extraerMensajeError } from '../services/api';
import { listarLibros } from '../services/librosService';
import {
  actualizarPrestamo,
  crearPrestamo,
  devolverPrestamo,
  eliminarPrestamo,
  listarPrestamos,
} from '../services/prestamosService';
import AlertBanner from '../components/common/AlertBanner';
import ConfirmDialog from '../components/common/ConfirmDialog';
import DataTable from '../components/common/DataTable';
import Modal from '../components/common/Modal';
import Spinner from '../components/common/Spinner';
import PrestamoForm from '../components/forms/PrestamoForm';

const BADGE_ESTADO = {
  PRESTADO: 'badge-warning',
  ATRASADO: 'badge-danger',
  DEVUELTO: 'badge-success',
};

/**
 * Vista CRUD de Préstamos (/api/prestamos/) con flujo completo de salida y devolución.
 */
function PrestamosView() {
  const [prestamos, setPrestamos] = useState([]);
  const [libros, setLibros] = useState([]);
  const [search, setSearch] = useState('');
  const [estadoFiltro, setEstadoFiltro] = useState('');
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [alert, setAlert] = useState({ type: '', message: '' });

  const [modalOpen, setModalOpen] = useState(false);
  const [editingPrestamo, setEditingPrestamo] = useState(null);
  const [returningPrestamo, setReturningPrestamo] = useState(null);
  const [deletingPrestamo, setDeletingPrestamo] = useState(null);

  const cargarDatos = useCallback(async (termino = '', estado = '') => {
    setLoading(true);
    try {
      const params = {};
      if (termino.trim()) params.search = termino.trim();
      if (estado) params.estado = estado;

      const [prestamosData, librosData] = await Promise.all([
        listarPrestamos(params),
        listarLibros(),
      ]);
      setPrestamos(prestamosData);
      setLibros(librosData);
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
    cargarDatos(search, estadoFiltro);
  };

  const handleGuardar = async (payload) => {
    setSubmitting(true);
    try {
      if (editingPrestamo) {
        await actualizarPrestamo(editingPrestamo.id, payload);
        setAlert({ type: 'success', message: 'Préstamo actualizado correctamente.' });
      } else {
        await crearPrestamo(payload);
        setAlert({
          type: 'success',
          message: 'Préstamo registrado. Se descontó 1 ejemplar del stock.',
        });
      }
      setModalOpen(false);
      setEditingPrestamo(null);
      await cargarDatos(search, estadoFiltro);
    } catch (err) {
      setAlert({ type: 'error', message: extraerMensajeError(err) });
    } finally {
      setSubmitting(false);
    }
  };

  const handleConfirmarDevolucion = async () => {
    if (!returningPrestamo) return;
    setSubmitting(true);
    try {
      await devolverPrestamo(returningPrestamo.id);
      setAlert({
        type: 'success',
        message: 'Devolución registrada. Se repuso +1 al stock disponible.',
      });
      setReturningPrestamo(null);
      await cargarDatos(search, estadoFiltro);
    } catch (err) {
      setAlert({ type: 'error', message: extraerMensajeError(err) });
      setReturningPrestamo(null);
    } finally {
      setSubmitting(false);
    }
  };

  const handleConfirmarEliminar = async () => {
    if (!deletingPrestamo) return;
    setSubmitting(true);
    try {
      await eliminarPrestamo(deletingPrestamo.id);
      setAlert({ type: 'success', message: 'Registro de préstamo eliminado.' });
      setDeletingPrestamo(null);
      await cargarDatos(search, estadoFiltro);
    } catch (err) {
      setAlert({ type: 'error', message: extraerMensajeError(err) });
      setDeletingPrestamo(null);
    } finally {
      setSubmitting(false);
    }
  };

  const columnas = [
    { key: 'id', header: 'ID' },
    { key: 'libro_titulo', header: 'Libro' },
    {
      key: 'nombre_lector',
      header: 'Lector',
      render: (row) => (
        <div>
          <strong>{row.nombre_lector}</strong>
          <div style={{ fontSize: '0.78rem', color: '#64748b' }}>
            {row.email_lector}
          </div>
        </div>
      ),
    },
    { key: 'fecha_prestamo', header: 'Préstamo' },
    { key: 'fecha_devolucion_estimada', header: 'Estimada' },
    {
      key: 'fecha_devolucion_real',
      header: 'Dev. Real',
      render: (row) => row.fecha_devolucion_real || 'Pendiente',
    },
    {
      key: 'estado',
      header: 'Estado',
      render: (row) => (
        <span className={`badge ${BADGE_ESTADO[row.estado] || 'badge-info'}`}>
          {row.estado_display || row.estado}
        </span>
      ),
    },
  ];

  return (
    <section>
      <div className="view-header">
        <div>
          <h2>Control de Préstamos</h2>
          <p>Registra entregas y devoluciones con ajuste automático de stock.</p>
        </div>
        <button
          type="button"
          className="btn btn-primary"
          onClick={() => {
            setEditingPrestamo(null);
            setModalOpen(true);
          }}
        >
          + Nuevo Préstamo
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
          placeholder="Buscar por lector, correo, libro o ISBN..."
        />
        <select
          value={estadoFiltro}
          onChange={(e) => {
            const val = e.target.value;
            setEstadoFiltro(val);
            cargarDatos(search, val);
          }}
        >
          <option value="">Todos los estados</option>
          <option value="PRESTADO">Prestado</option>
          <option value="ATRASADO">Atrasado</option>
          <option value="DEVUELTO">Devuelto</option>
        </select>
        <button type="submit" className="btn btn-secondary">
          Buscar
        </button>
      </form>

      {loading ? (
        <Spinner message="Cargando préstamos..." />
      ) : (
        <DataTable
          columns={columnas}
          data={prestamos}
          emptyMessage="No hay préstamos registrados con ese criterio."
          renderActions={(prestamo) => (
            <>
              {prestamo.estado !== 'DEVUELTO' && (
                <button
                  type="button"
                  className="btn btn-success btn-sm"
                  onClick={() => setReturningPrestamo(prestamo)}
                >
                  Devolver
                </button>
              )}
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => {
                  setEditingPrestamo(prestamo);
                  setModalOpen(true);
                }}
              >
                Editar
              </button>
              <button
                type="button"
                className="btn btn-danger btn-sm"
                onClick={() => setDeletingPrestamo(prestamo)}
              >
                Eliminar
              </button>
            </>
          )}
        />
      )}

      <Modal
        isOpen={modalOpen}
        title={editingPrestamo ? 'Editar Préstamo' : 'Registrar Nuevo Préstamo'}
        onClose={() => !submitting && setModalOpen(false)}
      >
        <PrestamoForm
          initialData={editingPrestamo}
          librosDisponibles={libros}
          onSubmit={handleGuardar}
          onCancel={() => setModalOpen(false)}
          submitting={submitting}
        />
      </Modal>

      <ConfirmDialog
        isOpen={Boolean(returningPrestamo)}
        title="Confirmar Devolución"
        message={
          returningPrestamo
            ? `¿Registrar la devolución de "${returningPrestamo.libro_titulo}" prestado a ${returningPrestamo.nombre_lector}?`
            : ''
        }
        confirmText="Marcar como Devuelto"
        confirmVariant="success"
        loading={submitting}
        onConfirm={handleConfirmarDevolucion}
        onCancel={() => setReturningPrestamo(null)}
      />

      <ConfirmDialog
        isOpen={Boolean(deletingPrestamo)}
        title="Eliminar Préstamo"
        message={
          deletingPrestamo
            ? `¿Eliminar el préstamo de "${deletingPrestamo.libro_titulo}" (${deletingPrestamo.nombre_lector})? Si aún estaba activo, se repondrá 1 ejemplar al stock.`
            : ''
        }
        confirmText="Eliminar"
        loading={submitting}
        onConfirm={handleConfirmarEliminar}
        onCancel={() => setDeletingPrestamo(null)}
      />
    </section>
  );
}

export default PrestamosView;
