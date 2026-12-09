import React, { useCallback, useEffect, useState } from 'react';
import { extraerMensajeError } from '../services/api';
import { listarAutores } from '../services/autoresService';
import { listarLibros } from '../services/librosService';
import { listarPrestamos } from '../services/prestamosService';
import AlertBanner from '../components/common/AlertBanner';
import DataTable from '../components/common/DataTable';
import Spinner from '../components/common/Spinner';
import StatCard from '../components/common/StatCard';

/**
 * Vista de resumen general (Dashboard):
 * consulta los 3 recursos en paralelo usando Promise.all() para mostrar KPIs reales.
 */
function DashboardView({ onNavigate }) {
  const [resumen, setResumen] = useState({
    autores: [],
    libros: [],
    prestamos: [],
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const cargarResumen = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [autores, libros, prestamos] = await Promise.all([
        listarAutores(),
        listarLibros(),
        listarPrestamos(),
      ]);
      setResumen({ autores, libros, prestamos });
    } catch (err) {
      setError(extraerMensajeError(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    cargarResumen();
  }, [cargarResumen]);

  const totalEjemplares = resumen.libros.reduce((acc, l) => acc + l.stock_total, 0);
  const disponibles = resumen.libros.reduce((acc, l) => acc + l.stock_disponible, 0);
  const prestamosActivos = resumen.prestamos.filter((p) => p.estado !== 'DEVUELTO');

  const columnasActivos = [
    { key: 'libro_titulo', header: 'Libro' },
    { key: 'nombre_lector', header: 'Lector' },
    { key: 'fecha_devolucion_estimada', header: 'Vencimiento' },
    {
      key: 'estado',
      header: 'Estado',
      render: (row) => (
        <span
          className={`badge ${
            row.estado === 'ATRASADO' ? 'badge-danger' : 'badge-warning'
          }`}
        >
          {row.estado_display || row.estado}
        </span>
      ),
    },
  ];

  return (
    <section>
      <div className="view-header">
        <div>
          <h2>Panel General de Biblioteca</h2>
          <p>Estado en vivo del catálogo, autores e inventario de circulación.</p>
        </div>
        <button
          type="button"
          className="btn btn-secondary"
          onClick={cargarResumen}
          disabled={loading}
        >
          Actualizar datos
        </button>
      </div>

      <AlertBanner type="error" message={error} onClose={() => setError('')} />

      {loading ? (
        <Spinner message="Cargando estadísticas desde la API..." />
      ) : (
        <>
          <div className="kpi-grid">
            <StatCard
              label="Autores registrados"
              value={resumen.autores.length}
              hint="Relación N:M con libros"
            />
            <StatCard
              label="Títulos en catálogo"
              value={resumen.libros.length}
              hint={`${totalEjemplares} ejemplares físicos totales`}
            />
            <StatCard
              label="Ejemplares disponibles"
              value={disponibles}
              hint="Listos para préstamo inmediato"
            />
            <StatCard
              label="Préstamos vigentes"
              value={prestamosActivos.length}
              hint={`${resumen.prestamos.length} movimientos históricos`}
            />
          </div>

          <div className="view-header" style={{ marginTop: '1rem' }}>
            <div>
              <h3 style={{ margin: 0 }}>Préstamos activos y atrasados</h3>
              <p>Resumen de ejemplares actualmente fuera de estantería.</p>
            </div>
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={() => onNavigate('prestamos')}
            >
              Gestionar Préstamos
            </button>
          </div>

          <DataTable
            columns={columnasActivos}
            data={prestamosActivos}
            emptyMessage="Todos los libros se encuentran devueltos en estantería."
          />
        </>
      )}
    </section>
  );
}

export default DashboardView;
