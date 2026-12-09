import api from './api';

// Servicio de consumo CRUD para el recurso /api/libros/

/** Obtiene el catálogo de libros con filtros opcionales ({ search, genero, disponible }). */
export async function listarLibros(params = {}) {
  const response = await api.get('/libros/', { params });
  return response.data;
}

/** Obtiene el detalle de un libro por su ID. */
export async function obtenerLibro(id) {
  const response = await api.get(`/libros/${id}/`);
  return response.data;
}

/** Registra un nuevo libro con su relación N:M de autores (POST -> HTTP 201). */
export async function crearLibro(data) {
  const response = await api.post('/libros/', data);
  return response.data;
}

/** Actualiza los datos de un libro existente (PUT -> HTTP 200). */
export async function actualizarLibro(id, data) {
  const response = await api.put(`/libros/${id}/`, data);
  return response.data;
}

/** Elimina un libro (falla con HTTP 400 si posee préstamos asociados por PROTECT). */
export async function eliminarLibro(id) {
  const response = await api.delete(`/libros/${id}/`);
  return response.data;
}
