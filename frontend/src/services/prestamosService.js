import api from './api';

// Servicio de consumo CRUD y acción de devolución para /api/prestamos/

/** Lista préstamos con filtros opcionales ({ estado, libro, search }). */
export async function listarPrestamos(params = {}) {
  const response = await api.get('/prestamos/', { params });
  return response.data;
}

/** Crea un nuevo préstamo; el backend descuenta automáticamente 1 ejemplar del stock. */
export async function crearPrestamo(data) {
  const response = await api.post('/prestamos/', data);
  return response.data;
}

/** Actualiza un préstamo existente (PATCH o PUT según se requiera; usamos PUT completo). */
export async function actualizarPrestamo(id, data) {
  const response = await api.put(`/prestamos/${id}/`, data);
  return response.data;
}

/** Ejecuta la acción de negocio POST /api/prestamos/<id>/devolver/ que repone stock. */
export async function devolverPrestamo(id) {
  const response = await api.post(`/prestamos/${id}/devolver/`);
  return response.data;
}

/** Elimina un préstamo; si estaba activo, el backend repone el stock del libro. */
export async function eliminarPrestamo(id) {
  const response = await api.delete(`/prestamos/${id}/`);
  return response.data;
}
