import api from './api';

// Servicio de consumo CRUD para el recurso /api/autores/

/** Obtiene el listado de autores, aceptando filtros opcionales como { search }. */
export async function listarAutores(params = {}) {
  const response = await api.get('/autores/', { params });
  return response.data;
}

/** Obtiene el detalle de un autor por su ID. */
export async function obtenerAutor(id) {
  const response = await api.get(`/autores/${id}/`);
  return response.data;
}

/** Crea un nuevo autor (POST -> HTTP 201). */
export async function crearAutor(data) {
  const response = await api.post('/autores/', data);
  return response.data;
}

/** Actualiza un autor existente mediante PUT completo. */
export async function actualizarAutor(id, data) {
  const response = await api.put(`/autores/${id}/`, data);
  return response.data;
}

/** Elimina un autor (DELETE -> HTTP 204 o HTTP 400 si tiene libros exclusivos). */
export async function eliminarAutor(id) {
  const response = await api.delete(`/autores/${id}/`);
  return response.data;
}
